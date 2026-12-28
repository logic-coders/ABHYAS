import { v4 as uuidv4 } from 'uuid';
import mongoose from 'mongoose';
import connectToDatabase from '@/lib/db/mongoose';
import { ensureExamsAndGateSubjectsSeeded } from '@/lib/db/exam-seed';
import { DailyQuiz } from '@/lib/models/DailyQuiz';
import { DailyQuizQuestion } from '@/lib/models/DailyQuizQuestion';
import { Question } from '@/lib/models/Question';
import {
  SEBI_P1_SUBJECTS,
  SEBI_PAPER_META,
  SebiSubjectDefinition,
  getSebiP1DailyCounts,
} from '@/lib/types';
import { getTodayDateIST } from '@/lib/utils/date-utils';
import { safeJsonParse } from '@/lib/services/gemini';
import { sanitizeNonCodeMath } from '@/lib/utils/math-format';
import {
  buildNumericSkeleton,
  checkQuestionDuplicate,
  DedupReferenceRecord,
  extractSemanticTokens,
  generateEmbeddingsBatch,
  normalizeQuestionFingerprint,
} from '@/lib/services/question-dedup';
import { getSebiCurriculumDay } from '@/lib/services/sebi-curriculum';
import {
  callGeminiSebi,
  CandidateSebiP1Question,
  hasNonItLeak,
  hasSebiArtifacts,
  sanitizeFiveOptions,
  verifySebiP1TwoPass,
} from '@/lib/services/sebi-verifier';

const PAPER_CODE = 'SEBI_P1_P2' as const;
const TOTAL_Q = SEBI_PAPER_META.SEBI_P1_P2.totalQuestions; // 50
const DURATION_MIN = SEBI_PAPER_META.SEBI_P1_P2.durationMinutes; // 40
const LOCK_STALE_MS = 10 * 60 * 1000;

interface ValidatedSebiP1 extends CandidateSebiP1Question {
  id: string;
  fingerprint: string;
  numericSkeleton: string;
  tokens: string[];
  embedding?: number[];
}

function validateRawP1(
  raw: any,
  subj: SebiSubjectDefinition
): { ok: true; q: CandidateSebiP1Question } | { ok: false; reason: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, reason: 'Invalid JSON object' };
  const text = sanitizeNonCodeMath(String(raw.text || '').trim());
  const rawOpts = sanitizeFiveOptions(raw.options);
  const options = rawOpts ? rawOpts.map((o) => sanitizeNonCodeMath(o)) : null;
  const correctAnswer = String(raw.correctAnswer || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-E]/g, '')
    .slice(0, 1);
  const explanation = sanitizeNonCodeMath(String(raw.explanation || '').trim());
  const diffRaw = String(raw.difficulty || 'medium').toLowerCase();
  const difficulty: 'easy' | 'medium' | 'hard' =
    diffRaw === 'easy' || diffRaw === 'hard' ? diffRaw : 'medium';

  if (text.length < 18) return { ok: false, reason: 'Stem too short' };
  if (!options) return { ok: false, reason: 'Must have exactly 5 unique options A–E' };
  if (!['A', 'B', 'C', 'D', 'E'].includes(correctAnswer)) return { ok: false, reason: 'Answer must be A–E' };
  if (explanation.length < 30) return { ok: false, reason: 'Explanation too short' };
  if (hasSebiArtifacts(`${text} ${options.join(' ')} ${explanation}`)) {
    return { ok: false, reason: 'Contains unicode escape or draft phrases' };
  }
  if (hasNonItLeak(text)) return { ok: false, reason: 'Non-IT content detected' };

  return {
    ok: true,
    q: {
      subjectCode: subj.code,
      subjectName: subj.name,
      topic: String(raw.topic || subj.shortName).trim().slice(0, 90),
      difficulty,
      text,
      options,
      correctAnswer,
      explanation,
    },
  };
}

function buildP1Prompt(params: {
  subj: SebiSubjectDefinition;
  needed: number;
  diffCounts: { easy: number; medium: number; hard: number };
  focusTopic: string;
  stageName: string;
  stageNumber: number;
  dayNumber: number;
  weekNumber: number;
  quizDate: string;
  avoidSnippets: string[];
  isReplacement: boolean;
}): string {
  const { subj, needed, diffCounts, focusTopic, stageName, stageNumber, dayNumber, weekNumber, quizDate, avoidSnippets, isReplacement } = params;
  const avoidBlock =
    avoidSnippets.length > 0
      ? `\nSTRICT NO-REPEAT LIST — DO NOT repeat, paraphrase, or merely swap numbers in ANY of these existing SEBI IT questions:\n${avoidSnippets
          .slice(0, 35)
          .map((t, i) => `${i + 1}. ${t.slice(0, 120)}`)
          .join('\n')}\n`
      : '';

  return `You are a senior SEBI Grade A (IT Officer) paper setter crafting **Phase I – Paper 2 (Information Technology ONLY)** questions for ${quizDate}.

CURRICULUM CONTEXT (March 2027 Preparation Roadmap — NOT random!):
- Week ${weekNumber}, Day ${dayNumber} — Stage ${stageNumber}: "${stageName}"
- Primary focus unit for ${subj.name}: ${focusTopic}
- Full official syllabus coverage for this subject: ${subj.topics.join(' | ')}

CRITICAL SCOPE RULES:
- ONLY **Information Technology (Paper 2)** technical questions!
- STRICTLY **NO** General Awareness, English Language grammar, Quantitative Aptitude, Reasoning, or Descriptive English!
- Generate EXACTLY ${needed} ${isReplacement ? 'REPLACEMENT ' : ''}brand-new, official SEBI Grade A Phase I Paper 2 standard (or slightly higher +10–15% analytical rigor!) **5-OPTION MCQs (A, B, C, D, E)**.
- Target difficulty mix: easy=${diffCounts.easy}, medium=${diffCounts.medium}, hard=${diffCounts.hard}.
- Include realistic code-output snippets (Java/C/C++ for PROG; Python/R for PYR), SQL query evaluations (for SQL), subnetting/packet problems (for NET), and analytical scenarios — clean, self-contained, unambiguous, single indisputable answer.
- Every MCQ MUST have **EXACTLY 5 distinct, plausible options** labeled "A. ...", "B. ...", "C. ...", "D. ...", "E. ..." (avoid lazy filler like "None of these" on every question; use genuinely plausible technical distractors!).
- Write clear **point-wise explanations**:
  "Step 1: [Rule/concept/schema]. Step 2: [Trace/query evaluation/calculation]. Step 3: [Why option X is right]. Step 4: [Why key distractors fail]."
- **NO RAW LaTeX** ($...$, $$...$$, \\Theta, \\log, \\times, \\frac, \\mathcal)! Write ALL math & Big-O complexity in clean readable Unicode: O(N log N), O(N²), Θ(1), Θ(log N), Ω(n), T(n) = T(n-1) + c, 2ⁿ, ×, ≤, ≥.
- ZERO typos, zero raw \\uXXXX escapes, zero draft monologue ("wait", "let me check", "hmm").
${avoidBlock}

Return ONLY a valid JSON array of EXACTLY ${needed} objects (no markdown fences):
[
  {
    "topic": "Specific syllabus unit",
    "difficulty": "medium",
    "text": "Complete unambiguous IT technical question (include formatted code/SQL inline if applicable)...",
    "options": ["A. First", "B. Second", "C. Third", "D. Fourth", "E. Fifth"],
    "correctAnswer": "C",
    "explanation": "Step 1: ... Step 2: ... Step 3: ... Step 4: ..."
  }
]`;
}

export interface SebiGenerationResult {
  success: boolean;
  paperCode: 'SEBI_P1_P2' | 'SEBI_P2_P2';
  quizId: string;
  quizDate: string;
  status: 'PUBLISHED' | 'GENERATING' | 'FAILED';
  totalQuestions?: number;
  failureReason?: string;
}

/**
 * Generates and atomically publishes a complete, 100%-unique 50-MCQ (A–E, +2/-0.5, 40m)
 * SEBI Grade A Phase I – Paper 2 (IT ONLY) DailyQuiz aligned with the March 2027 curriculum roadmap.
 */
export async function generateSebiP1DailyQuiz(options?: {
  quizDate?: string;
}): Promise<SebiGenerationResult> {
  await ensureExamsAndGateSubjectsSeeded();
  await connectToDatabase();

  const quizDate = options?.quizDate || getTodayDateIST();
  const plan = getSebiCurriculumDay(quizDate, PAPER_CODE);
  const lockOwner = uuidv4();
  const nowIso = new Date().toISOString();

  const existing = (await DailyQuiz.findOne({
    examCode: 'SEBI',
    paperCode: PAPER_CODE,
    quizDate,
  }).lean()) as any;

  if (existing?.status === 'PUBLISHED') {
    const cnt = await DailyQuizQuestion.countDocuments({ dailyQuizId: existing.id, examCode: 'SEBI' });
    if (cnt === TOTAL_Q) {
      return { success: true, paperCode: PAPER_CODE, quizId: existing.id, quizDate, status: 'PUBLISHED', totalQuestions: cnt };
    }
  }

  if (existing?.status === 'GENERATING' && existing.lockedAt) {
    if (Date.now() - new Date(existing.lockedAt).getTime() < LOCK_STALE_MS) {
      return {
        success: false,
        paperCode: PAPER_CODE,
        quizId: existing.id,
        quizDate,
        status: 'GENERATING',
        failureReason: 'SEBI Phase I Paper 2 generation already in progress.',
      };
    }
  }

  const quizId = existing?.id || uuidv4();
  await DailyQuiz.findOneAndUpdate(
    { examCode: 'SEBI', paperCode: PAPER_CODE, quizDate },
    {
      $set: {
        id: quizId,
        examCode: 'SEBI',
        paperCode: PAPER_CODE,
        quizDate,
        title: `SEBI Grade A – IT | Phase I Paper 2 (${quizDate})`,
        description: SEBI_PAPER_META.SEBI_P1_P2.description,
        totalQuestions: TOTAL_Q,
        durationMinutes: DURATION_MIN,
        dayType: 'P1_IT_MCQ',
        curriculumMeta: {
          stage: plan.stage,
          stageName: plan.stageName,
          weekNumber: plan.weekNumber,
          dayNumber: plan.dayNumber,
          focusSummary: plan.focusSummary,
        },
        status: 'GENERATING',
        failureReason: null,
        progressValidated: 0,
        progressTarget: TOTAL_Q,
        lockOwner,
        lockedAt: nowIso,
      },
      $setOnInsert: { createdAt: nowIso },
    },
    { upsert: true, returnDocument: 'after' }
  );

  try {
    // Load ALL historical SEBI questions (across BOTH papers) so zero question ever repeats anywhere in SEBI
    const histDocs = (await Question.find(
      { examCode: 'SEBI' },
      { id: 1, subjectCode: 1, paperCode: 1, fingerprint: 1, numericSkeleton: 1, tokens: 1, text: 1, embedding: 1 }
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
      const list = avoidBySubj.get(d.subjectCode) || [];
      if (list.length < 40) list.push(d.text);
      avoidBySubj.set(d.subjectCode, list);
    }

    // Build subject quotas (official SEBI weightage summing to EXACTLY 50 Qs!)
    const dailyCounts = getSebiP1DailyCounts(quizDate);
    const workItems: { subj: SebiSubjectDefinition; count: number }[] = dailyCounts.map((dc) => ({
      subj: SEBI_P1_SUBJECTS.find((s) => s.code === dc.code)!,
      count: dc.count,
    }));

    // Split PROG (15) into 2 batches of 8 + 7 for faster parallel generation under 300s!
    const expandedBatches: { subj: SebiSubjectDefinition; count: number; label: string }[] = [];
    for (const w of workItems) {
      if (w.count > 10) {
        const first = Math.ceil(w.count / 2);
        expandedBatches.push({ subj: w.subj, count: first, label: `${w.subj.code}-1` });
        expandedBatches.push({ subj: w.subj, count: w.count - first, label: `${w.subj.code}-2` });
      } else {
        expandedBatches.push({ subj: w.subj, count: w.count, label: w.subj.code });
      }
    }

    const allAccepted: ValidatedSebiP1[] = [];
    let totalDup = 0;
    let totalInv = 0;
    let totalRep = 0;
    let totalFixes = 0;
    let anyEmb = false;
    const providers = new Set<string>();
    let progress = 0;
    let progressChain = Promise.resolve();

    const bumpProgress = (delta: number) => {
      progress += delta;
      const snap = progress;
      progressChain = progressChain.then(async () => {
        await DailyQuiz.updateOne({ id: quizId, lockOwner }, { $set: { progressValidated: snap } }).catch(() => {});
      });
    };

    const runBatch = async (item: { subj: SebiSubjectDefinition; count: number; label: string }) => {
      const accepted: ValidatedSebiP1[] = [];
      let attempts = 0;
      const MAX_ATTEMPTS = 6;
      const histAvoid = [...(avoidBySubj.get(item.subj.code) || [])];

      while (accepted.length < item.count && attempts < MAX_ATTEMPTS) {
        attempts++;
        const needed = item.count - accepted.length;
        const prompt = buildP1Prompt({
          subj: item.subj,
          needed: Math.min(needed + (attempts > 1 ? 2 : 0), 10),
          diffCounts: plan.difficultyCounts(needed),
          focusTopic: plan.focusTopicBySubject[item.subj.code] || item.subj.topics[0],
          stageName: plan.stageName,
          stageNumber: plan.stage,
          dayNumber: plan.dayNumber,
          weekNumber: plan.weekNumber,
          quizDate,
          avoidSnippets: [...accepted.map((a) => a.text), ...histAvoid.slice(0, 25)],
          isReplacement: attempts > 1,
        });

        let rawText = '';
        let model = '';
        try {
          const resp = await callGeminiSebi(prompt, 0.55);
          rawText = resp.text;
          model = resp.model;
        } catch (e: any) {
          console.warn(`[SEBI-P1][${item.label}] attempt ${attempts} error:`, e?.message || e);
          await new Promise((r) => setTimeout(r, 2500 + attempts * 1000));
          continue;
        }
        providers.add(`gemini:${model}`);

        let parsed: any[] = [];
        try {
          const p = safeJsonParse<any>(rawText);
          parsed = Array.isArray(p) ? p : [];
        } catch {
          totalInv += needed;
          continue;
        }

        const valids: CandidateSebiP1Question[] = [];
        for (const r of parsed) {
          const v = validateRawP1(r, item.subj);
          if (!v.ok) {
            totalInv++;
            continue;
          }
          valids.push({ ...v.q, provider: 'gemini', model });
        }
        if (valids.length === 0) continue;

        const vectors = await generateEmbeddingsBatch(valids.map((q) => `${q.subjectName}: ${q.text}`));
        if (vectors && vectors.length === valids.length) anyEmb = true;

        const dedupPassed: { cand: CandidateSebiP1Question; fp: string; skel: string; tokens: string[]; embedding?: number[] }[] = [];
        for (let i = 0; i < valids.length; i++) {
          const cand = valids[i];
          const fp = normalizeQuestionFingerprint(cand.text);
          const skel = buildNumericSkeleton(cand.text);
          const tokens = extractSemanticTokens(cand.text);
          const embedding = vectors?.[i];

          const dup = checkQuestionDuplicate({ fingerprint: fp, numericSkeleton: skel, tokens, embedding }, referenceRecords);
          if (dup.isDuplicate) {
            totalDup++;
            histAvoid.unshift(cand.text);
            continue;
          }
          dedupPassed.push({ cand, fp, skel, tokens, embedding });
        }
        if (dedupPassed.length === 0) continue;

        const verified = await verifySebiP1TwoPass(dedupPassed.map((d) => d.cand));
        totalInv += verified.rejected.length;
        totalFixes += verified.fixesApplied;

        for (const q of verified.approved) {
          if (accepted.length >= item.count) break;
          if (!q.pass1Verified || !q.pass2Verified) {
            totalInv++;
            continue;
          }
          const fp = normalizeQuestionFingerprint(q.text);
          const orig = dedupPassed.find((d) => d.fp === fp) || dedupPassed[0];
          const skel = orig?.skel || buildNumericSkeleton(q.text);
          const tokens = orig?.tokens || extractSemanticTokens(q.text);
          const emb = orig?.embedding;

          const recheck = checkQuestionDuplicate({ fingerprint: fp, numericSkeleton: skel, tokens, embedding: emb }, referenceRecords);
          if (recheck.isDuplicate) {
            totalDup++;
            continue;
          }

          const id = uuidv4();
          const finalDoc: ValidatedSebiP1 = { ...q, id, fingerprint: fp, numericSkeleton: skel, tokens, embedding: emb };
          accepted.push(finalDoc);
          referenceRecords.push({ id, fingerprint: fp, numericSkeleton: skel, tokens, text: q.text, embedding: emb });
          if (attempts > 1) totalRep++;
          bumpProgress(1);
        }
      }

      if (accepted.length < item.count) {
        throw new Error(`${item.label}: generated ${accepted.length}/${item.count}`);
      }
      return accepted;
    };

    const CONCURRENCY = 4;
    let cursor = 0;
    const errors: string[] = [];

    const worker = async () => {
      while (cursor < expandedBatches.length) {
        const b = expandedBatches[cursor++];
        try {
          const batchRes = await runBatch(b);
          allAccepted.push(...batchRes);
        } catch (err: any) {
          errors.push(err?.message || String(err));
        }
      }
    };

    await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
    await progressChain;

    if (allAccepted.length !== TOTAL_Q || errors.length > 0) {
      const reason = `Incomplete SEBI Phase I IT generation (${allAccepted.length}/${TOTAL_Q}). ${errors.join('; ')}`;
      await DailyQuiz.updateOne(
        { id: quizId },
        { $set: { status: 'FAILED', failureReason: reason, lockedAt: null, lockOwner: null } }
      );
      return { success: false, paperCode: PAPER_CODE, quizId, quizDate, status: 'FAILED', failureReason: reason };
    }

    const unverified = allAccepted.filter((q) => !q.pass1Verified || !q.pass2Verified).length;
    if (unverified > 0) {
      const reason = `2-Pass verification assertion failed on ${unverified} question(s).`;
      await DailyQuiz.updateOne(
        { id: quizId },
        { $set: { status: 'FAILED', failureReason: reason, lockedAt: null, lockOwner: null } }
      );
      return { success: false, paperCode: PAPER_CODE, quizId, quizDate, status: 'FAILED', failureReason: reason };
    }

    // Shuffle cleanly
    const shuffled = [...allAccepted];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    const bySubject: Record<string, number> = {};
    const byDifficulty: Record<string, number> = { easy: 0, medium: 0, hard: 0 };
    for (const q of shuffled) {
      bySubject[q.subjectCode] = (bySubject[q.subjectCode] || 0) + 1;
      byDifficulty[q.difficulty] = (byDifficulty[q.difficulty] || 0) + 1;
    }

    const publishedAt = new Date().toISOString();
    const qDocs = shuffled.map((q) => ({
      id: q.id,
      examCode: 'SEBI',
      paperCode: PAPER_CODE,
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
      publishedInQuizId: quizId,
      curriculumMeta: {
        stage: plan.stage,
        weekNumber: plan.weekNumber,
        dayNumber: plan.dayNumber,
        unit: plan.focusTopicBySubject[q.subjectCode] || q.topic,
      },
      metadata: {
        treMusicRelevant: false,
        provider: q.provider || 'gemini',
        model: q.model || 'gemini-3-flash-preview',
        marks: 2,
        pass1Verified: true,
        pass2Verified: true,
        verifiedAt: publishedAt,
        verificationNotes: q.verificationNotes || 'Pass 1 blind-solve matched; Pass 2 clean',
      },
      createdAt: publishedAt,
    }));

    const linkDocs = shuffled.map((q, idx) => ({
      id: uuidv4(),
      dailyQuizId: quizId,
      examCode: 'SEBI',
      questionId: q.id,
      order: idx + 1,
    }));

    const statsPayload = {
      bySubject,
      byDifficulty,
      byType: { MCQ: TOTAL_Q },
      duplicatesRejected: totalDup,
      invalidRejected: totalInv,
      replacementsGenerated: totalRep,
      embeddingDedupActive: anyEmb,
      twoPassVerifiedCount: TOTAL_Q,
      pass2FixesApplied: totalFixes,
      provider: Array.from(providers).join(', ') || 'gemini',
    };

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        if (existing?.id) {
          await DailyQuizQuestion.deleteMany({ dailyQuizId: quizId, examCode: 'SEBI' }, { session });
        }
        await Question.insertMany(qDocs, { session });
        await DailyQuizQuestion.insertMany(linkDocs, { session });
        await DailyQuiz.updateOne(
          { id: quizId },
          {
            $set: {
              status: 'PUBLISHED',
              failureReason: null,
              progressValidated: TOTAL_Q,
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

    return { success: true, paperCode: PAPER_CODE, quizId, quizDate, status: 'PUBLISHED', totalQuestions: TOTAL_Q };
  } catch (err: any) {
    const reason = err?.message || 'Unexpected error during SEBI Phase I IT generation';
    console.error('[SEBI-P1] Fatal error:', err);
    await DailyQuiz.updateOne(
      { id: quizId },
      { $set: { status: 'FAILED', failureReason: reason, lockedAt: null, lockOwner: null } }
    ).catch(() => {});
    return { success: false, paperCode: PAPER_CODE, quizId, quizDate, status: 'FAILED', failureReason: reason };
  }
}
