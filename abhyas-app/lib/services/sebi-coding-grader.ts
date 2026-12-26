import { safeJsonParse } from '@/lib/services/gemini';
import { callGeminiSebi } from '@/lib/services/sebi-verifier';
import { SebiCodingLanguage, SebiCodingTier } from '@/lib/types';

export interface CodingCaseEvaluation {
  label: string;
  passed: boolean;
  note: string;
}

export interface CodingProblemEvaluation {
  marksAwarded: number;
  maxMarks: number;
  passedCases: number;
  totalCases: number;
  verdict: 'AC' | 'PARTIAL' | 'WA' | 'COMPILE_ERROR' | 'UNATTEMPTED';
  timeComplexityObserved: string;
  feedback: string;
  improvementTips: string[];
  caseResults: CodingCaseEvaluation[];
}

/**
 * Evaluates a candidate's Python / Java / C++ submission for a SEBI Grade A Phase II Paper 2 coding problem
 * strictly via deterministic AI dry-run & rubric tracing (NO arbitrary code execution on serverless functions!).
 */
export async function gradeSebiCodingSubmission(params: {
  title: string;
  statement: string;
  inputFormat: string;
  outputFormat: string;
  constraints: string;
  tier: SebiCodingTier;
  maxMarks: number;
  expectedTimeComplexity: string;
  sampleCases: { input: string; output: string; explanation?: string }[];
  hiddenCases: { input: string; output: string; description?: string }[];
  referenceCode: { python?: string; java?: string; cpp?: string };
  language: SebiCodingLanguage;
  code: string;
}): Promise<CodingProblemEvaluation> {
  const trimmedCode = String(params.code || '').trim();
  const totalCases = params.sampleCases.length + params.hiddenCases.length;

  if (!trimmedCode || trimmedCode.length < 15) {
    return {
      marksAwarded: 0,
      maxMarks: params.maxMarks,
      passedCases: 0,
      totalCases: Math.max(1, totalCases),
      verdict: 'UNATTEMPTED',
      timeComplexityObserved: 'N/A',
      feedback: 'No substantive solution submitted.',
      improvementTips: ['Write a complete solution in Python, Java, or C++ handling standard input/output and edge cases.'],
      caseResults: [],
    };
  }

  const allCases = [
    ...params.sampleCases.map((c, i) => ({
      label: `Sample ${i + 1}`,
      input: c.input,
      expectedOutput: c.output,
      description: c.explanation || '',
    })),
    ...params.hiddenCases.map((c, i) => ({
      label: `Hidden ${i + 1}`,
      input: c.input,
      expectedOutput: c.output,
      description: c.description || '',
    })),
  ];

  const prompt = `You are an automated Parikshak-style SEBI Grade A Phase II (IT Coding) judge grading a candidate's ${params.language.toUpperCase()} submission.
Trace the candidate's code CAREFULLY line-by-line (DO NOT reward non-working pseudo-code or untouched starter templates!).

PROBLEM: ${params.title} (${params.tier}, Max Marks: ${params.maxMarks})
STATEMENT: ${params.statement}
INPUT FORMAT: ${params.inputFormat}
OUTPUT FORMAT: ${params.outputFormat}
CONSTRAINTS: ${params.constraints}
EXPECTED OPTIMAL TIME COMPLEXITY: ${params.expectedTimeComplexity}

TEST CASES:
${JSON.stringify(allCases, null, 2)}

REFERENCE (${params.language.toUpperCase()}):
${params.referenceCode[params.language] || params.referenceCode.python || ''}

CANDIDATE CODE (${params.language.toUpperCase()}):
${trimmedCode}

GRADING RUBRIC (Max ${params.maxMarks} marks):
- Syntax/compile error or empty placeholder: 0 marks, verdict "COMPILE_ERROR".
- Pass proportion of test cases + check constraints/complexity (brute-force O(n^2) failing large N should lose ~25-40% marks on Medium/High).
- Round marksAwarded to nearest 0.5, strictly between 0 and ${params.maxMarks}.
- Set verdict: "AC" (all cases pass & optimal), "PARTIAL" (some marks earned), "WA" (0 cases pass, compiles), or "COMPILE_ERROR".

Return ONLY valid JSON:
{
  "marksAwarded": 0,
  "passedCases": 0,
  "verdict": "PARTIAL",
  "timeComplexityObserved": "O(n log n)",
  "feedback": "Concise 2-sentence grading explanation.",
  "improvementTips": ["Tip 1", "Tip 2"],
  "caseResults": [
    { "label": "Sample 1", "passed": true, "note": "Matches output" }
  ]
}`;

  try {
    const { text } = await callGeminiSebi(prompt, 0.05, 8192);
    const parsed = safeJsonParse<any>(text);
    const rawMarks = Number(parsed?.marksAwarded);
    const marksAwarded = Number.isFinite(rawMarks)
      ? Math.max(0, Math.min(params.maxMarks, Math.round(rawMarks * 2) / 2))
      : 0;
    const caseResults: CodingCaseEvaluation[] = Array.isArray(parsed?.caseResults)
      ? parsed.caseResults.slice(0, allCases.length).map((c: any, idx: number) => ({
          label: String(c?.label || allCases[idx]?.label || `Case ${idx + 1}`),
          passed: Boolean(c?.passed),
          note: String(c?.note || '').slice(0, 180),
        }))
      : [];
    const passedCases = Number.isFinite(Number(parsed?.passedCases))
      ? Math.max(0, Math.min(allCases.length, Math.round(Number(parsed.passedCases))))
      : caseResults.filter((c) => c.passed).length;

    const validVerdicts = ['AC', 'PARTIAL', 'WA', 'COMPILE_ERROR'];
    const verdict: CodingProblemEvaluation['verdict'] = validVerdicts.includes(parsed?.verdict)
      ? parsed.verdict
      : marksAwarded >= params.maxMarks
      ? 'AC'
      : marksAwarded > 0
      ? 'PARTIAL'
      : 'WA';

    return {
      marksAwarded,
      maxMarks: params.maxMarks,
      passedCases,
      totalCases: Math.max(1, allCases.length),
      verdict,
      timeComplexityObserved: String(parsed?.timeComplexityObserved || 'Unknown').slice(0, 60),
      feedback: String(parsed?.feedback || 'Submission evaluated.').slice(0, 400),
      improvementTips: Array.isArray(parsed?.improvementTips)
        ? parsed.improvementTips.slice(0, 4).map((t: any) => String(t).slice(0, 180))
        : [],
      caseResults,
    };
  } catch (err: any) {
    console.error('[SEBI-Grader] Evaluation error:', err);
    return {
      marksAwarded: 0,
      maxMarks: params.maxMarks,
      passedCases: 0,
      totalCases: Math.max(1, allCases.length),
      verdict: 'PARTIAL',
      timeComplexityObserved: 'Pending',
      feedback: 'Automated judge encountered a temporary error. Please compare your code with the reference solution or retry grading in Practice.',
      improvementTips: ['Verify edge cases against the reference solutions in Python, Java, and C++.'],
      caseResults: [],
    };
  }
}

/**
 * Official SEBI Grade A Phase II (IT Coding) best-of-tier scoring rule:
 * - Simple: Best 3 of 4 × 10M = max 30M
 * - Medium: Best 2 of 3 × 20M = max 40M
 * - High:   Best 1 of 2 × 30M = max 30M
 * Extra lower-scoring attempted problems in a tier are marked countedInTier = false.
 */
export function computeSebiP2BestOfTiers(
  rows: { questionId: string; tier: SebiCodingTier; marksAwarded: number; isAttempted: boolean }[]
): {
  totalScore: number;
  countedMap: Map<string, boolean>;
  tierSummary: Record<SebiCodingTier, { required: number; total: number; attempted: number; scored: number; maxScore: number }>;
} {
  const limits: Record<SebiCodingTier, { required: number; maxPerQ: number; maxTotal: number }> = {
    SIMPLE: { required: 3, maxPerQ: 10, maxTotal: 30 },
    MEDIUM: { required: 2, maxPerQ: 20, maxTotal: 40 },
    HIGH: { required: 1, maxPerQ: 30, maxTotal: 30 },
  };

  const countedMap = new Map<string, boolean>();
  const tierSummary: Record<
    SebiCodingTier,
    { required: number; total: number; attempted: number; scored: number; maxScore: number }
  > = {
    SIMPLE: { required: 3, total: 0, attempted: 0, scored: 0, maxScore: 30 },
    MEDIUM: { required: 2, total: 0, attempted: 0, scored: 0, maxScore: 40 },
    HIGH: { required: 1, total: 0, attempted: 0, scored: 0, maxScore: 30 },
  };

  let totalScore = 0;

  for (const tier of ['SIMPLE', 'MEDIUM', 'HIGH'] as SebiCodingTier[]) {
    const group = rows.filter((r) => r.tier === tier);
    tierSummary[tier].total = group.length;
    const attempted = group.filter((r) => r.isAttempted);
    tierSummary[tier].attempted = attempted.length;

    // Sort attempted descending by marksAwarded; top `required` count!
    const sorted = [...attempted].sort((a, b) => b.marksAwarded - a.marksAwarded);
    const keepIds = new Set(sorted.slice(0, limits[tier].required).map((r) => r.questionId));

    let tierScore = 0;
    for (const item of group) {
      const counted = keepIds.has(item.questionId);
      countedMap.set(item.questionId, counted);
      if (counted) tierScore += item.marksAwarded;
    }

    tierSummary[tier].scored = Math.round(Math.min(limits[tier].maxTotal, tierScore) * 100) / 100;
    totalScore += tierSummary[tier].scored;
  }

  return {
    totalScore: Math.round(Math.min(100, totalScore) * 100) / 100,
    countedMap,
    tierSummary,
  };
}
