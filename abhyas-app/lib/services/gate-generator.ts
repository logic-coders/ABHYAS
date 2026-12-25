import { v4 as uuidv4 } from 'uuid';
import mongoose from 'mongoose';
import connectToDatabase from '@/lib/db/mongoose';
import { ensureExamsAndGateSubjectsSeeded } from '@/lib/db/exam-seed';
import { DailyQuiz } from '@/lib/models/DailyQuiz';
import { DailyQuizQuestion } from '@/lib/models/DailyQuizQuestion';
import { Question } from '@/lib/models/Question';
import {
  GATE_CS_SUBJECTS,
  GATE_DAILY_DURATION_MINUTES,
  GATE_TOTAL_DAILY_QUESTIONS,
  GateDifficulty,
  GateQuestionType,
  GateSubjectDefinition,
} from '@/lib/types';
import { getTodayDateIST } from '@/lib/utils/date-utils';
import { safeJsonParse } from '@/lib/services/gemini';
import {
  buildNumericSkeleton,
  CandidateGateQuestion,
  checkQuestionDuplicate,
  DedupReferenceRecord,
  extractSemanticTokens,
  generateEmbeddingsBatch,
  normalizeQuestionFingerprint,
  validateGateQuestion,
} from '@/lib/services/question-dedup';
import { verifyGateQuestionsTwoPass } from '@/lib/services/gate-verifier';

const GEMINI_MODELS = [
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-2.5-flash',
];
const LOCK_STALE_MS = 10 * 60 * 1000; // 10 min

interface ValidatedQuestionWithDedup extends CandidateGateQuestion {
  id: string;
  fingerprint: string;
  numericSkeleton: string;
  tokens: string[];
  embedding?: number[];
}

interface SubjectGenerationPlan {
  subject: GateSubjectDefinition;
  mcqCount: number;
  natCount: number;
  easyCount: number;
  mediumCount: number;
  hardCount: number;
}

/**
 * Computes exact balanced difficulty mix across 80 questions:
 * ~20 easy (25%), ~40 medium (50%), ~20 hard (25%).
 */
function buildSubjectPlans(): SubjectGenerationPlan[] {
  const plans: SubjectGenerationPlan[] = [];
  for (const subject of GATE_CS_SUBJECTS) {
    const total = subject.targetDailyCount;
    const natCount = subject.targetNatCount;
    const mcqCount = total - natCount;
    const easyCount = Math.max(1, Math.floor(total * 0.25));
    const hardCount = Math.max(1, Math.floor(total * 0.25));
    const mediumCount = total - easyCount - hardCount;
    plans.push({ subject, mcqCount, natCount, easyCount, mediumCount, hardCount });
  }
  return plans;
}

/**
 * Calls Gemini with automatic model failover (gemini-2.5-flash -> gemini-flash-lite-latest)
 * and exponential backoff retries on 429/503.
 */
async function callGeminiGate(prompt: string): Promise<{ text: string; model: string }> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  let lastError: Error | null = null;

  for (const model of GEMINI_MODELS) {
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
                temperature: 0.65,
                maxOutputTokens: 16384,
                responseMimeType: 'application/json',
              },
            }),
          }
        );

        if (res.status === 429 || res.status === 503) {
          const errText = await res.text();
          lastError = new Error(`${model} HTTP ${res.status}: ${errText.slice(0, 180)}`);
          const delayMs = attempt === 1 ? 1500 + Math.floor(Math.random() * 800) : 3500 + Math.floor(Math.random() * 1000);
          await new Promise((r) => setTimeout(r, delayMs));
          if (attempt === 1) continue;
          break; // Switch to fallback model
        }

        if (!res.ok) {
          const errText = await res.text();
          lastError = new Error(`${model} HTTP ${res.status}: ${errText.slice(0, 200)}`);
          break;
        }

        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) {
          throw new Error(`${model} returned empty content`);
        }
        return { text: text.trim(), model };
      } catch (err: any) {
        lastError = err instanceof Error ? err : new Error(String(err));
        if (attempt === 1) {
          await new Promise((r) => setTimeout(r, 1200));
        }
      }
    }
  }

  throw lastError || new Error('All Gemini models failed for GATE generation');
}

function buildSubjectPrompt(params: {
  subject: GateSubjectDefinition;
  mcqNeeded: number;
  natNeeded: number;
  difficultyCounts: { easy: number; medium: number; hard: number };
  avoidSnippets: string[];
  quizDate: string;
  isReplacement?: boolean;
}): string {
  const { subject, mcqNeeded, natNeeded, difficultyCounts, avoidSnippets, quizDate, isReplacement } = params;
  const totalNeeded = mcqNeeded + natNeeded;
  const topicsList = subject.syllabusTopics
    .map((t) => `- ${t.title}: ${t.subtopics.join(', ')}`)
    .join('\n');

  const avoidBlock =
    avoidSnippets.length > 0
      ? `\nSTRICT NO-REPEAT LIST — DO NOT repeat, paraphrase, or merely change numbers in ANY of these existing questions:\n${avoidSnippets
          .slice(0, 40)
          .map((t, i) => `${i + 1}. ${t.slice(0, 140)}`)
          .join('\n')}\n`
      : '';

  const treMusicNote =
    subject.code === 'ALGO' || subject.code === 'DL' || subject.code === 'PDS' || subject.code === 'COA'
      ? `\nOptional domain nuance: Where naturally aligned with the official GATE CS/IT syllabus (never diluting GATE rigor), 1 question may connect CS fundamentals (e.g., prefix-free encoding, quantization/sampling bit-rates, frequency array indexing, signal buffer arithmetic) relevant to CS-for-TRE-MUSIC aspirants.`
      : '';

  return `You are a senior Computer Science professor setting exam questions for **BPSC TRE Computer Science (Class 11–12) & STET CS Paper II**, modeled on the **GATE CS/IT** syllabus framework for date ${quizDate}.

Generate EXACTLY ${totalNeeded} ${isReplacement ? 'REPLACEMENT ' : ''}brand-new, crystal-clear, typo-free CS/IT questions strictly from the subject: "${subject.name}".

OFFICIAL SYLLABUS FOR THIS SUBJECT:
${topicsList}

EXACT BREAKDOWN REQUIRED:
- Total questions: ${totalNeeded}
- MCQ (4 options labeled A, B, C, D, single correct option): EXACTLY ${mcqNeeded}
- NAT (Numerical Answer Type, NO options, exact numeric answer): EXACTLY ${natNeeded}
- Difficulty mix: easy=${difficultyCounts.easy}, medium=${difficultyCounts.medium}, hard=${difficultyCounts.hard}

DIFFICULTY & QUALITY STANDARDS (TRE-CSE / GATE-CS ALIGNED):
- Primary benchmark: **BPSC TRE Computer Science (TRE-CSE)** level built on solid **GATE CS/IT** fundamentals — conceptual clarity, code tracing, SQL/normalization, scheduling/paging, IP addressing/subnetting, digital logic/K-maps, data structures, algorithms, discrete math, TOC, and compiler basics.
- Avoid overly obscure research-level tricks; keep every question fair, unambiguous, exam-relevant, and self-contained.
- ZERO typing mistakes, spelling errors, grammar errors, redundant wording, or ambiguous options.
- Double-check EVERY arithmetic step and trace TWICE before choosing "correctAnswer" (especially matrix chain, recurrence, cache, paging, subnetting, C recursion, and probability problems).
- Every MCQ MUST have 4 distinct, accurate, plausible options.
- Every NAT MUST have a clean numeric "correctAnswer" (integer or decimal up to 2–3 decimal places) and "options": []. Prefer clean, small-parameter, hand-verifiable numericals (avoid messy large combinatorics or multi-page arithmetic that causes calculation errors).
- Every question MUST include a clear, POINT-WISE "explanation" covering EVERY required detail:
  * "Step 1: [Key concept, theorem, or formula used]"
  * "Step 2: [Step-by-step substitution, derivation, or trace — verify every number]"
  * "Step 3: [Final calculation or conclusion proving why the answer is correct]"
  * "Step 4: [For MCQs, briefly explain why the other key options are incorrect]"
- Write clean readable Unicode math (e.g. ×, ≤, ≥, log2(n), n^2) instead of verbose raw LaTeX '$' wrappers wherever possible.
- Set "treMusicRelevant": true ONLY if the question touches CS concepts directly useful to signal/encoding/music-computing fundamentals; otherwise false.
${treMusicNote}
${avoidBlock}

Return ONLY a valid JSON array of EXACTLY ${totalNeeded} objects (no markdown fences, no commentary):
[
  {
    "topic": "Specific syllabus subtopic",
    "questionType": "MCQ",
    "difficulty": "medium",
    "text": "Complete unambiguous GATE-level question text...",
    "options": ["A. First option", "B. Second option", "C. Third option", "D. Fourth option"],
    "correctAnswer": "B",
    "explanation": "Step 1: Recall/derive the governing theorem or formula. Step 2: Apply values carefully. Step 3: Conclude why option B is correct and distractors fail.",
    "treMusicRelevant": false
  },
  {
    "topic": "Specific syllabus subtopic",
    "questionType": "NAT",
    "difficulty": "hard",
    "text": "Numerical problem asking for a single number (e.g., 'The value is ____.')",
    "options": [],
    "correctAnswer": "42",
    "explanation": "Step 1: Set up the calculation... Step 2: Compute intermediate terms... Step 3: Final exact value is 42.",
    "treMusicRelevant": false
  }
]`;
}

async function generateSubjectBatch(params: {
  plan: SubjectGenerationPlan;
  quizDate: string;
  referenceRecords: DedupReferenceRecord[];
  globalAvoidTexts: string[];
  onProgress?: (deltaValidated: number) => void;
}): Promise<{
  accepted: ValidatedQuestionWithDedup[];
  duplicatesRejected: number;
  invalidRejected: number;
  replacementsGenerated: number;
  embeddingDedupActive: boolean;
  providersUsed: Set<string>;
}> {
  const { plan, quizDate, referenceRecords, globalAvoidTexts } = params;
  const accepted: ValidatedQuestionWithDedup[] = [];
  let duplicatesRejected = 0;
  let invalidRejected = 0;
  let replacementsGenerated = 0;
  let embeddingDedupActive = false;
  const providersUsed = new Set<string>();

  const subjectHistoricalTexts = globalAvoidTexts.slice(0, 30);

  let attempts = 0;
  const MAX_ATTEMPTS = 5;

  while (accepted.length < plan.subject.targetDailyCount && attempts < MAX_ATTEMPTS) {
    attempts++;
    const currentMcq = accepted.filter((q) => q.questionType === 'MCQ').length;
    const currentNat = accepted.filter((q) => q.questionType === 'NAT').length;
    const mcqNeeded = Math.max(0, plan.mcqCount - currentMcq);
    const natNeeded = Math.max(0, plan.natCount - currentNat);
    if (mcqNeeded + natNeeded === 0) break;

    const currentEasy = accepted.filter((q) => q.difficulty === 'easy').length;
    const currentMedium = accepted.filter((q) => q.difficulty === 'medium').length;
    const currentHard = accepted.filter((q) => q.difficulty === 'hard').length;
    const remTotal = mcqNeeded + natNeeded;

    const easyRem = Math.min(remTotal, Math.max(0, plan.easyCount - currentEasy));
    const hardRem = Math.min(remTotal - easyRem, Math.max(0, plan.hardCount - currentHard));
    const mediumRem = Math.max(0, remTotal - easyRem - hardRem);

    const avoidList = [
      ...accepted.map((q) => q.text),
      ...subjectHistoricalTexts,
    ];

    const prompt = buildSubjectPrompt({
      subject: plan.subject,
      mcqNeeded,
      natNeeded,
      difficultyCounts: { easy: easyRem, medium: mediumRem, hard: hardRem },
      avoidSnippets: avoidList,
      quizDate,
      isReplacement: attempts > 1,
    });

    let rawJson = '';
    let model = '';
    try {
      const resp = await callGeminiGate(prompt);
      rawJson = resp.text;
      model = resp.model;
    } catch (e: any) {
      console.warn(`[GATE-Gen][${plan.subject.code}] attempt ${attempts} transient error:`, e?.message || e);
      await new Promise((r) => setTimeout(r, 3000 + attempts * 1500));
      continue;
    }
    providersUsed.add(`gemini:${model}`);

    let parsed: any[];
    try {
      const p = safeJsonParse<any>(rawJson);
      parsed = Array.isArray(p) ? p : [];
    } catch (e) {
      console.warn(`[GATE-Gen][${plan.subject.code}] JSON parse failed on attempt ${attempts}:`, e);
      continue;
    }

    // Step A: Structural validation respecting remaining MCQ/NAT quotas
    let remMcqQuota = mcqNeeded;
    let remNatQuota = natNeeded;
    const validCandidates: CandidateGateQuestion[] = [];

    for (const rawQ of parsed) {
      const rawType = String(rawQ?.questionType || '').trim().toUpperCase() === 'NAT' ? 'NAT' : 'MCQ';
      if (rawType === 'MCQ' && remMcqQuota <= 0) continue;
      if (rawType === 'NAT' && remNatQuota <= 0) continue;

      const v = validateGateQuestion(rawQ, plan.subject.code, plan.subject.name, rawType as GateQuestionType);
      if (!v.valid) {
        invalidRejected++;
        continue;
      }

      v.question.provider = 'gemini';
      v.question.model = model;
      validCandidates.push(v.question);
      if (rawType === 'MCQ') remMcqQuota--;
      else remNatQuota--;
    }

    if (validCandidates.length === 0) continue;

    // Step B: Batch-generate semantic embeddings for valid candidates
    const vectors = await generateEmbeddingsBatch(validCandidates.map((c) => `${c.subjectName}: ${c.text}`));
    if (vectors && vectors.length === validCandidates.length) {
      embeddingDedupActive = true;
    }

    // Step C: Multi-layer dedup against ALL historical GATE questions + current accepted batch
    const dedupPassed: { cand: CandidateGateQuestion; fp: string; skel: string; tokens: string[]; embedding?: number[] }[] = [];
    for (let i = 0; i < validCandidates.length; i++) {
      const cand = validCandidates[i];
      const fp = normalizeQuestionFingerprint(cand.text);
      const skel = buildNumericSkeleton(cand.text);
      const tokens = extractSemanticTokens(cand.text);
      const embedding = vectors?.[i];

      const dupCheck = checkQuestionDuplicate(
        { fingerprint: fp, numericSkeleton: skel, tokens, embedding },
        referenceRecords
      );

      if (dupCheck.isDuplicate) {
        duplicatesRejected++;
        subjectHistoricalTexts.unshift(cand.text);
        console.log(
          `[GATE-Gen][${plan.subject.code}] Rejected duplicate (${dupCheck.reason}, sim=${dupCheck.similarity.toFixed(2)})`
        );
        continue;
      }

      dedupPassed.push({ cand, fp, skel, tokens, embedding });
    }

    if (dedupPassed.length === 0) continue;

    // Step D: Mandatory 2-Pass Independent Verification (blind solve + proofread/explanation check)
    const verifyRes = await verifyGateQuestionsTwoPass(dedupPassed.map((d) => d.cand));
    invalidRejected += verifyRes.rejected.length;
    if (verifyRes.rejected.length > 0) {
      console.log(
        `[GATE-Gen][${plan.subject.code}] 2-Pass verifier rejected ${verifyRes.rejected.length} Q(s):`,
        verifyRes.rejected.map((r) => r.reason).join(' | ')
      );
    }

    const approvedSet = new Set(verifyRes.approved.map((a) => normalizeQuestionFingerprint(a.text)));
    for (const approvedQ of verifyRes.approved) {
      const fp = normalizeQuestionFingerprint(approvedQ.text);
      const orig =
        dedupPassed.find((d) => d.fp === fp) ||
        dedupPassed.find((d) => d.cand.correctAnswer === approvedQ.correctAnswer && d.cand.topic === approvedQ.topic);
      const skel = orig?.skel || buildNumericSkeleton(approvedQ.text);
      const tokens = orig?.tokens || extractSemanticTokens(approvedQ.text);
      const embedding = orig?.embedding;

      const recheckDup = checkQuestionDuplicate(
        { fingerprint: fp, numericSkeleton: skel, tokens, embedding },
        referenceRecords
      );
      if (recheckDup.isDuplicate || !approvedSet.has(fp)) {
        duplicatesRejected++;
        continue;
      }

      const id = uuidv4();
      const fullQ: ValidatedQuestionWithDedup = {
        ...approvedQ,
        id,
        fingerprint: fp,
        numericSkeleton: skel,
        tokens,
        embedding,
      };

      accepted.push(fullQ);
      referenceRecords.push({
        id,
        fingerprint: fp,
        numericSkeleton: skel,
        tokens,
        text: approvedQ.text,
        embedding,
      });

      if (attempts > 1) replacementsGenerated++;
      if (params.onProgress) params.onProgress(1);
    }
  }

  return {
    accepted,
    duplicatesRejected,
    invalidRejected,
    replacementsGenerated,
    embeddingDedupActive,
    providersUsed,
  };
}

export interface GateGenerationResult {
  success: boolean;
  quizId?: string;
  quizDate: string;
  status: 'PUBLISHED' | 'GENERATING' | 'FAILED';
  totalQuestions?: number;
  failureReason?: string;
  stats?: {
    bySubject: Record<string, number>;
    byDifficulty: Record<string, number>;
    byType: Record<string, number>;
    duplicatesRejected: number;
    invalidRejected: number;
    replacementsGenerated: number;
    embeddingDedupActive: boolean;
    provider: string;
  };
}

/**
 * Generates and atomically publishes a complete, 100%-unique 80-question GATE CS/IT DailyQuiz.
 *
 * Guarantees:
 * - Atomic lock on (examCode: 'GATE', quizDate) so concurrent triggers never race.
 * - Strict no-repeat across ALL historical GATE questions via exact fingerprint + numeric skeleton
 *   + lexical bigram/cosine + Gemini 256-dim dense semantic embedding cosine similarity.
 * - Never publishes an incomplete quiz (< 80 questions) and never reuses old questions to fill gaps.
 * - Uses MongoDB transaction (when supported) so DailyQuiz, Question, and DailyQuizQuestion commit together.
 */
export async function generateGateDailyQuiz(options?: {
  quizDate?: string;
  forceRetryIfFailed?: boolean;
}): Promise<GateGenerationResult> {
  await ensureExamsAndGateSubjectsSeeded();
  await connectToDatabase();

  const quizDate = options?.quizDate || getTodayDateIST();
  const lockOwner = uuidv4();
  const nowIso = new Date().toISOString();

  // 1. Check existing DailyQuiz record & acquire atomic lock
  const existing = await DailyQuiz.findOne({ examCode: 'GATE', quizDate }).lean() as any;

  if (existing?.status === 'PUBLISHED') {
    const qCount = await DailyQuizQuestion.countDocuments({ dailyQuizId: existing.id, examCode: 'GATE' });
    if (qCount === GATE_TOTAL_DAILY_QUESTIONS) {
      return {
        success: true,
        quizId: existing.id,
        quizDate,
        status: 'PUBLISHED',
        totalQuestions: qCount,
      };
    }
  }

  if (existing?.status === 'GENERATING' && existing.lockedAt) {
    const lockAge = Date.now() - new Date(existing.lockedAt).getTime();
    if (lockAge < LOCK_STALE_MS) {
      return {
        success: false,
        quizId: existing.id,
        quizDate,
        status: 'GENERATING',
        failureReason: 'Daily quiz generation is already in progress.',
      };
    }
  }

  const quizId = existing?.id || uuidv4();
  await DailyQuiz.findOneAndUpdate(
    { examCode: 'GATE', quizDate },
    {
      $set: {
        id: quizId,
        examCode: 'GATE',
        quizDate,
        title: `Daily Streak Quiz — GATE CS/IT (${quizDate})`,
        description:
          '80 official-standard GATE Computer Science & IT questions across all 11 subjects (MCQ + NAT) in one holistic 80-minute timed exam.',
        totalQuestions: GATE_TOTAL_DAILY_QUESTIONS,
        durationMinutes: GATE_DAILY_DURATION_MINUTES,
        status: 'GENERATING',
        failureReason: null,
        progressValidated: 0,
        progressTarget: GATE_TOTAL_DAILY_QUESTIONS,
        lockOwner,
        lockedAt: nowIso,
      },
      $setOnInsert: {
        createdAt: nowIso,
      },
    },
    { upsert: true, new: true }
  );

  try {
    // 2. Load ALL historical GATE questions for strict persistent no-repeat checking
    const historicalDocs = await Question.find(
      { examCode: 'GATE' },
      { id: 1, subjectCode: 1, fingerprint: 1, numericSkeleton: 1, tokens: 1, text: 1, embedding: 1 }
    ).lean() as any[];

    const referenceRecords: DedupReferenceRecord[] = historicalDocs.map((d) => ({
      id: d.id,
      fingerprint: d.fingerprint,
      numericSkeleton: d.numericSkeleton || buildNumericSkeleton(d.text),
      tokens: Array.isArray(d.tokens) && d.tokens.length > 0 ? d.tokens : extractSemanticTokens(d.text),
      text: d.text,
      embedding: Array.isArray(d.embedding) && d.embedding.length > 0 ? d.embedding : undefined,
    }));

    const avoidBySubject = new Map<string, string[]>();
    for (const d of historicalDocs) {
      const list = avoidBySubject.get(d.subjectCode) || [];
      if (list.length < 40) list.push(d.text);
      avoidBySubject.set(d.subjectCode, list);
    }

    // 3. Execute 11 subject generation plans with bounded concurrency (3 workers)
    const plans = buildSubjectPlans();
    const allAccepted: ValidatedQuestionWithDedup[] = [];
    let totalDuplicatesRejected = 0;
    let totalInvalidRejected = 0;
    let totalReplacements = 0;
    let anyEmbeddingDedup = false;
    const allProviders = new Set<string>();
    let progressCount = 0;
    let progressWritePromise = Promise.resolve();

    const updateProgress = (delta: number) => {
      progressCount += delta;
      const snapshot = progressCount;
      progressWritePromise = progressWritePromise.then(async () => {
        await DailyQuiz.updateOne(
          { id: quizId, lockOwner },
          { $set: { progressValidated: snapshot } }
        ).catch(() => {});
      });
    };

    const CONCURRENCY = 3;
    let cursor = 0;
    const workerErrors: string[] = [];

    const runWorker = async () => {
      while (cursor < plans.length) {
        const idx = cursor++;
        const plan = plans[idx];
        try {
          const result = await generateSubjectBatch({
            plan,
            quizDate,
            referenceRecords,
            globalAvoidTexts: avoidBySubject.get(plan.subject.code) || [],
            onProgress: updateProgress,
          });
          allAccepted.push(...result.accepted);
          totalDuplicatesRejected += result.duplicatesRejected;
          totalInvalidRejected += result.invalidRejected;
          totalReplacements += result.replacementsGenerated;
          if (result.embeddingDedupActive) anyEmbeddingDedup = true;
          result.providersUsed.forEach((p) => allProviders.add(p));

          if (result.accepted.length < plan.subject.targetDailyCount) {
            workerErrors.push(
              `${plan.subject.code}: generated ${result.accepted.length}/${plan.subject.targetDailyCount} unique valid questions`
            );
          }
        } catch (err: any) {
          workerErrors.push(`${plan.subject.code}: ${err?.message || String(err)}`);
        }
      }
    };

    await Promise.all(Array.from({ length: CONCURRENCY }, () => runWorker()));
    await progressWritePromise;

    // 4. STRICT completeness gate — NEVER publish fewer than 80 verified unique questions!
    if (allAccepted.length !== GATE_TOTAL_DAILY_QUESTIONS || workerErrors.length > 0) {
      const reason =
        workerErrors.length > 0
          ? `Incomplete generation (${allAccepted.length}/${GATE_TOTAL_DAILY_QUESTIONS}). Issues: ${workerErrors.join('; ')}`
          : `Expected exactly ${GATE_TOTAL_DAILY_QUESTIONS} questions, got ${allAccepted.length}. Refusing to publish partial quiz.`;

      await DailyQuiz.updateOne(
        { id: quizId },
        {
          $set: {
            status: 'FAILED',
            failureReason: reason,
            lockedAt: null,
            lockOwner: null,
          },
        }
      );

      return {
        success: false,
        quizId,
        quizDate,
        status: 'FAILED',
        failureReason: reason,
      };
    }

    // 5. Shuffle cleanly across subjects while keeping question numbering 1..80 deterministic once saved
    const shuffled = [...allAccepted];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    // Compute stats
    const bySubject: Record<string, number> = {};
    const byDifficulty: Record<string, number> = { easy: 0, medium: 0, hard: 0 };
    const byType: Record<string, number> = { MCQ: 0, NAT: 0 };

    for (const q of shuffled) {
      bySubject[q.subjectCode] = (bySubject[q.subjectCode] || 0) + 1;
      byDifficulty[q.difficulty] = (byDifficulty[q.difficulty] || 0) + 1;
      byType[q.questionType] = (byType[q.questionType] || 0) + 1;
    }

    const publishedAt = new Date().toISOString();

    const questionDocs = shuffled.map((q) => ({
      id: q.id,
      examCode: 'GATE',
      subjectCode: q.subjectCode,
      subjectName: q.subjectName,
      topic: q.topic,
      questionType: q.questionType,
      difficulty: q.difficulty,
      text: q.text,
      options: q.options,
      correctAnswer: q.correctAnswer,
      natRange: q.natRange,
      explanation: q.explanation,
      fingerprint: q.fingerprint,
      numericSkeleton: q.numericSkeleton,
      tokens: q.tokens,
      embedding: q.embedding || [],
      source: 'ai-daily',
      generatedDate: quizDate,
      isPublished: true,
      publishedInQuizId: quizId,
      metadata: {
        treMusicRelevant: Boolean(q.treMusicRelevant),
        provider: q.provider || 'gemini',
        model: q.model || 'gemini-2.5-flash',
        marks: q.marks || 1,
        pass1Verified: true,
        pass2Verified: true,
        verifiedAt: publishedAt,
      },
      createdAt: publishedAt,
    }));

    const linkDocs = shuffled.map((q, idx) => ({
      id: uuidv4(),
      dailyQuizId: quizId,
      examCode: 'GATE',
      questionId: q.id,
      order: idx + 1,
    }));

    const statsPayload = {
      bySubject,
      byDifficulty,
      byType,
      duplicatesRejected: totalDuplicatesRejected,
      invalidRejected: totalInvalidRejected,
      replacementsGenerated: totalReplacements,
      embeddingDedupActive: anyEmbeddingDedup,
      provider: Array.from(allProviders).join(', ') || 'gemini',
    };

    // 6. Commit atomically with MongoDB transaction (Atlas replica set supports transactions)
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await Question.insertMany(questionDocs, { session });
        await DailyQuizQuestion.insertMany(linkDocs, { session });
        await DailyQuiz.updateOne(
          { id: quizId },
          {
            $set: {
              status: 'PUBLISHED',
              failureReason: null,
              progressValidated: GATE_TOTAL_DAILY_QUESTIONS,
              generatedAt: publishedAt,
              publishedAt,
              generationStats: statsPayload,
              lockedAt: null,
              lockOwner: null,
            },
          },
          { session }
        );
      });
    } finally {
      await session.endSession();
    }

    return {
      success: true,
      quizId,
      quizDate,
      status: 'PUBLISHED',
      totalQuestions: GATE_TOTAL_DAILY_QUESTIONS,
      stats: statsPayload,
    };
  } catch (err: any) {
    const reason = err?.message || 'Unexpected error during GATE daily quiz generation';
    console.error('[GATE-Gen] Fatal error:', err);

    await DailyQuiz.updateOne(
      { id: quizId },
      {
        $set: {
          status: 'FAILED',
          failureReason: reason,
          lockedAt: null,
          lockOwner: null,
        },
      }
    ).catch(() => {});

    return {
      success: false,
      quizId,
      quizDate,
      status: 'FAILED',
      failureReason: reason,
    };
  }
}
