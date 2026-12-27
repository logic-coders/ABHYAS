import { safeJsonParse } from '@/lib/services/gemini';
import { RbiDifficulty, RbiSubjectCode } from '@/lib/types/rbi';

export const RBI_GEMINI_MODELS = [
  'gemini-2.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3-flash-preview',
];

const cooldownUntil = new Map<string, number>();
const ARTIFACT_RE = /\\u[0-9a-fA-F]{4}|\b(wait,|let's re-evaluate|hmm|actually wait|let me check)\b/i;

export interface CandidateRbiQuestion {
  subjectCode: RbiSubjectCode;
  subjectName: string;
  topic: string;
  subtopic?: string;
  difficulty: RbiDifficulty;
  text: string;
  options: string[]; // EXACTLY 4 options: A., B., C., D.
  correctAnswer: string; // 'A' | 'B' | 'C' | 'D'
  explanation: string; // Includes solution + why wrong options fail
  provider?: string;
  model?: string;
  pass1Verified?: boolean;
  pass2Verified?: boolean;
  verificationNotes?: string;
}

export async function callGeminiRbi(
  prompt: string,
  temperature = 0.3,
  maxOutputTokens = 16384,
  timeoutMs = 50000
): Promise<{ text: string; model: string }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not configured');

  let lastErr: Error | null = null;
  const now = Date.now();
  const ordered = [
    ...RBI_GEMINI_MODELS.filter((m) => (cooldownUntil.get(m) || 0) <= now),
    ...RBI_GEMINI_MODELS.filter((m) => (cooldownUntil.get(m) || 0) > now),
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
                temperature,
                maxOutputTokens,
                responseMimeType: 'application/json',
              },
            }),
          }
        );

        if (res.status === 429) {
          cooldownUntil.set(model, Date.now() + 60_000);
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
          const t = await res.text().catch(() => '');
          lastErr = new Error(`${model} HTTP ${res.status}: ${t.slice(0, 140)}`);
          break;
        }
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) {
          lastErr = new Error(`${model} empty response`);
          continue;
        }
        return { text: text.trim(), model };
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
  throw lastErr || new Error('All Gemini models failed for RBI');
}

export function sanitizeFourOptions(raw: any): string[] | null {
  if (!Array.isArray(raw) || raw.length !== 4) return null;
  const cleaned = raw.map((o: any, idx: number) => {
    const body = String(o || '')
      .trim()
      .replace(/^[(\s]*[A-Da-d][).:\s]+\s*/, '')
      .trim();
    return body ? `${String.fromCharCode(65 + idx)}. ${body}` : '';
  });
  if (cleaned.some((o) => o.length < 3)) return null;
  const unique = new Set(cleaned.map((o) => o.slice(3).toLowerCase().trim()));
  if (unique.size < 4) return null;
  return cleaned;
}

export function hasRbiArtifacts(s: string): boolean {
  return ARTIFACT_RE.test(s);
}

function normAD(a: string): string {
  return String(a || '').trim().toUpperCase().replace(/[^A-D]/g, '').slice(0, 1);
}

/**
 * Mandatory 2-Pass Independent Verification for RBI Grade A General MCQs (4 options A–D):
 * - Pass 1 (Blind Solve, temp 0.1): solves strictly from scratch without proposed answer.
 * - Pass 2 (Proofread + Wrong-Option Explanation Audit against Pass 1 independent work).
 */
export async function verifyRbiTwoPass(
  candidates: CandidateRbiQuestion[]
): Promise<{
  approved: CandidateRbiQuestion[];
  rejected: { question: CandidateRbiQuestion; reason: string }[];
  fixesApplied: number;
}> {
  if (candidates.length === 0) return { approved: [], rejected: [], fixesApplied: 0 };

  const approved: CandidateRbiQuestion[] = [];
  const rejected: { question: CandidateRbiQuestion; reason: string }[] = [];
  let fixesApplied = 0;

  const CHUNK_SIZE = 10;
  for (let i = 0; i < candidates.length; i += CHUNK_SIZE) {
    const chunk = candidates.slice(i, i + CHUNK_SIZE);

    const blindPayload = chunk.map((q, idx) => ({
      idx,
      subject: q.subjectName,
      topic: q.topic,
      text: q.text,
      options: q.options,
    }));

    const p1Prompt = `You are an independent RBI Grade A (General Stream) exam auditor.
Solve EVERY 4-option MCQ (A–D) below COMPLETELY FROM SCRATCH without assuming any answer.
- For Quantitative Aptitude: compute exact arithmetic step-by-step.
- For Reasoning: verify all puzzle/seating/syllogism/inequality constraints carefully.
- For English: apply strict grammar/context rules.
- For General Awareness: check verified RBI/Indian economy/static facts (Dec 2026 RBI policy: Repo 6.00%, SDF 5.75%, MSF/Bank Rate 6.25%, CRR 3.00%, SLR 18.00%).
Mark "valid": false if ambiguous, unsolvable, has unverified/speculative current affairs, zero correct options, or multiple correct options.

Questions:
${JSON.stringify(blindPayload, null, 2)}

Return ONLY a JSON array:
[{ "idx": 0, "valid": true, "work": "concise exact trace", "answer": "B" }]`;

    let p1Rows: any[] = [];
    try {
      const { text } = await callGeminiRbi(p1Prompt, 0.1);
      const parsed = safeJsonParse<any>(text);
      p1Rows = Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      chunk.forEach((q) => rejected.push({ question: q, reason: `Pass 1 error: ${String(e)}` }));
      continue;
    }

    const p1Map = new Map<number, any>(p1Rows.map((r) => [Number(r.idx), r]));
    const survivors: { q: CandidateRbiQuestion; work: string }[] = [];

    for (let idx = 0; idx < chunk.length; idx++) {
      const q = chunk[idx];
      const r1 = p1Map.get(idx);
      if (!r1 || r1.valid === false) {
        rejected.push({ question: q, reason: 'Pass 1 marked invalid/ambiguous/unverified' });
        continue;
      }
      const proposed = normAD(q.correctAnswer);
      const indep = normAD(r1.answer);
      if (!proposed || proposed !== indep) {
        rejected.push({ question: q, reason: `Pass 1 mismatch: proposed=${proposed}, blind=${indep}` });
        continue;
      }
      survivors.push({ q, work: String(r1.work || '') });
    }

    if (survivors.length === 0) continue;

    const auditPayload = survivors.map((s, idx) => ({
      idx,
      subject: s.q.subjectName,
      text: s.q.text,
      options: s.q.options,
      verifiedAnswer: s.q.correctAnswer,
      independentWork: s.work,
      explanation: s.q.explanation,
    }));

    const p2Prompt = `You are a senior RBI Grade A editor performing FINAL Pass-2 verification.
For EACH question:
1. Confirm ZERO typos, formatting errors, duplicate options, or literal \\uXXXX escapes.
2. Confirm "explanation" matches "verifiedAnswer" and "independentWork" mathematically/factually.
3. Confirm "explanation" is clear, point-wise, and briefly explains why wrong options fail.
4. Set "reject": true if any factual/logical flaw exists.
5. Set "hasFixes": true and fill fixedText / fixedOptions / fixedExplanation if wording or distractor explanations need cleanup.

Questions:
${JSON.stringify(auditPayload, null, 2)}

Return ONLY a JSON array:
[{ "idx": 0, "reject": false, "hasFixes": false, "reason": "Clean", "fixedText": null, "fixedOptions": null, "fixedExplanation": null }]`;

    let p2Rows: any[] = [];
    try {
      const { text } = await callGeminiRbi(p2Prompt, 0.1);
      const parsed = safeJsonParse<any>(text);
      p2Rows = Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      survivors.forEach((s) => rejected.push({ question: s.q, reason: `Pass 2 error: ${String(e)}` }));
      continue;
    }

    const p2Map = new Map<number, any>(p2Rows.map((r) => [Number(r.idx), r]));
    for (let idx = 0; idx < survivors.length; idx++) {
      const q: CandidateRbiQuestion = { ...survivors[idx].q };
      const r2 = p2Map.get(idx);
      if (!r2 || r2.reject === true) {
        rejected.push({ question: q, reason: r2?.reason || 'Pass 2 rejected' });
        continue;
      }

      let note = 'Pass 1 blind-solve matched; Pass 2 clean';
      if (r2.hasFixes) {
        if (typeof r2.fixedText === 'string' && r2.fixedText.trim().length >= 16) q.text = r2.fixedText.trim();
        if (r2.fixedOptions) {
          const fo = sanitizeFourOptions(r2.fixedOptions);
          if (!fo) {
            rejected.push({ question: q, reason: 'Pass 2 fixedOptions invalid' });
            continue;
          }
          q.options = fo;
        }
        if (typeof r2.fixedExplanation === 'string' && r2.fixedExplanation.trim().length >= 25) {
          q.explanation = r2.fixedExplanation.trim();
        }
        fixesApplied++;
        note = `Pass 1 matched; Pass 2 fixed: ${String(r2.reason || 'polish').slice(0, 120)}`;
      }

      if (hasRbiArtifacts(`${q.text} ${q.options.join(' ')} ${q.explanation}`) || !sanitizeFourOptions(q.options)) {
        rejected.push({ question: q, reason: 'Post-Pass-2 integrity failed' });
        continue;
      }

      q.correctAnswer = normAD(q.correctAnswer);
      q.pass1Verified = true;
      q.pass2Verified = true;
      q.verificationNotes = note;
      approved.push(q);
    }
  }

  return { approved, rejected, fixesApplied };
}
