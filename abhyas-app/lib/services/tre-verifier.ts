import { safeJsonParse } from '@/lib/services/gemini';
import { sanitizeNonCodeMath } from '@/lib/utils/math-format';

const VERIFY_MODELS = [
  'gemini-2.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3-flash-preview',
];
const modelCooldownUntil = new Map<string, number>();
const THINKING_OUT_LOUD_RE = /\b(wait,|let's re-evaluate|hmm|actually wait|let me check|let's double check)\b/i;

export interface CandidateTreQuestion {
  subjectCode: string;
  subjectName: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'advanced';
  syllabusUnit?: string;
  questionCategory?: 'conceptual' | 'historical' | 'technical' | 'analytical' | 'application';
  academicBasis?: string;
  text: string;
  options: string[];
  textHi: string;
  optionsHi: string[];
  correctAnswer: string;
  explanation: string;
  explanationHi: string;
  provider?: string;
  model?: string;
  pass1Verified?: boolean;
  pass2Verified?: boolean;
  layerVerifiedCount?: number;
  verificationNotes?: string;
}

async function callGeminiVerify(prompt: string, timeoutMs = 55000): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not configured');

  let lastErr: Error | null = null;
  const now = Date.now();
  const ordered = [
    ...VERIFY_MODELS.filter((m) => (modelCooldownUntil.get(m) || 0) <= now),
    ...VERIFY_MODELS.filter((m) => (modelCooldownUntil.get(m) || 0) > now),
  ];

  for (const model of ordered) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            cache: 'no-store',
            signal: AbortSignal.timeout(timeoutMs),
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                temperature: 0.1,
                maxOutputTokens: 16384,
                responseMimeType: 'application/json',
              },
            }),
          }
        );

        if (res.status === 429) {
          modelCooldownUntil.set(model, Date.now() + 60_000);
          lastErr = new Error(`${model} HTTP 429`);
          break;
        }
        if (res.status === 503) {
          lastErr = new Error(`${model} HTTP 503`);
          if (attempt === 1) {
            await new Promise((r) => setTimeout(r, 1200 + Math.floor(Math.random() * 600)));
            continue;
          }
          break;
        }
        if (!res.ok) {
          lastErr = new Error(`${model} HTTP ${res.status}`);
          break;
        }
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) throw new Error(`${model} empty response`);
        return text.trim();
      } catch (err: any) {
        lastErr = err instanceof Error ? err : new Error(String(err));
        if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
          lastErr = new Error(`${model} timeout after ${timeoutMs}ms`);
          break;
        }
        if (attempt === 1) await new Promise((r) => setTimeout(r, 800));
      }
    }
  }
  throw lastErr || new Error('TRE verification models failed');
}

function normalizeLetter(ans: string): string {
  return String(ans || '').trim().toUpperCase().replace(/[^A-D]/g, '').slice(0, 1);
}

function sanitizeFourOptions(raw: any): string[] | null {
  if (!Array.isArray(raw) || raw.length !== 4) return null;
  const cleaned = raw.map((o: any, idx: number) => {
    const body = String(o || '').trim().replace(/^[(\s]*[A-Da-d][).:\s]+\s*/, '').trim();
    return body ? `${String.fromCharCode(65 + idx)}. ${body}` : '';
  });
  if (cleaned.some((o) => o.length < 3)) return null;
  const uniqueBodies = new Set(cleaned.map((o) => o.slice(3).toLowerCase().trim()));
  if (uniqueBodies.size < 4) return null;
  return cleaned;
}

function hasTextArtifacts(s: string): boolean {
  return /\\u[0-9a-fA-F]{4}/.test(s) || THINKING_OUT_LOUD_RE.test(s);
}

/**
 * Mandatory 2-Pass Independent Verification Gate (EXACT parity with GATE CS/IT verifier):
 *
 * - Pass 1 (BLIND SOLVE — temperature 0.1, ZERO confirmation bias):
 *   Solves every question from scratch WITHOUT seeing the proposed answer or explanation.
 *   Rejects ambiguous/multi-answer items and any mismatch against the proposed answer key.
 *
 * - Pass 2 (PROOFREAD, BILINGUAL PARITY & EXPLANATION AUDIT cross-checked against Pass 1 work):
 *   Checks English & Hindi grammar/typos/artifacts, verifies A/B/C/D option order matches across
 *   both languages, checks every step in both explanations against verifiedAnswer + independentWork,
 *   and re-validates any Pass-2 fixes before approving.
 */
export async function verifyTreQuestionsTwoPass(
  candidates: CandidateTreQuestion[]
): Promise<{
  approved: CandidateTreQuestion[];
  rejected: { question: CandidateTreQuestion; reason: string }[];
  fixesApplied: number;
}> {
  if (candidates.length === 0) {
    return { approved: [], rejected: [], fixesApplied: 0 };
  }

  const approved: CandidateTreQuestion[] = [];
  const rejected: { question: CandidateTreQuestion; reason: string }[] = [];
  let fixesApplied = 0;

  const CHUNK_SIZE = 10; // Single Pass-1 + Pass-2 round-trip per 10-Q batch keeps 80-Q run well under 300s
  for (let i = 0; i < candidates.length; i += CHUNK_SIZE) {
    const chunk = candidates.slice(i, i + CHUNK_SIZE);

    // ── PASS 1: Independent Blind Solve (NO proposed answer or explanation shown!) ──
    const blindPayload = chunk.map((q, idx) => ({
      idx,
      subject: q.subjectName,
      questionEn: q.text,
      optionsEn: q.options,
      questionHi: q.textHi,
      optionsHi: q.optionsHi,
    }));

    const pass1Prompt = `You are an independent BPSC TRE Music & STET Layer-1 & Layer-2 auditor.
For EVERY MCQ below, verify BOTH:
- LAYER 1 (Syllabus, Subject Purity, Difficulty & Simple English):
  • Inside the official BPSC TRE / STET syllabus and unambiguous?
  • If subject is "Mathematics": MUST be pure numerical/algebra/geometry/mensuration/DI math — REJECT ("valid": false) any Reasoning question (coding-decoding, blood relations, direction sense, syllogism, letter series)!
  • Medium-to-Hard conceptual rigor (reject trivial/basic school filler)?
  • Written in SIMPLE, CLEAR, easy-to-understand English (no confusing/wordy wording)?
- LAYER 2 (Blind Solve Answer Validation — NO proposed key shown!): Solve completely from scratch and double-check EVERY arithmetic calculation, historical date, scientific fact, Current Affairs claim (reject uncertain/unverified events!), and classical music rule (ragas, thaats, vadi/samvadi, tala matras/vibhags/tali/khali, 10 prans, grantha authors, gharanas, Carnatic comparisons, Bihar folk).
If a question is outside syllabus, wrong subject (e.g. Reasoning in Math), factually uncertain, ambiguous, has zero valid options, or has multiple valid options, set "valid": false and "inSyllabus": false if off-syllabus.

Questions:
${JSON.stringify(blindPayload, null, 2)}

Return ONLY a JSON array:
[
  { "idx": 0, "valid": true, "inSyllabus": true, "academicRef": "short authoritative treatise/textbook ref", "work": "concise exact verification/calculation", "answer": "B" }
]
Rules:
- "answer" MUST be a single uppercase letter: "A", "B", "C", or "D".`;

    let pass1Results: any[] = [];
    try {
      const raw1 = await callGeminiVerify(pass1Prompt);
      const parsed = safeJsonParse<any>(raw1);
      pass1Results = Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      chunk.forEach((q) => rejected.push({ question: q, reason: `Pass 1 failed: ${String(e)}` }));
      continue;
    }

    const p1ByIdx = new Map<number, any>(pass1Results.map((r) => [Number(r.idx), r]));
    const pass1Survivors: { q: CandidateTreQuestion; blindWork: string; academicRef: string }[] = [];

    for (let idx = 0; idx < chunk.length; idx++) {
      const q = chunk[idx];
      const r1 = p1ByIdx.get(idx);
      if (!r1 || r1.valid === false || r1.inSyllabus === false) {
        rejected.push({ question: q, reason: 'Layer 1/2 rejected: ambiguous, uncertain, or outside syllabus' });
        continue;
      }
      const proposed = normalizeLetter(q.correctAnswer);
      const independent = normalizeLetter(r1.answer);
      if (!proposed || proposed !== independent) {
        rejected.push({
          question: q,
          reason: `Layer 2 blind-solve mismatch: proposed=${proposed}, independent=${independent}`,
        });
        continue;
      }
      pass1Survivors.push({
        q,
        blindWork: String(r1.work || ''),
        academicRef: String(r1.academicRef || q.academicBasis || '').slice(0, 140),
      });
    }

    if (pass1Survivors.length === 0) continue;

    // ── PASS 2: Proofread + Bilingual Alignment + Explanation Audit vs Pass 1 independentWork ──
    const auditPayload = pass1Survivors.map((s, idx) => ({
      idx,
      subject: s.q.subjectName,
      text: s.q.text,
      options: s.q.options,
      textHi: s.q.textHi,
      optionsHi: s.q.optionsHi,
      verifiedAnswer: s.q.correctAnswer,
      independentWork: s.blindWork,
      explanation: s.q.explanation,
      explanationHi: s.q.explanationHi,
    }));

    const pass2Prompt = `You are a senior bilingual (Hindi & English) BPSC TRE Music editor performing FINAL Layer-3 (Explanation & Academic Audit) and Layer-4 (Proofread & Bilingual Parity) verification before publishing.

For EACH question:
1. LAYER 3 (Explanation & Academic Accuracy): Cross-check EVERY fact, number, calculation step, date, raga/tala property, grantha detail, and scientific/Current Affairs claim in BOTH "explanation" (English) and "explanationHi" (Hindi) against "verifiedAnswer" AND "independentWork". Ensure it clearly explains: (a) why the answer is right, (b) the core concept in simple language + an example when useful, and (c) why confusing alternatives are wrong — without repeating the question unnecessarily.
2. LAYER 4 (Simple Clear English, No LaTeX & Bilingual Parity):
   - Simplify any unnecessarily difficult vocabulary or long convoluted English sentence into SHORT, CLEAR, easy-to-understand English while keeping the exact concept intact!
   - Remove ANY raw LaTeX ($...$, \\times, \\frac, \\Theta, \\log) — use clean Unicode (×, ÷, ², ³, √, π, ≤, ≥, %).
   - Verify ZERO typos, broken Devanagari/Unicode escapes, or redundant phrasing in English or Hindi. Verify all 4 options A–D are distinct AND strictly aligned (A↔A, B↔B, C↔C, D↔D).
3. Verify explanations are point-wise ("Step 1: ... Step 2: ... Step 3: ..." / "चरण 1: ... चरण 2: ... चरण 3: ...").
4. If the question is factually uncertain, unverified, contradictory, or unsolvable, set "reject": true.
5. If wording is too hard/ambiguous, has raw LaTeX, option mismatch, or weak explanation, fix cleanly in fixedText, fixedOptions, fixedTextHi, fixedOptionsHi, fixedExplanation, fixedExplanationHi.

Questions:
${JSON.stringify(auditPayload, null, 2)}

Return ONLY a JSON array:
[
  {
    "idx": 0,
    "reject": false,
    "hasFixes": false,
    "reason": "Clean and verified",
    "fixedText": null,
    "fixedOptions": null,
    "fixedTextHi": null,
    "fixedOptionsHi": null,
    "fixedExplanation": null,
    "fixedExplanationHi": null
  }
]`;

    let pass2Results: any[] = [];
    try {
      const raw2 = await callGeminiVerify(pass2Prompt);
      const parsed2 = safeJsonParse<any>(raw2);
      pass2Results = Array.isArray(parsed2) ? parsed2 : [];
    } catch (e) {
      pass1Survivors.forEach((s) =>
        rejected.push({ question: s.q, reason: `Pass 2 failed: ${String(e)}` })
      );
      continue;
    }

    const p2ByIdx = new Map<number, any>(pass2Results.map((r) => [Number(r.idx), r]));

    for (let idx = 0; idx < pass1Survivors.length; idx++) {
      const q: CandidateTreQuestion = { ...pass1Survivors[idx].q };
      const r2 = p2ByIdx.get(idx);
      if (!r2 || r2.reject === true) {
        rejected.push({ question: q, reason: r2?.reason || 'Pass 2 rejected question' });
        continue;
      }

      let note = '4-layer verified: Syllabus & blind-solve (L1/L2) + academic explanation (L3) + bilingual proofread (L4)';
      if (r2.hasFixes) {
        if (typeof r2.fixedText === 'string' && r2.fixedText.trim().length >= 12) q.text = r2.fixedText.trim();
        if (typeof r2.fixedTextHi === 'string' && r2.fixedTextHi.trim().length >= 8) q.textHi = r2.fixedTextHi.trim();
        if (r2.fixedOptions) {
          const cleanEnOpts = sanitizeFourOptions(r2.fixedOptions);
          if (!cleanEnOpts) {
            rejected.push({ question: q, reason: 'Pass 2 fixedOptions invalid or duplicated' });
            continue;
          }
          q.options = cleanEnOpts;
        }
        if (r2.fixedOptionsHi) {
          const cleanHiOpts = sanitizeFourOptions(r2.fixedOptionsHi);
          if (!cleanHiOpts) {
            rejected.push({ question: q, reason: 'Pass 2 fixedOptionsHi invalid or duplicated' });
            continue;
          }
          q.optionsHi = cleanHiOpts;
        }
        if (typeof r2.fixedExplanation === 'string' && r2.fixedExplanation.trim().length >= 25) {
          q.explanation = r2.fixedExplanation.trim();
        }
        if (typeof r2.fixedExplanationHi === 'string' && r2.fixedExplanationHi.trim().length >= 15) {
          q.explanationHi = r2.fixedExplanationHi.trim();
        }
        fixesApplied++;
        note = `4-layer verified (L3/L4 fix): ${String(r2.reason || 'wording/explanation').slice(0, 120)}`;
      }

      // Final strict post-Pass-2 artifact & completeness re-check
      const combined = `${q.text} ${q.textHi} ${q.options.join(' ')} ${q.optionsHi.join(' ')} ${q.explanation} ${q.explanationHi}`;
      if (hasTextArtifacts(combined)) {
        rejected.push({ question: q, reason: 'Failed post-Pass-2 artifact check (unicode escape or draft phrasing)' });
        continue;
      }
      if (!sanitizeFourOptions(q.options) || !sanitizeFourOptions(q.optionsHi)) {
        rejected.push({ question: q, reason: 'Failed post-Pass-2 option uniqueness check' });
        continue;
      }
      if (!['A', 'B', 'C', 'D'].includes(normalizeLetter(q.correctAnswer))) {
        rejected.push({ question: q, reason: 'Invalid answer key after Pass 2' });
        continue;
      }

      q.text = sanitizeNonCodeMath(q.text);
      q.textHi = sanitizeNonCodeMath(q.textHi);
      q.options = q.options.map((o) => sanitizeNonCodeMath(o));
      q.optionsHi = q.optionsHi.map((o) => sanitizeNonCodeMath(o));
      q.explanation = sanitizeNonCodeMath(q.explanation);
      q.explanationHi = sanitizeNonCodeMath(q.explanationHi);
      q.correctAnswer = normalizeLetter(q.correctAnswer);
      q.pass1Verified = true;
      q.pass2Verified = true;
      q.layerVerifiedCount = 4;
      q.academicBasis = pass1Survivors[idx].academicRef || q.academicBasis;
      q.verificationNotes = note;
      approved.push(q);
    }
  }

  return { approved, rejected, fixesApplied };
}
