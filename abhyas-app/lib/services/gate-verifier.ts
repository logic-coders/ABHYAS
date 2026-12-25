import { safeJsonParse } from '@/lib/services/gemini';
import { CandidateGateQuestion } from '@/lib/services/question-dedup';

const VERIFY_MODELS = [
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-2.5-flash',
];

async function callGeminiVerify(prompt: string): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not configured');

  let lastErr: Error | null = null;
  for (const model of VERIFY_MODELS) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            cache: 'no-store',
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                temperature: 0.1, // Low temp for deterministic strict auditing
                maxOutputTokens: 16384,
                responseMimeType: 'application/json',
              },
            }),
          }
        );

        if (res.status === 429 || res.status === 503) {
          lastErr = new Error(`${model} HTTP ${res.status}`);
          const delayMs = attempt === 1 ? 1500 + Math.floor(Math.random() * 800) : 3500 + Math.floor(Math.random() * 1000);
          await new Promise((r) => setTimeout(r, delayMs));
          if (attempt === 1) continue;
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
        if (attempt === 1) await new Promise((r) => setTimeout(r, 1000));
      }
    }
  }
  throw lastErr || new Error('Verification models failed');
}

function answersMatch(
  qType: 'MCQ' | 'NAT',
  a: string,
  b: string,
  natRange?: { min: number; max: number }
): boolean {
  if (qType === 'MCQ') {
    const la = String(a || '').trim().toUpperCase().replace(/[^A-D]/g, '').slice(0, 1);
    const lb = String(b || '').trim().toUpperCase().replace(/[^A-D]/g, '').slice(0, 1);
    return la !== '' && la === lb;
  }
  const na = Number(String(a || '').replace(/,/g, '').trim());
  const nb = Number(String(b || '').replace(/,/g, '').trim());
  if (!Number.isFinite(na) || !Number.isFinite(nb)) return false;
  if (natRange && Number.isFinite(natRange.min) && Number.isFinite(natRange.max)) {
    return na >= natRange.min && na <= natRange.max;
  }
  const tol = Math.max(0.01, Math.abs(nb) * 0.01);
  return Math.abs(na - nb) <= tol;
}

export interface TwoPassVerificationResult {
  approved: CandidateGateQuestion[];
  rejected: { question: CandidateGateQuestion; reason: string }[];
  fixesApplied: number;
}

/**
 * Mandatory 2-Pass Independent Verification Gate before publishing ANY question:
 *
 * - Pass 1 (BLIND SOLVE — zero confirmation bias):
 *   Asks Gemini at temperature 0.1 to solve each question from scratch WITHOUT seeing the proposed answer
 *   or explanation. Verifies that the independently computed answer matches the proposed answer key.
 *
 * - Pass 2 (PROOFREAD, ACCURACY & EXPLANATION AUDIT):
 *   Checks grammar, typos, ambiguity, redundant/broken options, and verifies that EVERY step of the
 *   point-wise explanation accurately computes and supports the verified answer.
 */
export async function verifyGateQuestionsTwoPass(
  candidates: CandidateGateQuestion[]
): Promise<TwoPassVerificationResult> {
  if (candidates.length === 0) {
    return { approved: [], rejected: [], fixesApplied: 0 };
  }

  const approved: CandidateGateQuestion[] = [];
  const rejected: { question: CandidateGateQuestion; reason: string }[] = [];
  let fixesApplied = 0;

  const CHUNK_SIZE = 6;
  for (let i = 0; i < candidates.length; i += CHUNK_SIZE) {
    const chunk = candidates.slice(i, i + CHUNK_SIZE);

    // ── PASS 1: Independent Blind Solve (NO proposed answers/explanations shown!) ──
    const blindPayload = chunk.map((q, idx) => ({
      idx,
      subject: q.subjectName,
      questionType: q.questionType,
      text: q.text,
      options: q.questionType === 'MCQ' ? q.options : [],
    }));

    const pass1Prompt = `You are an independent Computer Science exam answer-key auditor.
Solve EVERY question below COMPLETELY FROM SCRATCH. Show concise intermediate arithmetic/trace in "work" before committing to "answer".
Do NOT guess. If a question is ambiguous, missing information, or has no valid option, set "valid": false.

Questions:
${JSON.stringify(blindPayload, null, 2)}

Return ONLY a JSON array:
[
  { "idx": 0, "valid": true, "work": "concise exact derivation", "answer": "B" }
]
Rules:
- For MCQ, "answer" MUST be a single uppercase letter: "A", "B", "C", or "D".
- For NAT, "answer" MUST be a single exact numeric string (e.g. "30000" or "3.5").`;

    let pass1Results: any[] = [];
    try {
      const raw1 = await callGeminiVerify(pass1Prompt);
      const p1 = safeJsonParse<any>(raw1);
      pass1Results = Array.isArray(p1) ? p1 : [];
    } catch (e) {
      chunk.forEach((q) => rejected.push({ question: q, reason: `Pass 1 failed: ${String(e)}` }));
      continue;
    }

    const p1ByIdx = new Map<number, any>(pass1Results.map((r) => [Number(r.idx), r]));

    // Filter survivors where Pass 1 is valid AND strictly agrees with proposed correctAnswer
    const pass1Survivors: { q: CandidateGateQuestion; blindWork: string }[] = [];
    for (let idx = 0; idx < chunk.length; idx++) {
      const q = chunk[idx];
      const r1 = p1ByIdx.get(idx);
      if (!r1 || r1.valid === false) {
        rejected.push({ question: q, reason: 'Pass 1 marked question ambiguous or invalid' });
        continue;
      }
      const matched = answersMatch(q.questionType, r1.answer, q.correctAnswer, q.natRange);
      if (!matched) {
        rejected.push({
          question: q,
          reason: `Pass 1 mismatch: proposed=${q.correctAnswer}, independent=${r1.answer}`,
        });
        continue;
      }
      pass1Survivors.push({ q, blindWork: String(r1.work || '') });
    }

    if (pass1Survivors.length === 0) continue;

    // ── PASS 2: Technical Proofread, Typo Check, Redundancy Check & Explanation Verification ──
    const auditPayload = pass1Survivors.map((s, idx) => ({
      idx,
      subject: s.q.subjectName,
      questionType: s.q.questionType,
      text: s.q.text,
      options: s.q.options,
      verifiedAnswer: s.q.correctAnswer,
      independentWork: s.blindWork,
      explanation: s.q.explanation,
    }));

    const pass2Prompt = `You are a strict senior CS editor performing FINAL Pass-2 verification before publishing questions to BPSC TRE-CSE / GATE CS aspirants.

For EACH question:
1. Verify the question has NO typos, grammar mistakes, missing conditions, or redundancy.
2. Verify all 4 MCQ options are distinct, accurate, and typo-free.
3. Verify EVERY intermediate calculation and statement in "explanation" is factually TRUE and matches "verifiedAnswer".
4. If the question itself is wrong, contradictory, or unsolvable, set "reject": true.
5. If there are minor typos or the explanation has any inaccuracy/missing step or raw '$' LaTeX clutter, fix them cleanly in "fixedText", "fixedOptions", and "fixedExplanation" (point-wise: "Step 1: ... Step 2: ... Step 3: ... Step 4: ...").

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
    "fixedExplanation": null
  }
]`;

    let pass2Results: any[] = [];
    try {
      const raw2 = await callGeminiVerify(pass2Prompt);
      const p2 = safeJsonParse<any>(raw2);
      pass2Results = Array.isArray(p2) ? p2 : [];
    } catch (e) {
      pass1Survivors.forEach((s) =>
        rejected.push({ question: s.q, reason: `Pass 2 failed: ${String(e)}` })
      );
      continue;
    }

    const p2ByIdx = new Map<number, any>(pass2Results.map((r) => [Number(r.idx), r]));

    for (let idx = 0; idx < pass1Survivors.length; idx++) {
      const q = pass1Survivors[idx].q;
      const r2 = p2ByIdx.get(idx);
      if (!r2 || r2.reject === true) {
        rejected.push({ question: q, reason: r2?.reason || 'Pass 2 rejected question' });
        continue;
      }

      const finalQ: CandidateGateQuestion = { ...q };
      if (r2.hasFixes) {
        if (typeof r2.fixedText === 'string' && r2.fixedText.trim().length >= 20) {
          finalQ.text = r2.fixedText.trim();
        }
        if (
          q.questionType === 'MCQ' &&
          Array.isArray(r2.fixedOptions) &&
          r2.fixedOptions.length === 4 &&
          r2.fixedOptions.every((o: any) => typeof o === 'string' && o.trim().length >= 2)
        ) {
          finalQ.options = r2.fixedOptions.map((o: string, oIdx: number) => {
            const clean = o.trim().replace(/^[(\s]*[A-Da-d][).:\s]+\s*/, '').trim();
            return `${String.fromCharCode(65 + oIdx)}. ${clean}`;
          });
        }
        if (typeof r2.fixedExplanation === 'string' && r2.fixedExplanation.trim().length >= 35) {
          finalQ.explanation = r2.fixedExplanation.trim();
        }
        fixesApplied++;
      }

      approved.push(finalQ);
    }
  }

  return { approved, rejected, fixesApplied };
}
