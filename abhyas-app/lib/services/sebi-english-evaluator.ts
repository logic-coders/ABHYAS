import { safeJsonParse } from '@/lib/services/gemini';
import { SEBI_ESSAY_RUBRIC, SEBI_PRECIS_RUBRIC } from '@/lib/types/sebi';
import { callGeminiSebi } from '@/lib/services/sebi-verifier';

export interface SebiEssayEvalResult {
  score: number;
  maxMarks: number;
  weightedPercent: number;
  rubricDisclaimer: string;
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
  weakConstructions: string[];
  repetitivePhrases: string[];
  weakArguments: string[];
  missingPerspectives: string[];
  factualInaccuracies: string[];
  vocabularyUpgrades: { original: string; suggested: string; context: string }[];
  betterSentenceAlternatives: { original: string; improved: string; note: string }[];
  improvedIntroduction: string;
  improvedConclusion: string;
  nextAttemptRecommendations: string[];
  weaknessTags: string[];
  modelEssay: string;
  overallSummary: string;
}

export interface SebiPrecisEvalResult {
  score: number;
  maxMarks: number;
  weightedPercent: number;
  wordCount: number;
  targetMinWords: number;
  targetMaxWords: number;
  withinWordLimit: boolean;
  rubricDisclaimer: string;
  parameters: {
    key: string;
    label: string;
    weight: number;
    scoreOutOf10: number;
    weightedContribution: number;
    feedback: string;
  }[];
  titleFeedback: string;
  grammarCorrections: { original: string; corrected: string; reason: string }[];
  copiedPhrases: string[];
  omittedCoreIdeas: string[];
  comparisonNote: string;
  weaknessTags: string[];
  overallSummary: string;
}

export interface SebiCompEvalResult {
  score: number;
  maxMarks: number;
  mcqScore: number;
  mcqMax: number;
  descriptiveScore: number;
  descriptiveMax: number;
  mcqResults: {
    idx: number;
    question: string;
    selectedAnswer: string;
    correctAnswer: string;
    isCorrect: boolean;
    explanation: string;
  }[];
  descriptiveResults: {
    idx: number;
    skillTag: string;
    question: string;
    marksAwarded: number;
    maxMarks: number;
    feedback: string;
    missingKeyPoints: string[];
    modelPoint: string;
  }[];
  weaknessTags: string[];
  overallSummary: string;
}

export function countSebiWords(text: string): number {
  const clean = String(text || '').trim();
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
}

const RUBRIC_DISCLAIMER =
  'Practice evaluation framework (NOT an official SEBI marking scheme). Official Paper 1 is 100 marks / 60 mins online typed.';

/**
 * Evaluates a SEBI Grade A Phase II English Descriptive Essay or Guided Exercise
 * using the 7-criterion weighted practice rubric (20/20/15/15/10/10/10).
 * Explains WHY the writing is weak and HOW to improve — never simply rewriting it.
 */
export async function evaluateSebiEssay(params: {
  domain: string;
  title: string;
  promptText: string;
  responseText: string;
  maxMarks: number;
  minWords: number;
  maxWords: number;
  guidedStep?: string | null;
}): Promise<SebiEssayEvalResult> {
  const { domain, title, promptText, responseText, maxMarks, minWords, maxWords, guidedStep } = params;
  const wordCount = countSebiWords(responseText);

  if (wordCount < 15) {
    return {
      score: 0,
      maxMarks,
      weightedPercent: 0,
      rubricDisclaimer: RUBRIC_DISCLAIMER,
      parameters: SEBI_ESSAY_RUBRIC.map((r) => ({
        key: r.key,
        label: r.label,
        weight: r.weight,
        scoreOutOf10: 0,
        weightedContribution: 0,
        whatWasWeak: 'Response is blank or far too short to evaluate.',
        whyItWasWeak: `Submitted ${wordCount} words against a target of ${minWords}–${maxWords} words.`,
        howToImprove: 'Draft a structured response covering core argument, evidence, and balanced reasoning.',
      })),
      grammarCorrections: [],
      weakConstructions: [],
      repetitivePhrases: [],
      weakArguments: ['No substantive argument submitted.'],
      missingPerspectives: ['Regulatory, investor, market-efficiency, and policy perspectives are absent.'],
      factualInaccuracies: [],
      vocabularyUpgrades: [],
      betterSentenceAlternatives: [],
      improvedIntroduction: `In the evolving landscape of ${domain.toLowerCase()}, "${title}" requires calibrated regulatory balance.`,
      improvedConclusion: `Coordinated policy execution and institutional transparency will determine sustainable outcomes.`,
      nextAttemptRecommendations: [`Aim for ${minWords}–${maxWords} words using the 7-step essay framework.`],
      weaknessTags: ['Insufficient Length'],
      modelEssay: 'Submit at least 30 words to unlock detailed critique and model comparison.',
      overallSummary: `Insufficient text (${wordCount} words) submitted for evaluation.`,
    };
  }

  const prompt = `You are a strict, constructive SEBI Grade A (Phase II Paper 1 – English Descriptive) examiner.

TASK TYPE: ${guidedStep ? `Guided Exercise (${guidedStep})` : 'Full Analytical Essay'}
DOMAIN: ${domain}
TITLE: ${title}
PROMPT: ${promptText}
MAX MARKS: ${maxMarks}
TARGET WORD RANGE: ${minWords}–${maxWords} words (Candidate wrote: ${wordCount} words)

CANDIDATE RESPONSE:
"""
${responseText.slice(0, 8000)}
"""

Score strictly on ALL 7 practice-rubric criteria (scoreOutOf10 = 0 to 10, realistic officer-level grading — do NOT inflate!):
1. relevance (20%): Relevance to topic
2. content (20%): Content and factual accuracy (economic/regulatory/SEBI depth)
3. structure (15%): Structure and organisation (intro, body coherence, conclusion, word count fit)
4. analysis (15%): Critical analysis (trade-offs, causality, counter-views)
5. grammar (10%): Grammar and punctuation
6. vocabulary (10%): Formal regulatory vocabulary & precision
7. clarity (10%): Clarity and coherence (logical flow, conciseness)

CRITICAL TEACHING RULE:
- Do NOT simply rewrite the candidate's essay!
- Explain explicitly WHAT was weak, WHY it lowers exam scoring, and HOW the candidate can fix it independently.
- Identify factual inaccuracies ONLY if genuinely identifiable; otherwise return [].
- Return 1–4 short standardized "weaknessTags" (e.g., "Passive/Weak Intro", "Missing Counter-Argument", "Subject-Verb Errors", "Repetitive Phrasing", "Informal Tone", "Word-Limit Deviation", "Shallow Regulatory Depth").

Return ONLY a valid JSON object (no markdown fences):
{
  "parameters": [
    { "key": "relevance", "scoreOutOf10": 7.0, "whatWasWeak": "...", "whyItWasWeak": "...", "howToImprove": "..." },
    { "key": "content", "scoreOutOf10": 6.0, "whatWasWeak": "...", "whyItWasWeak": "...", "howToImprove": "..." },
    { "key": "structure", "scoreOutOf10": 6.5, "whatWasWeak": "...", "whyItWasWeak": "...", "howToImprove": "..." },
    { "key": "analysis", "scoreOutOf10": 5.5, "whatWasWeak": "...", "whyItWasWeak": "...", "howToImprove": "..." },
    { "key": "grammar", "scoreOutOf10": 7.0, "whatWasWeak": "...", "whyItWasWeak": "...", "howToImprove": "..." },
    { "key": "vocabulary", "scoreOutOf10": 6.5, "whatWasWeak": "...", "whyItWasWeak": "...", "howToImprove": "..." },
    { "key": "clarity", "scoreOutOf10": 6.5, "whatWasWeak": "...", "whyItWasWeak": "...", "howToImprove": "..." }
  ],
  "grammarCorrections": [{ "original": "...", "corrected": "...", "reason": "..." }],
  "weakConstructions": ["..."],
  "repetitivePhrases": ["..."],
  "weakArguments": ["..."],
  "missingPerspectives": ["..."],
  "factualInaccuracies": ["..."],
  "vocabularyUpgrades": [{ "original": "...", "suggested": "...", "context": "..." }],
  "betterSentenceAlternatives": [{ "original": "...", "improved": "...", "note": "..." }],
  "improvedIntroduction": "...",
  "improvedConclusion": "...",
  "nextAttemptRecommendations": ["..."],
  "weaknessTags": ["..."],
  "modelEssay": "...",
  "overallSummary": "..."
}`;

  const { text } = await callGeminiSebi(prompt, 0.25, 12288, 90000);
  const parsed = safeJsonParse<any>(text);
  const pMap = new Map<string, any>(
    Array.isArray(parsed?.parameters) ? parsed.parameters.map((p: any) => [String(p.key), p]) : []
  );

  let weightedPercent = 0;
  const parameters = SEBI_ESSAY_RUBRIC.map((r) => {
    const raw = pMap.get(r.key) || {};
    const scoreOutOf10 = Math.max(0, Math.min(10, Math.round((Number(raw.scoreOutOf10) || 0) * 10) / 10));
    const weightedContribution = Math.round(((scoreOutOf10 / 10) * r.weight) * 100) / 100;
    weightedPercent += weightedContribution;
    return {
      key: r.key,
      label: r.label,
      weight: r.weight,
      scoreOutOf10,
      weightedContribution,
      whatWasWeak: String(raw.whatWasWeak || 'Tighten specificity and officer-grade framing.'),
      whyItWasWeak: String(raw.whyItWasWeak || 'SEBI examiners reward precision and analytical balance.'),
      howToImprove: String(raw.howToImprove || 'Link each claim to a concrete market mechanism or policy outcome.'),
    };
  });

  weightedPercent = Math.round(weightedPercent * 10) / 10;
  const score = Math.round(((weightedPercent / 100) * maxMarks) * 100) / 100;

  return {
    score,
    maxMarks,
    weightedPercent,
    rubricDisclaimer: RUBRIC_DISCLAIMER,
    parameters,
    grammarCorrections: Array.isArray(parsed?.grammarCorrections)
      ? parsed.grammarCorrections.slice(0, 10).map((g: any) => ({
          original: String(g?.original || ''),
          corrected: String(g?.corrected || ''),
          reason: String(g?.reason || ''),
        }))
      : [],
    weakConstructions: Array.isArray(parsed?.weakConstructions) ? parsed.weakConstructions.map(String).slice(0, 6) : [],
    repetitivePhrases: Array.isArray(parsed?.repetitivePhrases) ? parsed.repetitivePhrases.map(String).slice(0, 6) : [],
    weakArguments: Array.isArray(parsed?.weakArguments) ? parsed.weakArguments.map(String).slice(0, 6) : [],
    missingPerspectives: Array.isArray(parsed?.missingPerspectives) ? parsed.missingPerspectives.map(String).slice(0, 6) : [],
    factualInaccuracies: Array.isArray(parsed?.factualInaccuracies) ? parsed.factualInaccuracies.map(String).slice(0, 5) : [],
    vocabularyUpgrades: Array.isArray(parsed?.vocabularyUpgrades)
      ? parsed.vocabularyUpgrades.slice(0, 8).map((v: any) => ({
          original: String(v?.original || ''),
          suggested: String(v?.suggested || ''),
          context: String(v?.context || ''),
        }))
      : [],
    betterSentenceAlternatives: Array.isArray(parsed?.betterSentenceAlternatives)
      ? parsed.betterSentenceAlternatives.slice(0, 6).map((b: any) => ({
          original: String(b?.original || ''),
          improved: String(b?.improved || ''),
          note: String(b?.note || ''),
        }))
      : [],
    improvedIntroduction: String(parsed?.improvedIntroduction || ''),
    improvedConclusion: String(parsed?.improvedConclusion || ''),
    nextAttemptRecommendations: Array.isArray(parsed?.nextAttemptRecommendations)
      ? parsed.nextAttemptRecommendations.map(String).slice(0, 5)
      : [],
    weaknessTags: Array.isArray(parsed?.weaknessTags) ? parsed.weaknessTags.map(String).slice(0, 5) : [],
    modelEssay: String(parsed?.modelEssay || ''),
    overallSummary: String(parsed?.overallSummary || 'Essay evaluation completed.'),
  };
}

/**
 * Evaluates a SEBI Grade A Précis Writing submission against ~1/3rd word limit and model précis.
 */
export async function evaluateSebiPrecis(params: {
  title: string;
  passageText: string;
  responseText: string;
  titleInput: string;
  maxMarks: number;
  targetMinWords: number;
  targetMaxWords: number;
  modelTitle: string;
  modelPrecis: string;
}): Promise<SebiPrecisEvalResult> {
  const { title, passageText, responseText, titleInput, maxMarks, targetMinWords, targetMaxWords, modelTitle, modelPrecis } = params;
  const wordCount = countSebiWords(responseText);
  const withinWordLimit = wordCount >= targetMinWords && wordCount <= targetMaxWords;

  // Deterministic word-limit score out of 10
  let wordLimitScore = 10;
  if (wordCount === 0) wordLimitScore = 0;
  else if (wordCount < targetMinWords) {
    wordLimitScore = Math.max(2, Math.round((10 - ((targetMinWords - wordCount) / Math.max(targetMinWords, 1)) * 12) * 10) / 10);
  } else if (wordCount > targetMaxWords) {
    wordLimitScore = Math.max(1, Math.round((10 - ((wordCount - targetMaxWords) / Math.max(targetMaxWords, 1)) * 15) * 10) / 10);
  }

  if (wordCount < 10) {
    return {
      score: 0,
      maxMarks,
      weightedPercent: 0,
      wordCount,
      targetMinWords,
      targetMaxWords,
      withinWordLimit: false,
      rubricDisclaimer: RUBRIC_DISCLAIMER,
      parameters: SEBI_PRECIS_RUBRIC.map((r) => ({
        key: r.key,
        label: r.label,
        weight: r.weight,
        scoreOutOf10: 0,
        weightedContribution: 0,
        feedback: 'No substantive précis submitted.',
      })),
      titleFeedback: 'Provide a concise 4–7 word thematic title.',
      grammarCorrections: [],
      copiedPhrases: [],
      omittedCoreIdeas: ['All central arguments of the original passage are missing.'],
      comparisonNote: 'Submit a précis to unlock comparison with the model answer.',
      weaknessTags: ['Insufficient Length'],
      overallSummary: 'Précis submission too short to score.',
    };
  }

  const prompt = `You are a strict SEBI Grade A Précis Writing examiner.

ORIGINAL PASSAGE (${title}):
"""
${passageText}
"""

TARGET WORD RANGE (~1/3rd): ${targetMinWords}–${targetMaxWords} words (Candidate wrote: ${wordCount} words)
CANDIDATE TITLE: "${titleInput || '(missing)'}"
CANDIDATE PRECIS:
"""
${responseText.slice(0, 4000)}
"""

REFERENCE MODEL TITLE: "${modelTitle}"
REFERENCE MODEL PRECIS: "${modelPrecis}"

Evaluate strictly across these 6 AI criteria (scoreOutOf10 = 0 to 10; we override wordLimit deterministically):
- centralIdea (25%): Coverage of central idea
- conciseness (15%): Elimination of examples/fluff
- accuracy (20%): Fidelity to passage (NO outside opinions, NO distortion, third-person indirect speech)
- grammar (10%): Grammar & punctuation
- clarity (10%): Clarity & readability
- structure (10%): Logical flow & title quality

Also extract verbatim copied phrases (if any >5 words lifted), omitted core ideas, grammar corrections, comparison note vs model précis, and 1–4 short weaknessTags.

Return ONLY a valid JSON object:
{
  "parameters": [
    { "key": "centralIdea", "scoreOutOf10": 7.0, "feedback": "..." },
    { "key": "conciseness", "scoreOutOf10": 6.5, "feedback": "..." },
    { "key": "accuracy", "scoreOutOf10": 7.0, "feedback": "..." },
    { "key": "grammar", "scoreOutOf10": 7.5, "feedback": "..." },
    { "key": "clarity", "scoreOutOf10": 7.0, "feedback": "..." },
    { "key": "structure", "scoreOutOf10": 6.5, "feedback": "..." }
  ],
  "titleFeedback": "...",
  "grammarCorrections": [{ "original": "...", "corrected": "...", "reason": "..." }],
  "copiedPhrases": ["..."],
  "omittedCoreIdeas": ["..."],
  "comparisonNote": "...",
  "weaknessTags": ["..."],
  "overallSummary": "..."
}`;

  const { text } = await callGeminiSebi(prompt, 0.2, 8192, 75000);
  const parsed = safeJsonParse<any>(text);
  const pMap = new Map<string, any>(
    Array.isArray(parsed?.parameters) ? parsed.parameters.map((p: any) => [String(p.key), p]) : []
  );

  let weightedPercent = 0;
  const parameters = SEBI_PRECIS_RUBRIC.map((r) => {
    if (r.key === 'wordLimit') {
      const wc = Math.round(((wordLimitScore / 10) * r.weight) * 100) / 100;
      weightedPercent += wc;
      return {
        key: r.key,
        label: r.label,
        weight: r.weight,
        scoreOutOf10: wordLimitScore,
        weightedContribution: wc,
        feedback: withinWordLimit
          ? `Excellent discipline: ${wordCount} words is inside the target ${targetMinWords}–${targetMaxWords} word band.`
          : `Out of band: ${wordCount} words vs target ${targetMinWords}–${targetMaxWords} words (~1/3rd rule).`,
      };
    }
    const raw = pMap.get(r.key) || {};
    const scoreOutOf10 = Math.max(0, Math.min(10, Math.round((Number(raw.scoreOutOf10) || 0) * 10) / 10));
    const wc = Math.round(((scoreOutOf10 / 10) * r.weight) * 100) / 100;
    weightedPercent += wc;
    return {
      key: r.key,
      label: r.label,
      weight: r.weight,
      scoreOutOf10,
      weightedContribution: wc,
      feedback: String(raw.feedback || 'Keep paraphrasing crisp and strictly third-person.'),
    };
  });

  weightedPercent = Math.round(weightedPercent * 10) / 10;
  const score = Math.round(((weightedPercent / 100) * maxMarks) * 100) / 100;
  const tags = Array.isArray(parsed?.weaknessTags) ? parsed.weaknessTags.map(String).slice(0, 4) : [];
  if (!withinWordLimit && !tags.includes('Word-Limit Deviation')) tags.push('Word-Limit Deviation');

  return {
    score,
    maxMarks,
    weightedPercent,
    wordCount,
    targetMinWords,
    targetMaxWords,
    withinWordLimit,
    rubricDisclaimer: RUBRIC_DISCLAIMER,
    parameters,
    titleFeedback: String(parsed?.titleFeedback || (titleInput ? 'Title evaluated.' : 'Missing title — always add a concise title.')),
    grammarCorrections: Array.isArray(parsed?.grammarCorrections)
      ? parsed.grammarCorrections.slice(0, 8).map((g: any) => ({
          original: String(g?.original || ''),
          corrected: String(g?.corrected || ''),
          reason: String(g?.reason || ''),
        }))
      : [],
    copiedPhrases: Array.isArray(parsed?.copiedPhrases) ? parsed.copiedPhrases.map(String).slice(0, 5) : [],
    omittedCoreIdeas: Array.isArray(parsed?.omittedCoreIdeas) ? parsed.omittedCoreIdeas.map(String).slice(0, 5) : [],
    comparisonNote: String(parsed?.comparisonNote || ''),
    weaknessTags: tags,
    overallSummary: String(parsed?.overallSummary || 'Précis evaluated.'),
  };
}

/**
 * Evaluates Comprehension task: deterministic MCQ scoring + AI grading of descriptive sub-questions.
 */
export async function evaluateSebiComprehension(params: {
  passageText: string;
  mcqQuestions: { idx: number; question: string; options: string[]; correctAnswer: string; explanation: string; selectedAnswer?: string }[];
  subQuestions: { idx: number; question: string; skillTag: string; marks: number; responseText?: string; modelPoint: string }[];
  maxMarks: number;
}): Promise<SebiCompEvalResult> {
  const { passageText, mcqQuestions, subQuestions, maxMarks } = params;

  const hasMcqs = mcqQuestions.length > 0;
  const hasDesc = subQuestions.length > 0;
  const rawDescTotal = subQuestions.reduce((acc, q) => acc + (q.marks || 0), 0);

  // Split task maxMarks cleanly between MCQs and descriptive sub-questions
  const mcqMax = hasMcqs ? (hasDesc ? Math.round(maxMarks * 0.35) : maxMarks) : 0;
  const descMax = Math.max(0, maxMarks - mcqMax);

  let correctMcqs = 0;
  const mcqResults = mcqQuestions.map((m) => {
    const sel = String(m.selectedAnswer || '').trim().toUpperCase().slice(0, 1);
    const cor = String(m.correctAnswer || '').trim().toUpperCase().slice(0, 1);
    const isCorrect = sel.length === 1 && sel === cor;
    if (isCorrect) correctMcqs++;
    return {
      idx: m.idx,
      question: m.question,
      selectedAnswer: sel,
      correctAnswer: cor,
      isCorrect,
      explanation: m.explanation,
    };
  });
  const mcqScore = hasMcqs ? Math.round(((correctMcqs / mcqQuestions.length) * mcqMax) * 100) / 100 : 0;

  // Grade descriptive sub-questions with Gemini strictly against passage text
  let descriptiveResults: SebiCompEvalResult['descriptiveResults'] = [];
  const weaknessSet = new Set<string>();
  if (hasMcqs && correctMcqs < mcqQuestions.length) weaknessSet.add('Comprehension MCQ Inference');

  if (hasDesc) {
    const anyTyped = subQuestions.some((s) => countSebiWords(s.responseText || '') >= 5);
    if (!anyTyped) {
      descriptiveResults = subQuestions.map((s) => ({
        idx: s.idx,
        skillTag: s.skillTag,
        question: s.question,
        marksAwarded: 0,
        maxMarks: s.marks,
        feedback: 'Answer not attempted or too brief.',
        missingKeyPoints: [s.modelPoint],
        modelPoint: s.modelPoint,
      }));
      weaknessSet.add('Incomplete Descriptive Answers');
    } else {
      const payload = subQuestions.map((s) => ({
        idx: s.idx,
        skillTag: s.skillTag,
        question: s.question,
        rawMax: s.marks,
        modelPoint: s.modelPoint,
        studentAnswer: String(s.responseText || '').slice(0, 1500),
      }));
      const prompt = `You are a SEBI Grade A Reading Comprehension examiner grading descriptive answers strictly from the passage.

PASSAGE:
"""
${passageText}
"""

SUB-QUESTIONS & CANDIDATE ANSWERS:
${JSON.stringify(payload, null, 2)}

For EACH question, award realistic marks (0 to rawMax) based on passage fidelity, clarity, own-words paraphrasing, and skill accuracy (do NOT award marks for outside opinions). Note missing key points concisely.

Return ONLY a valid JSON array:
[
  { "idx": 0, "marksAwarded": 7.5, "feedback": "...", "missingKeyPoints": ["..."] }
]`;
      const { text } = await callGeminiSebi(prompt, 0.2, 6144, 60000);
      const parsed = safeJsonParse<any>(text);
      const rMap = new Map<number, any>(Array.isArray(parsed) ? parsed.map((r: any) => [Number(r.idx), r]) : []);

      descriptiveResults = subQuestions.map((s) => {
        const r = rMap.get(s.idx) || {};
        const awarded = Math.max(0, Math.min(s.marks, Math.round((Number(r.marksAwarded) || 0) * 10) / 10));
        if (awarded < s.marks * 0.55) weaknessSet.add(`Comp: ${s.skillTag}`);
        return {
          idx: s.idx,
          skillTag: s.skillTag,
          question: s.question,
          marksAwarded: awarded,
          maxMarks: s.marks,
          feedback: String(r.feedback || 'Keep answers concise, own-words, and grounded strictly in the passage.'),
          missingKeyPoints: Array.isArray(r.missingKeyPoints) ? r.missingKeyPoints.map(String).slice(0, 4) : [],
          modelPoint: s.modelPoint,
        };
      });
    }
  }

  const rawDescAwarded = descriptiveResults.reduce((acc, r) => acc + r.marksAwarded, 0);
  const descriptiveScore =
    hasDesc && rawDescTotal > 0 ? Math.round(((rawDescAwarded / rawDescTotal) * descMax) * 100) / 100 : 0;
  const totalScore = Math.round((mcqScore + descriptiveScore) * 100) / 100;

  return {
    score: totalScore,
    maxMarks,
    mcqScore,
    mcqMax,
    descriptiveScore,
    descriptiveMax: descMax,
    mcqResults,
    descriptiveResults,
    weaknessTags: Array.from(weaknessSet).slice(0, 5),
    overallSummary: `Comprehension scored ${totalScore}/${maxMarks} (MCQs: ${correctMcqs}/${mcqQuestions.length}${hasDesc ? `, Descriptive: ${descriptiveScore}/${descMax}` : ''}).`,
  };
}
