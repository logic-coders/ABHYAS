import { safeJsonParse } from '@/lib/services/gemini';
import { RBI_ESSAY_RUBRIC } from '@/lib/types/rbi';
import { callGeminiRbi } from '@/lib/services/rbi-verifier';

export interface RbiEssayEvaluationResult {
  score: number;
  maxMarks: number;
  weightedPercent: number;
  parameters: {
    key: string;
    label: string;
    weight: number;
    scoreOutOf10: number;
    weightedContribution: number;
    whatWasWeak: string;
    whyItWasWeak: string;
    howToImprove: string;
  }[];
  grammarCorrections: { original: string; corrected: string; reason: string }[];
  weakArguments: string[];
  missingDimensions: string[];
  repetitiveSentences: string[];
  vocabularyUpgrades: { original: string; suggested: string; context: string }[];
  improvedIntroduction: string;
  improvedConclusion: string;
  modelEssay: string;
  overallSummary: string;
}

export function countWords(text: string): number {
  const clean = String(text || '').trim();
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
}

/**
 * Evaluates an RBI Paper II descriptive essay strictly across the 7 weighted parameters:
 * Relevance (20%), Content (20%), Structure (15%), Analysis (15%),
 * Grammar (10%), Vocabulary (10%), Clarity & Coherence (10%) = 100%.
 *
 * Explains WHAT was weak, WHY it was weak, and HOW to improve — never merely rewriting.
 */
export async function evaluateRbiEssay(params: {
  domain: string;
  title: string;
  promptText: string;
  responseText: string;
  maxMarks: number;
  minWords: number;
  maxWords: number;
}): Promise<RbiEssayEvaluationResult> {
  const { domain, title, promptText, responseText, maxMarks, minWords, maxWords } = params;
  const wordCount = countWords(responseText);

  if (wordCount < 15) {
    return {
      score: 0,
      maxMarks,
      weightedPercent: 0,
      parameters: RBI_ESSAY_RUBRIC.map((r) => ({
        key: r.key,
        label: r.label,
        weight: r.weight,
        scoreOutOf10: 0,
        weightedContribution: 0,
        whatWasWeak: 'Response is empty or too brief to assess.',
        whyItWasWeak: `Only ${wordCount} words submitted against a target of ${minWords}–${maxWords} words.`,
        howToImprove: 'Draft a structured Introduction, 2–3 analytical Body Paragraphs, and a balanced Conclusion.',
      })),
      grammarCorrections: [],
      weakArguments: ['Insufficient content to evaluate argument strength.'],
      missingDimensions: ['Context, economic impact, challenges, and actionable policy recommendations are all absent.'],
      repetitiveSentences: [],
      vocabularyUpgrades: [],
      improvedIntroduction: `In India’s evolving ${domain.toLowerCase()} landscape, "${title}" warrants balanced policy attention.`,
      improvedConclusion: `Sustained reforms grounded in evidence and institutional accountability will determine long-term outcomes.`,
      modelEssay: 'Please write at least 100 words to unlock a tailored model essay comparison.',
      overallSummary: `Not enough text (${wordCount} words) to generate a full diagnostic evaluation.`,
    };
  }

  const prompt = `You are a strict, constructive RBI Grade A Descriptive English examiner evaluating a candidate's essay.

DOMAIN: ${domain}
TITLE: ${title}
PROMPT: ${promptText}
MAX MARKS: ${maxMarks}
TARGET WORD RANGE: ${minWords}–${maxWords} words (Candidate wrote: ${wordCount} words)

CANDIDATE ESSAY:
"""
${responseText.slice(0, 8000)}
"""

Evaluate rigorously on ALL 7 weighted parameters (scoreOutOf10 must be 0 to 10, realistic, strict examiner standard — NOT inflated!):
1. relevance (20%): Relevance to topic
2. content (20%): Content and knowledge (factual accuracy, economic/institutional depth)
3. structure (15%): Structure and organisation (intro, body flow, conclusion, word count discipline)
4. analysis (15%): Analytical depth (causality, trade-offs, balanced counter-arguments)
5. grammar (10%): Grammar and sentence construction
6. vocabulary (10%): Vocabulary (precision, formal register, non-repetition)
7. clarity (10%): Clarity and coherence (logical transitions, conciseness)

CRITICAL FEEDBACK STANDARD:
- Do NOT merely rewrite the student's essay!
- For EVERY parameter, explicitly state:
  - "whatWasWeak": exact weakness observed in the candidate's essay
  - "whyItWasWeak": why that hurts RBI examiner scoring
  - "howToImprove": concrete, actionable fix
- Provide specific grammarCorrections quoting actual phrases from the essay.
- Flag weakArguments, missingDimensions, repetitiveSentences, and stronger vocabularyUpgrades.
- Provide an improvedIntroduction, improvedConclusion, and a concise ~${Math.min(Math.max(minWords, 250), 320)}-word modelEssay.

Return ONLY a valid JSON object (no markdown fences):
{
  "parameters": [
    { "key": "relevance", "scoreOutOf10": 7.5, "whatWasWeak": "...", "whyItWasWeak": "...", "howToImprove": "..." },
    { "key": "content", "scoreOutOf10": 6.5, "whatWasWeak": "...", "whyItWasWeak": "...", "howToImprove": "..." },
    { "key": "structure", "scoreOutOf10": 7.0, "whatWasWeak": "...", "whyItWasWeak": "...", "howToImprove": "..." },
    { "key": "analysis", "scoreOutOf10": 6.0, "whatWasWeak": "...", "whyItWasWeak": "...", "howToImprove": "..." },
    { "key": "grammar", "scoreOutOf10": 7.5, "whatWasWeak": "...", "whyItWasWeak": "...", "howToImprove": "..." },
    { "key": "vocabulary", "scoreOutOf10": 6.5, "whatWasWeak": "...", "whyItWasWeak": "...", "howToImprove": "..." },
    { "key": "clarity", "scoreOutOf10": 7.0, "whatWasWeak": "...", "whyItWasWeak": "...", "howToImprove": "..." }
  ],
  "grammarCorrections": [
    { "original": "...", "corrected": "...", "reason": "..." }
  ],
  "weakArguments": ["..."],
  "missingDimensions": ["..."],
  "repetitiveSentences": ["..."],
  "vocabularyUpgrades": [
    { "original": "...", "suggested": "...", "context": "..." }
  ],
  "improvedIntroduction": "...",
  "improvedConclusion": "...",
  "modelEssay": "...",
  "overallSummary": "..."
}`;

  const { text } = await callGeminiRbi(prompt, 0.25, 12288, 90000);
  const parsed = safeJsonParse<any>(text);

  const paramMap = new Map<string, any>(
    Array.isArray(parsed?.parameters) ? parsed.parameters.map((p: any) => [String(p.key), p]) : []
  );

  let weightedPercent = 0;
  const parameters = RBI_ESSAY_RUBRIC.map((r) => {
    const raw = paramMap.get(r.key) || {};
    const scoreOutOf10 = Math.max(0, Math.min(10, Math.round((Number(raw.scoreOutOf10) || 0) * 10) / 10));
    const weightedContribution = Math.round(((scoreOutOf10 / 10) * r.weight) * 100) / 100;
    weightedPercent += weightedContribution;
    return {
      key: r.key,
      label: r.label,
      weight: r.weight,
      scoreOutOf10,
      weightedContribution,
      whatWasWeak: String(raw.whatWasWeak || 'No major defect noted; tighten precision further.'),
      whyItWasWeak: String(raw.whyItWasWeak || 'High-scoring essays connect claims directly to institutional outcomes.'),
      howToImprove: String(raw.howToImprove || 'Back claims with concrete mechanisms and concise transitions.'),
    };
  });

  weightedPercent = Math.round(weightedPercent * 10) / 10;
  const score = Math.round(((weightedPercent / 100) * maxMarks) * 100) / 100;

  return {
    score,
    maxMarks,
    weightedPercent,
    parameters,
    grammarCorrections: Array.isArray(parsed?.grammarCorrections)
      ? parsed.grammarCorrections.slice(0, 10).map((g: any) => ({
          original: String(g?.original || ''),
          corrected: String(g?.corrected || ''),
          reason: String(g?.reason || ''),
        }))
      : [],
    weakArguments: Array.isArray(parsed?.weakArguments) ? parsed.weakArguments.map(String).slice(0, 6) : [],
    missingDimensions: Array.isArray(parsed?.missingDimensions) ? parsed.missingDimensions.map(String).slice(0, 6) : [],
    repetitiveSentences: Array.isArray(parsed?.repetitiveSentences) ? parsed.repetitiveSentences.map(String).slice(0, 6) : [],
    vocabularyUpgrades: Array.isArray(parsed?.vocabularyUpgrades)
      ? parsed.vocabularyUpgrades.slice(0, 8).map((v: any) => ({
          original: String(v?.original || ''),
          suggested: String(v?.suggested || ''),
          context: String(v?.context || ''),
        }))
      : [],
    improvedIntroduction: String(parsed?.improvedIntroduction || ''),
    improvedConclusion: String(parsed?.improvedConclusion || ''),
    modelEssay: String(parsed?.modelEssay || ''),
    overallSummary: String(parsed?.overallSummary || 'Evaluation complete.'),
  };
}
