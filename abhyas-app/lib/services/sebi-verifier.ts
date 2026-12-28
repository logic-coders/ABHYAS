import { safeJsonParse } from '@/lib/services/gemini';
import { sanitizeNonCodeMath } from '@/lib/utils/math-format';

export const SEBI_GEMINI_MODELS = [
  'gemini-2.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3-flash-preview',
];

const modelCooldownUntil = new Map<string, number>();

const THINKING_OUT_LOUD_RE = /\b(wait,|let's re-evaluate|hmm|actually wait|let me check|let's double check)\b/i;
const NON_IT_LEAK_RE = /\b(current affairs|capital of|gdp growth|reserve bank governor|fill in the blank.*synonym|antonym of the word|blood relation|syllogism|coding-decoding.*alphabet|simple interest.*compound interest.*ratio|essay on|precis writing)\b/i;

export interface CandidateSebiP1Question {
  subjectCode: string;
  subjectName: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  text: string;
  options: string[]; // EXACTLY 5 options: A., B., C., D., E.
  correctAnswer: string; // 'A'|'B'|'C'|'D'|'E'
  explanation: string;
  provider?: string;
  model?: string;
  pass1Verified?: boolean;
  pass2Verified?: boolean;
  verificationNotes?: string;
}

export interface CandidateSebiP2Problem {
  subjectCode: 'DS' | 'ALGO' | 'OOP' | 'STR';
  subjectName: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  tier: 'SIMPLE' | 'MEDIUM' | 'HIGH';
  maxMarks: 10 | 20 | 30;
  title: string;
  text: string; // Full problem statement
  inputFormat: string;
  outputFormat: string;
  constraints: string;
  sampleCases: { input: string; output: string; explanation: string }[];
  hiddenCases: { input: string; output: string; description: string }[];
  starterCode: { python: string; java: string; cpp: string };
  referenceCode: { python: string; java: string; cpp: string };
  timeComplexity: string;
  spaceComplexity: string;
  explanation: string;
  provider?: string;
  model?: string;
  pass1Verified?: boolean;
  pass2Verified?: boolean;
  verificationNotes?: string;
}

export async function callGeminiSebi(
  prompt: string,
  temperature = 0.2,
  maxOutputTokens = 16384,
  timeoutMs = 75000
): Promise<{ text: string; model: string }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not configured');

  let lastErr: Error | null = null;
  const now = Date.now();
  const ordered = [
    ...SEBI_GEMINI_MODELS.filter((m) => (modelCooldownUntil.get(m) || 0) <= now),
    ...SEBI_GEMINI_MODELS.filter((m) => (modelCooldownUntil.get(m) || 0) > now),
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
          // Put rate-limited model on 60s cooldown and immediately fail over to next model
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
  throw lastErr || new Error('All Gemini models failed for SEBI IT');
}

export function sanitizeFiveOptions(raw: any): string[] | null {
  if (!Array.isArray(raw) || raw.length !== 5) return null;
  const cleaned = raw.map((o: any, idx: number) => {
    const body = String(o || '')
      .trim()
      .replace(/^[(\s]*[A-Ea-e][).:\s]+\s*/, '')
      .trim();
    return body ? `${String.fromCharCode(65 + idx)}. ${body}` : '';
  });
  if (cleaned.some((o) => o.length < 3)) return null;
  const uniqueBodies = new Set(cleaned.map((o) => o.slice(3).toLowerCase().trim()));
  if (uniqueBodies.size < 5) return null;
  return cleaned;
}

function normalizeAE(ans: string): string {
  return String(ans || '').trim().toUpperCase().replace(/[^A-E]/g, '').slice(0, 1);
}

export function hasSebiArtifacts(s: string): boolean {
  return /\\u[0-9a-fA-F]{4}/.test(s) || THINKING_OUT_LOUD_RE.test(s);
}

export function hasNonItLeak(s: string): boolean {
  return NON_IT_LEAK_RE.test(s);
}

/**
 * Mandatory 2-Pass Independent Verification for SEBI Phase I Paper 2 (IT) — 5-option MCQs (A–E):
 * - Pass 1 (Blind Solve, temp 0.1): solves strictly from scratch without seeing proposed answer or explanation.
 * - Pass 2 (Proofread + Non-IT Scope Check + Explanation Audit against Pass 1 independentWork).
 */
export async function verifySebiP1TwoPass(
  candidates: CandidateSebiP1Question[]
): Promise<{
  approved: CandidateSebiP1Question[];
  rejected: { question: CandidateSebiP1Question; reason: string }[];
  fixesApplied: number;
}> {
  if (candidates.length === 0) return { approved: [], rejected: [], fixesApplied: 0 };

  const approved: CandidateSebiP1Question[] = [];
  const rejected: { question: CandidateSebiP1Question; reason: string }[] = [];
  let fixesApplied = 0;

  const CHUNK_SIZE = 10;
  for (let i = 0; i < candidates.length; i += CHUNK_SIZE) {
    const chunk = candidates.slice(i, i + CHUNK_SIZE);

    // PASS 1: Blind Solve (NO proposed answer or explanation shown!)
    const blindPayload = chunk.map((q, idx) => ({
      idx,
      subject: q.subjectName,
      text: q.text,
      options: q.options,
    }));

    const pass1Prompt = `You are an independent SEBI Grade A Information Technology (Paper 2) exam auditor.
Solve EVERY 5-option MCQ (A–E) below COMPLETELY FROM SCRATCH. Trace code snippets line-by-line, evaluate SQL queries accurately, check subnet masks/CIDR, complexity bounds, security standards, DW schemas, and Bash commands.
If a question is NOT purely IT/CS technical, is ambiguous, has missing context, has zero valid options, or has multiple correct options, set "valid": false.

Questions:
${JSON.stringify(blindPayload, null, 2)}

Return ONLY a JSON array:
[
  { "idx": 0, "valid": true, "work": "concise exact trace/calculation", "answer": "C" }
]
Rule: "answer" MUST be a single uppercase letter A, B, C, D, or E.`;

    let p1Rows: any[] = [];
    try {
      const { text } = await callGeminiSebi(pass1Prompt, 0.1);
      const parsed = safeJsonParse<any>(text);
      p1Rows = Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      chunk.forEach((q) => rejected.push({ question: q, reason: `Pass 1 error: ${String(e)}` }));
      continue;
    }

    const p1Map = new Map<number, any>(p1Rows.map((r) => [Number(r.idx), r]));
    const survivors: { q: CandidateSebiP1Question; blindWork: string }[] = [];

    for (let idx = 0; idx < chunk.length; idx++) {
      const q = chunk[idx];
      const r1 = p1Map.get(idx);
      if (!r1 || r1.valid === false) {
        rejected.push({ question: q, reason: 'Pass 1 marked invalid/ambiguous/non-IT' });
        continue;
      }
      const proposed = normalizeAE(q.correctAnswer);
      const indep = normalizeAE(r1.answer);
      if (!proposed || proposed !== indep) {
        rejected.push({ question: q, reason: `Pass 1 mismatch: proposed=${proposed}, blind=${indep}` });
        continue;
      }
      survivors.push({ q, blindWork: String(r1.work || '') });
    }

    if (survivors.length === 0) continue;

    // PASS 2: Technical Proofread + 5-Option Distinctness + Explanation Cross-Check vs Pass 1 work
    const auditPayload = survivors.map((s, idx) => ({
      idx,
      subject: s.q.subjectName,
      text: s.q.text,
      options: s.q.options,
      verifiedAnswer: s.q.correctAnswer,
      independentWork: s.blindWork,
      explanation: s.q.explanation,
    }));

    const pass2Prompt = `You are a senior SEBI Grade A IT editor performing FINAL Pass-2 verification.

For EACH question:
1. Confirm it is STRICTLY an IT/CS technical question (NO GA, English grammar, Quant, or Reasoning).
2. Confirm NO typos, syntax errors in code/SQL snippets, literal \\uXXXX escapes, or redundant/duplicate options among A–E.
3. Cross-check EVERY step, trace, and claim in "explanation" against "verifiedAnswer" AND "independentWork".
4. Ensure "explanation" is clear and point-wise ("Step 1: ... Step 2: ... Step 3: ... Step 4: ...").
5. NO raw LaTeX ($...$, $$...$$, \\Theta, \\log, \\times, \\frac) in text, options, or explanation — use plain readable Unicode (Θ(log N), O(N²), ×, ≤, ≥, 2ⁿ).
6. If flawed, contradictory, or unsolvable, set "reject": true.
7. If minor typos, raw LaTeX, or weak explanation exist, fix in fixedText, fixedOptions (exactly 5 unique options A–E), and fixedExplanation.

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

    let p2Rows: any[] = [];
    try {
      const { text } = await callGeminiSebi(pass2Prompt, 0.1);
      const parsed = safeJsonParse<any>(text);
      p2Rows = Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      survivors.forEach((s) => rejected.push({ question: s.q, reason: `Pass 2 error: ${String(e)}` }));
      continue;
    }

    const p2Map = new Map<number, any>(p2Rows.map((r) => [Number(r.idx), r]));

    for (let idx = 0; idx < survivors.length; idx++) {
      const q: CandidateSebiP1Question = { ...survivors[idx].q };
      const r2 = p2Map.get(idx);
      if (!r2 || r2.reject === true) {
        rejected.push({ question: q, reason: r2?.reason || 'Pass 2 rejected' });
        continue;
      }

      let note = 'Pass 1 blind-solve matched (5-opt); Pass 2 proofread clean';
      if (r2.hasFixes) {
        if (typeof r2.fixedText === 'string' && r2.fixedText.trim().length >= 16) {
          q.text = r2.fixedText.trim();
        }
        if (r2.fixedOptions) {
          const fixedOpts = sanitizeFiveOptions(r2.fixedOptions);
          if (!fixedOpts) {
            rejected.push({ question: q, reason: 'Pass 2 fixedOptions invalid' });
            continue;
          }
          q.options = fixedOpts;
        }
        if (typeof r2.fixedExplanation === 'string' && r2.fixedExplanation.trim().length >= 30) {
          q.explanation = r2.fixedExplanation.trim();
        }
        fixesApplied++;
        note = `Pass 1 matched; Pass 2 fixed: ${String(r2.reason || 'wording/explanation').slice(0, 120)}`;
      }

      const combined = `${q.text} ${q.options.join(' ')} ${q.explanation}`;
      if (hasSebiArtifacts(combined) || hasNonItLeak(q.text)) {
        rejected.push({ question: q, reason: 'Post-Pass-2 artifact or non-IT leak check failed' });
        continue;
      }
      if (!sanitizeFiveOptions(q.options)) {
        rejected.push({ question: q, reason: 'Post-Pass-2 5-option uniqueness check failed' });
        continue;
      }

      q.text = sanitizeNonCodeMath(q.text);
      q.options = q.options.map((o) => sanitizeNonCodeMath(o));
      q.explanation = sanitizeNonCodeMath(q.explanation);
      q.correctAnswer = normalizeAE(q.correctAnswer);
      q.pass1Verified = true;
      q.pass2Verified = true;
      q.verificationNotes = note;
      approved.push(q);
    }
  }

  return { approved, rejected, fixesApplied };
}

/**
 * Mandatory 2-Pass Verification for SEBI Phase II Paper 2 (IT) Coding Problems:
 * - Pass 1: Independently dry-runs sampleCases against referenceCode.python & checks solvability/constraints.
 * - Pass 2: Checks ambiguity, hidden edge-case quality, multi-language starterCode/referenceCode completeness,
 *   complexity claims, and zero non-IT content.
 */
export async function verifySebiP2TwoPass(
  candidates: CandidateSebiP2Problem[]
): Promise<{
  approved: CandidateSebiP2Problem[];
  rejected: { problem: CandidateSebiP2Problem; reason: string }[];
}> {
  if (candidates.length === 0) return { approved: [], rejected: [] };

  const approved: CandidateSebiP2Problem[] = [];
  const rejected: { problem: CandidateSebiP2Problem; reason: string }[] = [];

  const CHUNK_SIZE = 3;
  for (let i = 0; i < candidates.length; i += CHUNK_SIZE) {
    const chunk = candidates.slice(i, i + CHUNK_SIZE);

    // PASS 1: Independent dry-run of sample cases & reference logic
    const p1Payload = chunk.map((p, idx) => ({
      idx,
      tier: p.tier,
      maxMarks: p.maxMarks,
      title: p.title,
      statement: p.text,
      inputFormat: p.inputFormat,
      outputFormat: p.outputFormat,
      constraints: p.constraints,
      sampleCases: p.sampleCases,
      pythonRef: p.referenceCode.python,
    }));

    const p1Prompt = `You are a competitive programming auditor verifying SEBI Grade A Phase II (IT Coding) problems.
For EACH problem:
1. Manually trace "pythonRef" on EVERY sampleCase input. Confirm the output matches sampleCases[k].output EXACTLY.
2. Confirm constraints match the expected complexity & tier (${p1Payload.map((p) => `${p.idx}:${p.tier}`).join(', ')}).
3. Confirm it is solvable cleanly in Python, Java, AND C++ with NO ambiguity.
4. Set "valid": false if ANY sample output is wrong, reference logic has a bug, or problem is ambiguous/non-coding.

Problems:
${JSON.stringify(p1Payload, null, 2)}

Return ONLY a JSON array:
[
  { "idx": 0, "valid": true, "trace": "sample case verification summary", "reason": "OK" }
]`;

    let p1Rows: any[] = [];
    try {
      const { text } = await callGeminiSebi(p1Prompt, 0.1);
      const parsed = safeJsonParse<any>(text);
      p1Rows = Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      chunk.forEach((p) => rejected.push({ problem: p, reason: `Pass 1 error: ${String(e)}` }));
      continue;
    }

    const p1Map = new Map<number, any>(p1Rows.map((r) => [Number(r.idx), r]));
    const survivors: CandidateSebiP2Problem[] = [];

    for (let idx = 0; idx < chunk.length; idx++) {
      const p = chunk[idx];
      const r1 = p1Map.get(idx);
      if (!r1 || r1.valid !== true) {
        rejected.push({ problem: p, reason: r1?.reason || 'Pass 1 dry-run failed' });
        continue;
      }
      survivors.push(p);
    }

    if (survivors.length === 0) continue;

    // PASS 2: Edge cases + multi-language completeness + complexity & explanation audit
    const p2Payload = survivors.map((p, idx) => ({
      idx,
      title: p.title,
      tier: p.tier,
      hiddenCases: p.hiddenCases,
      timeComplexity: p.timeComplexity,
      spaceComplexity: p.spaceComplexity,
      explanation: p.explanation,
      hasAllLangs: Boolean(
        p.starterCode.python && p.starterCode.java && p.starterCode.cpp &&
        p.referenceCode.python && p.referenceCode.java && p.referenceCode.cpp
      ),
    }));

    const p2Prompt = `You are a senior algorithms interviewer performing Pass-2 audit on SEBI Grade A Phase II coding problems.
Verify for EACH problem:
1. "hasAllLangs" is true.
2. Hidden edge cases are realistic, distinct, and verify boundary conditions.
3. Time and space complexity claims are accurate.
4. Explanation gives a clear point-wise optimal approach ("Step 1: ... Step 2: ... Step 3: ...").
Reject ("reject": true) only if there is a real flaw, incorrect complexity, or missing/broken edge cases.

Problems:
${JSON.stringify(p2Payload, null, 2)}

Return ONLY a JSON array:
[
  { "idx": 0, "reject": false, "reason": "Clean and verified" }
]`;

    let p2Rows: any[] = [];
    try {
      const { text } = await callGeminiSebi(p2Prompt, 0.1);
      const parsed = safeJsonParse<any>(text);
      p2Rows = Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      survivors.forEach((p) => rejected.push({ problem: p, reason: `Pass 2 error: ${String(e)}` }));
      continue;
    }

    const p2Map = new Map<number, any>(p2Rows.map((r) => [Number(r.idx), r]));
    for (let idx = 0; idx < survivors.length; idx++) {
      const p: CandidateSebiP2Problem = { ...survivors[idx] };
      const r2 = p2Map.get(idx);
      if (!r2 || r2.reject === true) {
        rejected.push({ problem: p, reason: r2?.reason || 'Pass 2 rejected' });
        continue;
      }
      if (hasSebiArtifacts(`${p.text} ${p.explanation}`)) {
        rejected.push({ problem: p, reason: 'Artifact check failed' });
        continue;
      }
      p.pass1Verified = true;
      p.pass2Verified = true;
      p.verificationNotes = 'Pass 1 sample dry-run matched; Pass 2 complexity & edge-cases verified';
      approved.push(p);
    }
  }

  return { approved, rejected };
}
