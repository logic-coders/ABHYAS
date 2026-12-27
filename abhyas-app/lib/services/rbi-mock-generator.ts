import { v4 as uuidv4 } from 'uuid';
import mongoose from 'mongoose';
import connectToDatabase from '@/lib/db/mongoose';
import { ensureExamsAndGateSubjectsSeeded } from '@/lib/db/exam-seed';
import { DailyQuiz } from '@/lib/models/DailyQuiz';
import { DailyQuizQuestion } from '@/lib/models/DailyQuizQuestion';
import { Question } from '@/lib/models/Question';
import {
  RBI_FULL_MOCK_COUNTS,
  RBI_PRACTICE_CONFIG,
  RBI_SUBJECT_BY_CODE,
  RbiDifficulty,
  RbiSubjectCode,
  RbiSubjectMeta,
} from '@/lib/types/rbi';
import { getTodayDateIST } from '@/lib/utils/date-utils';
import { safeJsonParse } from '@/lib/services/gemini';
import {
  buildNumericSkeleton,
  checkQuestionDuplicate,
  DedupReferenceRecord,
  extractSemanticTokens,
  generateEmbeddingsBatch,
  normalizeQuestionFingerprint,
} from '@/lib/services/question-dedup';
import {
  callGeminiRbi,
  CandidateRbiQuestion,
  hasRbiArtifacts,
  sanitizeFourOptions,
  verifyRbiTwoPass,
} from '@/lib/services/rbi-verifier';

export const RBI_FULL_PAPER_CODE = 'RBI_FULL_170';
const TOTAL_FULL = 170; // QA 50 + ENG 20 + REAS 50 + GA 50
const FULL_DURATION_MIN = RBI_PRACTICE_CONFIG.paper1.defaultDurationMinutes; // 135 mins
const LOCK_STALE_MS = 8 * 60 * 1000;

interface ValidatedRbiQ extends CandidateRbiQuestion {
  id: string;
  fingerprint: string;
  numericSkeleton: string;
  tokens: string[];
  embedding?: number[];
}

function validateRawRbi(
  raw: any,
  subj: RbiSubjectMeta,
  fallbackTopic: string
): { ok: true; q: CandidateRbiQuestion } | { ok: false; reason: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, reason: 'Invalid object' };
  const text = String(raw.text || '').trim();
  const options = sanitizeFourOptions(raw.options);
  const correctAnswer = String(raw.correctAnswer || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-D]/g, '')
    .slice(0, 1);
  const explanation = String(raw.explanation || '').trim();
  const dRaw = String(raw.difficulty || 'medium').toLowerCase();
  const difficulty: RbiDifficulty =
    dRaw === 'easy' || dRaw === 'hard' || dRaw === 'advanced'
      ? dRaw === 'advanced'
        ? 'hard'
        : (dRaw as RbiDifficulty)
      : 'medium';

  if (text.length < 18) return { ok: false, reason: 'Stem too short' };
  if (!options) return { ok: false, reason: 'Must have 4 unique options A–D' };
  if (!['A', 'B', 'C', 'D'].includes(correctAnswer)) return { ok: false, reason: 'Answer must be A–D' };
  if (explanation.length < 28) return { ok: false, reason: 'Explanation too short' };
  if (hasRbiArtifacts(`${text} ${options.join(' ')} ${explanation}`)) {
    return { ok: false, reason: 'Artifact detected' };
  }

  return {
    ok: true,
    q: {
      subjectCode: subj.code,
      subjectName: subj.name,
      topic: String(raw.topic || fallbackTopic).trim().slice(0, 90),
      subtopic: String(raw.subtopic || '').trim().slice(0, 90),
      difficulty,
      text,
      options,
      correctAnswer,
      explanation,
    },
  };
}

function buildRbiPrompt(params: {
  subj: RbiSubjectMeta;
  needed: number;
  topicFocus: string;
  difficultyFilter?: RbiDifficulty;
  quizDate: string;
  avoidSnippets: string[];
  isReplacement: boolean;
}): string {
  const { subj, needed, topicFocus, difficultyFilter, quizDate, avoidSnippets, isReplacement } = params;
  const diffInstruction = difficultyFilter
    ? `ALL ${needed} questions MUST be difficulty "${difficultyFilter}".`
    : `Balanced mix: roughly 30% easy, 50% medium, 20% hard.`;

  const gaGuard =
    subj.code === 'GA'
      ? `\nVERIFIED FACTS ANCHOR (do NOT invent unverified news or future events!):
- RBI MPC (Dec 2–4, 2026, rbi.org.in): Policy Repo Rate 6.00%, SDF 5.75%, MSF/Bank Rate 6.25%, CRR 3.00%, SLR 18.00%, Stance: Calibrated Tightening.
- RBI Grade A Notice RBISB/DA/03/2026-27 (Dec 4, 2026): 40 vacancies, Phase I Jan 18, 2027.
- Prefer verified Banking & Financial Awareness, RBI structure/acts, payment systems (UPI/NEFT/RTGS/IMPS), Basel III, Indian Economy concepts, fiscal/BoP mechanics, Static GA (orgs/HQs/articles/days), and the verified Dec 2026 facts above. NEVER fabricate fake summits, fake awards, or unverified appointments!\n`
      : '';

  const avoidBlock =
    avoidSnippets.length > 0
      ? `\nSTRICT NO-REPEAT LIST — DO NOT repeat or swap numbers in ANY of these existing RBI questions:\n${avoidSnippets
          .slice(0, 28)
          .map((t, i) => `${i + 1}. ${t.slice(0, 100)}`)
          .join('\n')}\n`
      : '';

  return `You are a senior RBI Grade A (General Stream) paper setter creating **Paper I Objective MCQs** for ${quizDate}.

SUBJECT: ${subj.name}
PRIMARY TOPIC FOCUS: ${topicFocus}
FULL TOPIC SCOPE: ${subj.topics.join(' | ')}
${gaGuard}
RULES:
- Generate EXACTLY ${needed} ${isReplacement ? 'REPLACEMENT ' : ''}brand-new, unambiguous, exam-level **4-option MCQs (A, B, C, D)**.
- ${diffInstruction}
- For QA: verify arithmetic TWICE! Keep numbers crisp and cleanly solvable.
- For REAS: ensure seating/puzzle/syllogism/inequality/blood-relation clues have a UNIQUE deterministic answer.
- For ENG: contextual grammar/error/cloze/vocab/para-jumble questions.
- Every MCQ MUST have 4 distinct plausible options labeled "A. ...", "B. ...", "C. ...", "D. ...".
- Concise point-wise explanations:
  "Step 1: [Concept/rule]. Step 2: [Worked solution/trace]. Step 3: [Why option X is right]. Step 4: [Why other options fail]."
- Zero typos, zero raw \\uXXXX escapes, zero draft thoughts.
- Valid JSON string escaping (escape newlines as \\n and inner quotes as \\").
${avoidBlock}

Return ONLY a valid JSON array of EXACTLY ${needed} objects:
[
  {
    "topic": "${topicFocus.slice(0, 50)}",
    "subtopic": "Specific concept",
    "difficulty": "${difficultyFilter || 'medium'}",
    "text": "Complete self-contained question...",
    "options": ["A. First", "B. Second", "C. Third", "D. Fourth"],
    "correctAnswer": "B",
    "explanation": "Step 1: ... Step 2: ... Step 3: ... Step 4: ..."
  }
]`;
}

async function generateBatchIntoPool(params: {
  subj: RbiSubjectMeta;
  targetCount: number;
  topicFocus: string;
  difficultyFilter?: RbiDifficulty;
  quizDate: string;
  referenceRecords: DedupReferenceRecord[];
  histAvoid: string[];
  onAcceptedChunk?: (items: ValidatedRbiQ[]) => Promise<void>;
  onProgress?: (delta: number) => void;
}): Promise<{
  accepted: ValidatedRbiQ[];
  dupRejected: number;
  invalidRejected: number;
  replacements: number;
  fixesApplied: number;
  embeddingActive: boolean;
  providers: string[];
}> {
  const { subj, targetCount, topicFocus, difficultyFilter, quizDate, referenceRecords, histAvoid, onAcceptedChunk, onProgress } = params;
  const accepted: ValidatedRbiQ[] = [];
  let dupRejected = 0;
  let invalidRejected = 0;
  let replacements = 0;
  let fixesApplied = 0;
  let embeddingActive = false;
  const providers = new Set<string>();
  const localAvoid = [...histAvoid];

  let attempts = 0;
  const MAX_ATTEMPTS = 7;

  while (accepted.length < targetCount && attempts < MAX_ATTEMPTS) {
    attempts++;
    const needed = targetCount - accepted.length;
    const prompt = buildRbiPrompt({
      subj,
      needed: Math.min(needed + 2, 12),
      topicFocus,
      difficultyFilter,
      quizDate,
      avoidSnippets: [...accepted.map((a) => a.text), ...localAvoid.slice(0, 22)],
      isReplacement: attempts > 1,
    });

    let rawText = '';
    let model = '';
    try {
      const resp = await callGeminiRbi(prompt, attempts > 1 ? 0.65 : 0.45, 16384, 50000);
      rawText = resp.text;
      model = resp.model;
    } catch (e: any) {
      console.warn(`[RBI][${subj.code}] attempt ${attempts} error:`, e?.message || e);
      await new Promise((r) => setTimeout(r, 1000 + attempts * 500));
      continue;
    }
    providers.add(`gemini:${model}`);

    let parsed: any[] = [];
    try {
      const p = safeJsonParse<any>(rawText);
      parsed = Array.isArray(p) ? p : [];
    } catch (err: any) {
      console.warn(`[RBI][${subj.code}] parse error:`, err?.message);
      invalidRejected += needed;
      continue;
    }

    const valids: CandidateRbiQuestion[] = [];
    for (const r of parsed) {
      const v = validateRawRbi(r, subj, topicFocus);
      if (!v.ok) { invalidRejected++; continue; }
      valids.push({ ...v.q, provider: 'gemini', model });
    }
    if (valids.length === 0) continue;

    const vectors = await generateEmbeddingsBatch(valids.map((q) => `${q.subjectName}: ${q.text}`));
    if (vectors && vectors.length === valids.length) embeddingActive = true;

    const dedupPassed: { cand: CandidateRbiQuestion; fp: string; skel: string; tokens: string[]; embedding?: number[] }[] = [];
    for (let i = 0; i < valids.length; i++) {
      const cand = valids[i];
      const fp = normalizeQuestionFingerprint(cand.text);
      const skel = buildNumericSkeleton(cand.text);
      const tokens = extractSemanticTokens(cand.text);
      const embedding = vectors?.[i];

      const dup = checkQuestionDuplicate({ fingerprint: fp, numericSkeleton: skel, tokens, embedding }, referenceRecords);
      if (dup.isDuplicate) {
        dupRejected++;
        localAvoid.unshift(cand.text);
        continue;
      }
      dedupPassed.push({ cand, fp, skel, tokens, embedding });
    }
    if (dedupPassed.length === 0) continue;

    const verified = await verifyRbiTwoPass(dedupPassed.map((d) => d.cand));
    invalidRejected += verified.rejected.length;
    fixesApplied += verified.fixesApplied;

    const newlyAccepted: ValidatedRbiQ[] = [];
    for (const q of verified.approved) {
      if (accepted.length + newlyAccepted.length >= targetCount) break;
      const fp = normalizeQuestionFingerprint(q.text);
      const orig = dedupPassed.find((d) => d.fp === fp) || dedupPassed[0];
      const skel = orig?.skel || buildNumericSkeleton(q.text);
      const tokens = orig?.tokens || extractSemanticTokens(q.text);
      const emb = orig?.embedding;

      const recheck = checkQuestionDuplicate({ fingerprint: fp, numericSkeleton: skel, tokens, embedding: emb }, referenceRecords);
      if (recheck.isDuplicate) { dupRejected++; continue; }

      const id = uuidv4();
      const doc: ValidatedRbiQ = { ...q, id, fingerprint: fp, numericSkeleton: skel, tokens, embedding: emb };
      newlyAccepted.push(doc);
      referenceRecords.push({ id, fingerprint: fp, numericSkeleton: skel, tokens, text: q.text, embedding: emb });
      if (attempts > 1) replacements++;
    }

    if (newlyAccepted.length > 0) {
      if (onAcceptedChunk) await onAcceptedChunk(newlyAccepted);
      accepted.push(...newlyAccepted);
      onProgress?.(newlyAccepted.length);
    }
  }

  return {
    accepted,
    dupRejected,
    invalidRejected,
    replacements,
    fixesApplied,
    embeddingActive,
    providers: Array.from(providers),
  };
}

export interface RbiGenerationResult {
  success: boolean;
  quizId: string;
  quizDate: string;
  status: 'PUBLISHED' | 'GENERATING' | 'PARTIAL' | 'FAILED';
  totalQuestions?: number;
  stagedBySubject?: Record<string, number>;
  failureReason?: string;
}

/**
 * Checkpointed, resumable, transaction-safe RBI 170-Q Full Mock generator!
 * - Saves each verified batch IMMEDIATELY to MongoDB (`isPublished: false, publishedInQuizId: quizId`) so zero work is ever lost.
 * - Supports staged execution via `sections` (e.g. `['QA', 'ENG']` = 70 Qs, `['REAS', 'GA']` = 100 Qs) so each Vercel Schedule finishes well under 300s!
 * - Automatically publishes ALL 170 questions atomically (`QA:50, ENG:20, REAS:50, GA:50`) the moment all 4 quotas are met!
 */
export async function generateRbiFullMock170(options?: {
  quizDate?: string;
  sections?: RbiSubjectCode[];
}): Promise<RbiGenerationResult> {
  await ensureExamsAndGateSubjectsSeeded();
  await connectToDatabase();

  const quizDate = options?.quizDate || getTodayDateIST();
  const targetSections: RbiSubjectCode[] =
    options?.sections && options.sections.length > 0 ? options.sections : ['QA', 'ENG', 'REAS', 'GA'];
  const nowIso = new Date().toISOString();

  const existing = (await DailyQuiz.findOne({
    examCode: 'RBI',
    paperCode: RBI_FULL_PAPER_CODE,
    quizDate,
  }).lean()) as any;

  if (existing?.status === 'PUBLISHED') {
    const cnt = await DailyQuizQuestion.countDocuments({ dailyQuizId: existing.id, examCode: 'RBI' });
    if (cnt === TOTAL_FULL) {
      return { success: true, quizId: existing.id, quizDate, status: 'PUBLISHED', totalQuestions: TOTAL_FULL };
    }
  }

  const quizId = existing?.id || uuidv4();
  await DailyQuiz.findOneAndUpdate(
    { examCode: 'RBI', paperCode: RBI_FULL_PAPER_CODE, quizDate },
    {
      $set: {
        id: quizId,
        examCode: 'RBI',
        paperCode: RBI_FULL_PAPER_CODE,
        quizDate,
        title: `RBI Grade A – General | Full Mock 170 Qs (${quizDate})`,
        description: 'Exact 170-question distribution: Quant 50 • English 20 • Reasoning 50 • GA 50 (practice-configured timer & negative marking).',
        totalQuestions: TOTAL_FULL,
        durationMinutes: FULL_DURATION_MIN,
        dayType: 'FULL_170',
        status: 'GENERATING',
        failureReason: null,
        progressTarget: TOTAL_FULL,
        lockedAt: nowIso,
      },
      $setOnInsert: { createdAt: nowIso, progressValidated: 0 },
    },
    { upsert: true, returnDocument: 'after' }
  );

  // Count already staged questions for THIS quizId so retries resume cleanly with ZERO rework!
  const stagedCountsAgg = await Question.aggregate([
    { $match: { examCode: 'RBI', publishedInQuizId: quizId } },
    { $group: { _id: '$subjectCode', count: { $sum: 1 } } },
  ]);
  const stagedBySubj: Record<string, number> = { QA: 0, ENG: 0, REAS: 0, GA: 0 };
  for (const r of stagedCountsAgg) {
    if (r._id in stagedBySubj) stagedBySubj[r._id] = r.count;
  }

  // Build dedup reference pool across ALL RBI questions (including staged ones)
  const histDocs = (await Question.find(
    { examCode: 'RBI' },
    { id: 1, subjectCode: 1, fingerprint: 1, numericSkeleton: 1, tokens: 1, text: 1, embedding: 1 }
  ).lean()) as any[];

  const referenceRecords: DedupReferenceRecord[] = histDocs.map((d) => ({
    id: d.id,
    fingerprint: d.fingerprint,
    numericSkeleton: d.numericSkeleton || buildNumericSkeleton(d.text),
    tokens: Array.isArray(d.tokens) && d.tokens.length > 0 ? d.tokens : extractSemanticTokens(d.text),
    text: d.text,
    embedding: Array.isArray(d.embedding) && d.embedding.length > 0 ? d.embedding : undefined,
  }));

  const avoidBySubj = new Map<string, string[]>();
  for (const d of histDocs) {
    const l = avoidBySubj.get(d.subjectCode) || [];
    if (l.length < 40) l.push(d.text);
    avoidBySubj.set(d.subjectCode, l);
  }

  // Build missing batches ONLY for targetSections (exact remaining gap!)
  const batches: { subj: RbiSubjectMeta; count: number; topic: string; label: string }[] = [];
  for (const item of RBI_FULL_MOCK_COUNTS) {
    if (!targetSections.includes(item.code)) continue;
    const missing = Math.max(0, item.count - (stagedBySubj[item.code] || 0));
    if (missing === 0) continue;
    const subj = RBI_SUBJECT_BY_CODE[item.code];
    const numChunks = Math.ceil(missing / 10);
    let rem = missing;
    for (let i = 0; i < numChunks; i++) {
      const take = Math.min(10, rem);
      rem -= take;
      const start = Math.floor((i * subj.topics.length) / numChunks);
      const end = Math.max(start + 1, Math.floor(((i + 1) * subj.topics.length) / numChunks));
      batches.push({
        subj,
        count: take,
        topic: subj.topics.slice(start, end).join(', '),
        label: `${item.code}-${i + 1}`,
      });
    }
  }

  let runningTotal = Object.values(stagedBySubj).reduce((a, b) => a + b, 0);
  const bump = async (delta: number) => {
    runningTotal += delta;
    await DailyQuiz.updateOne({ id: quizId }, { $set: { progressValidated: runningTotal } }).catch(() => {});
  };

  const persistStagedChunk = async (items: ValidatedRbiQ[]) => {
    const ts = new Date().toISOString();
    const docs = items.map((q) => ({
      id: q.id,
      examCode: 'RBI',
      paperCode: RBI_FULL_PAPER_CODE,
      subjectCode: q.subjectCode,
      subjectName: q.subjectName,
      topic: q.topic,
      questionType: 'MCQ',
      difficulty: q.difficulty,
      text: q.text,
      options: q.options,
      correctAnswer: q.correctAnswer,
      explanation: q.explanation,
      fingerprint: q.fingerprint,
      numericSkeleton: q.numericSkeleton,
      tokens: q.tokens,
      embedding: q.embedding || [],
      source: 'ai-daily',
      generatedDate: quizDate,
      isPublished: false, // Staged until EXACT 170/170 reached!
      publishedInQuizId: quizId,
      metadata: {
        provider: q.provider || 'gemini',
        model: q.model || 'gemini-2.5-flash',
        marks: 1,
        pass1Verified: true,
        pass2Verified: true,
        verifiedAt: ts,
        verificationNotes: q.verificationNotes || '2-pass verified',
      },
      createdAt: ts,
    }));
    try {
      await Question.insertMany(docs, { ordered: false });
    } catch {
      // Ignore rare concurrent duplicate fingerprint collision safely
    }
  };

  let totalDup = 0;
  let totalInv = 0;
  let totalRep = 0;
  let totalFixes = 0;
  let anyEmb = false;
  const providers = new Set<string>();
  const errors: string[] = [];

  if (batches.length > 0) {
    const CONCURRENCY = 8;
    let cursor = 0;

    const worker = async () => {
      while (cursor < batches.length) {
        const b = batches[cursor++];
        const t0 = Date.now();
        try {
          const res = await generateBatchIntoPool({
            subj: b.subj,
            targetCount: b.count,
            topicFocus: b.topic,
            quizDate,
            referenceRecords,
            histAvoid: avoidBySubj.get(b.subj.code) || [],
            onAcceptedChunk: persistStagedChunk,
            onProgress: (d) => { bump(d); },
          });
          console.log(`[RBI-170][${b.label}] ${res.accepted.length}/${b.count} staged in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
          if (res.accepted.length < b.count) errors.push(`${b.label}: ${res.accepted.length}/${b.count}`);
          totalDup += res.dupRejected;
          totalInv += res.invalidRejected;
          totalRep += res.replacements;
          totalFixes += res.fixesApplied;
          if (res.embeddingActive) anyEmb = true;
          res.providers.forEach((p) => providers.add(p));
        } catch (err: any) {
          errors.push(`${b.label}: ${err?.message || String(err)}`);
        }
      }
    };

    await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  }

  // Re-count exact staged docs in MongoDB across ALL 4 sections
  const finalAgg = await Question.aggregate([
    { $match: { examCode: 'RBI', publishedInQuizId: quizId } },
    { $group: { _id: '$subjectCode', count: { $sum: 1 } } },
  ]);
  const finalBySubj: Record<string, number> = { QA: 0, ENG: 0, REAS: 0, GA: 0 };
  for (const r of finalAgg) {
    if (r._id in finalBySubj) finalBySubj[r._id] = r.count;
  }
  const finalTotal = Object.values(finalBySubj).reduce((a, b) => a + b, 0);

  const exactMet =
    finalBySubj.QA >= 50 &&
    finalBySubj.ENG >= 20 &&
    finalBySubj.REAS >= 50 &&
    finalBySubj.GA >= 50;

  if (!exactMet) {
    await DailyQuiz.updateOne(
      { id: quizId },
      {
        $set: {
          status: errors.length > 0 ? 'FAILED' : 'GENERATING',
          progressValidated: Math.min(TOTAL_FULL, finalTotal),
          failureReason: errors.length > 0 ? `Staged ${finalTotal}/170. ${errors.join('; ')}` : null,
          lockedAt: null,
        },
      }
    );
    return {
      success: errors.length === 0,
      quizId,
      quizDate,
      status: errors.length > 0 ? 'FAILED' : 'PARTIAL',
      totalQuestions: finalTotal,
      stagedBySubject: finalBySubj,
      failureReason: errors.length > 0 ? errors.join('; ') : undefined,
    };
  }

  // Exact quota met! Select EXACTLY 50 QA + 20 ENG + 50 REAS + 50 GA = 170 and publish atomically!
  const allStaged = (await Question.find({ examCode: 'RBI', publishedInQuizId: quizId })
    .sort({ createdAt: 1 })
    .lean()) as any[];

  const pickExact = (code: RbiSubjectCode, n: number) =>
    allStaged.filter((q) => q.subjectCode === code).slice(0, n);

  const final170 = [
    ...pickExact('QA', 50),
    ...pickExact('ENG', 20),
    ...pickExact('REAS', 50),
    ...pickExact('GA', 50),
  ];

  const byDifficulty: Record<string, number> = { easy: 0, medium: 0, hard: 0 };
  for (const q of final170) byDifficulty[q.difficulty] = (byDifficulty[q.difficulty] || 0) + 1;

  const linkDocs = final170.map((q, idx) => ({
    id: uuidv4(),
    dailyQuizId: quizId,
    examCode: 'RBI',
    questionId: q.id,
    order: idx + 1,
  }));

  const publishedAt = new Date().toISOString();
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await DailyQuizQuestion.deleteMany({ dailyQuizId: quizId, examCode: 'RBI' }, { session });
      await Question.updateMany(
        { id: { $in: final170.map((q) => q.id) }, examCode: 'RBI' },
        { $set: { isPublished: true } },
        { session }
      );
      await DailyQuizQuestion.insertMany(linkDocs, { session });
      await DailyQuiz.updateOne(
        { id: quizId },
        {
          $set: {
            status: 'PUBLISHED',
            failureReason: null,
            progressValidated: TOTAL_FULL,
            generatedAt: publishedAt,
            publishedAt,
            generationStats: {
              bySubject: { QA: 50, ENG: 20, REAS: 50, GA: 50 },
              byDifficulty,
              byType: { MCQ: TOTAL_FULL },
              duplicatesRejected: totalDup,
              invalidRejected: totalInv,
              replacementsGenerated: totalRep,
              embeddingDedupActive: anyEmb,
              twoPassVerifiedCount: TOTAL_FULL,
              pass2FixesApplied: totalFixes,
              provider: Array.from(providers).join(', ') || 'gemini',
            },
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

  return { success: true, quizId, quizDate, status: 'PUBLISHED', totalQuestions: TOTAL_FULL, stagedBySubject: { QA: 50, ENG: 20, REAS: 50, GA: 50 } };
}

/**
 * Generates and stores a targeted Custom/Subject/Topic/Difficulty MCQ set into the RBI Question Bank.
 */
export async function generateRbiCustomQuestions(params: {
  subjectCode: RbiSubjectCode;
  topic?: string;
  difficulty?: RbiDifficulty;
  count: number;
}): Promise<{ questionIds: string[]; generatedCount: number }> {
  await ensureExamsAndGateSubjectsSeeded();
  await connectToDatabase();

  const subj = RBI_SUBJECT_BY_CODE[params.subjectCode];
  const quizDate = getTodayDateIST();
  const safeCount = Math.max(5, Math.min(25, Math.floor(params.count)));

  const histDocs = (await Question.find(
    { examCode: 'RBI' },
    { id: 1, subjectCode: 1, fingerprint: 1, numericSkeleton: 1, tokens: 1, text: 1, embedding: 1 }
  ).lean()) as any[];

  const referenceRecords: DedupReferenceRecord[] = histDocs.map((d) => ({
    id: d.id,
    fingerprint: d.fingerprint,
    numericSkeleton: d.numericSkeleton || buildNumericSkeleton(d.text),
    tokens: Array.isArray(d.tokens) && d.tokens.length > 0 ? d.tokens : extractSemanticTokens(d.text),
    text: d.text,
    embedding: Array.isArray(d.embedding) && d.embedding.length > 0 ? d.embedding : undefined,
  }));

  const res = await generateBatchIntoPool({
    subj,
    targetCount: safeCount,
    topicFocus: params.topic || subj.topics.slice(0, 6).join(', '),
    difficultyFilter: params.difficulty,
    quizDate,
    referenceRecords,
    histAvoid: histDocs.filter((d) => d.subjectCode === subj.code).map((d) => d.text).slice(0, 30),
  });

  if (res.accepted.length === 0) {
    throw new Error('Could not generate verified unique RBI questions right now. Please try again.');
  }

  const publishedAt = new Date().toISOString();
  const docs = res.accepted.map((q) => ({
    id: q.id,
    examCode: 'RBI',
    paperCode: 'RBI_CUSTOM',
    subjectCode: q.subjectCode,
    subjectName: q.subjectName,
    topic: q.topic,
    questionType: 'MCQ',
    difficulty: q.difficulty,
    text: q.text,
    options: q.options,
    correctAnswer: q.correctAnswer,
    explanation: q.explanation,
    fingerprint: q.fingerprint,
    numericSkeleton: q.numericSkeleton,
    tokens: q.tokens,
    embedding: q.embedding || [],
    source: 'ai-daily',
    generatedDate: quizDate,
    isPublished: true,
    publishedInQuizId: null,
    metadata: {
      provider: q.provider || 'gemini',
      model: q.model || 'gemini-2.5-flash',
      marks: 1,
      pass1Verified: true,
      pass2Verified: true,
      verifiedAt: publishedAt,
      verificationNotes: q.verificationNotes || '2-pass verified',
    },
    createdAt: publishedAt,
  }));

  await Question.insertMany(docs, { ordered: false }).catch(() => {});
  return { questionIds: docs.map((d) => d.id), generatedCount: docs.length };
}
