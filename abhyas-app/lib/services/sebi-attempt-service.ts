import { v4 as uuidv4 } from 'uuid';
import mongoose from 'mongoose';
import connectToDatabase from '@/lib/db/mongoose';
import { QuizAttempt } from '@/lib/models/QuizAttempt';
import { QuizAnswer } from '@/lib/models/QuizAnswer';
import { DailyQuizQuestion } from '@/lib/models/DailyQuizQuestion';
import { Question } from '@/lib/models/Question';
import { recordExamStreakCompletion } from '@/lib/db/streak-store';
import { SEBI_PAPER_META, SebiCodingLanguage, SebiCodingTier } from '@/lib/types';
import { computeSebiP2BestOfTiers, gradeSebiCodingSubmission } from '@/lib/services/sebi-coding-grader';

export interface SebiFinalizedAttemptResult {
  alreadyFinalized: boolean;
  attempt: any;
  streakUpdated: boolean;
}

/**
 * Transaction-safe finalizer for BOTH SEBI IT objective MCQ papers (never mixes Phase I & Phase II!):
 * - SEBI_P1_P2: 50 MCQs (5 options A–E), +2.0 correct / -0.5 wrong (1/4th), max 100 marks, 40 mins.
 * - SEBI_P2_P2: 100 MCQs (5 options A–E), +1.0 correct / -0.25 wrong (1/4th), max 100 marks, 180 mins.
 */
export async function finalizeSebiAttempt(params: {
  attemptId: string;
  userId: string;
  incomingAnswers?: Record<string, string>;
  incomingTimeSpent?: Record<string, number>;
  incomingLanguages?: Record<string, string>;
  markedQuestionNumbers?: number[];
  autoSubmitted?: boolean;
}): Promise<SebiFinalizedAttemptResult> {
  await connectToDatabase();
  const { attemptId, userId, incomingAnswers, incomingTimeSpent, incomingLanguages, markedQuestionNumbers, autoSubmitted } = params;

  const existing = (await QuizAttempt.findOne({ id: attemptId, userId, examCode: 'SEBI' }).lean()) as any;
  if (!existing) throw new Error('Attempt not found');
  if (existing.status !== 'IN_PROGRESS') {
    return { alreadyFinalized: true, attempt: existing, streakUpdated: Boolean(existing.streakUpdated) };
  }

  const paperCode = existing.paperCode === 'SEBI_P2_P2' ? 'SEBI_P2_P2' : 'SEBI_P1_P2';

  const savedDraft: Record<string, string> =
    existing.draftAnswers instanceof Map
      ? Object.fromEntries(existing.draftAnswers)
      : existing.draftAnswers && typeof existing.draftAnswers === 'object'
      ? { ...existing.draftAnswers }
      : {};
  const finalAnswers: Record<string, string> = { ...savedDraft };
  if (incomingAnswers && typeof incomingAnswers === 'object') {
    for (const [k, v] of Object.entries(incomingAnswers)) {
      if (v === '' || v === null || v === undefined) delete finalAnswers[k];
      else finalAnswers[k] = String(v);
    }
  }

  const savedLangs: Record<string, string> =
    existing.codingLanguages instanceof Map
      ? Object.fromEntries(existing.codingLanguages)
      : existing.codingLanguages && typeof existing.codingLanguages === 'object'
      ? { ...existing.codingLanguages }
      : {};
  const finalLangs: Record<string, string> = { ...savedLangs };
  if (incomingLanguages && typeof incomingLanguages === 'object') {
    for (const [k, v] of Object.entries(incomingLanguages)) {
      if (v === 'python' || v === 'java' || v === 'cpp') finalLangs[k] = v;
    }
  }

  const savedTimes: Record<string, number> =
    existing.timeSpentByQuestion instanceof Map
      ? Object.fromEntries(existing.timeSpentByQuestion)
      : existing.timeSpentByQuestion && typeof existing.timeSpentByQuestion === 'object'
      ? { ...existing.timeSpentByQuestion }
      : {};
  const finalTimes: Record<string, number> = { ...savedTimes };
  if (incomingTimeSpent && typeof incomingTimeSpent === 'object') {
    for (const [k, v] of Object.entries(incomingTimeSpent)) {
      const n = Number(v);
      if (Number.isFinite(n) && n >= 0) finalTimes[k] = Math.round(Math.min(n, 7200));
    }
  }

  const markedSet = new Set<number>(
    Array.isArray(markedQuestionNumbers)
      ? markedQuestionNumbers.map(Number).filter(Number.isFinite)
      : Array.isArray(existing.markedQuestionNumbers)
      ? existing.markedQuestionNumbers.map(Number).filter(Number.isFinite)
      : []
  );

  // Support DailyQuizQuestion links (official mocks) AND quizConfigMeta.questionIds (custom/adaptive drills)
  let links = (await DailyQuizQuestion.find({ dailyQuizId: existing.dailyQuizId, examCode: 'SEBI' })
    .sort({ order: 1 })
    .lean()) as any[];
  if (links.length === 0 && Array.isArray(existing.quizConfigMeta?.questionIds)) {
    links = existing.quizConfigMeta.questionIds.map((qid: string, idx: number) => ({
      order: idx + 1,
      questionId: qid,
    }));
  }
  const qIds = links.map((l) => l.questionId);
  const questions = (await Question.find({ id: { $in: qIds }, examCode: 'SEBI', paperCode }).lean()) as any[];
  const qById = new Map<string, any>(questions.map((q) => [q.id, q]));

  const nowIso = new Date().toISOString();
  let attemptedCount = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;
  let totalScore = 0;
  let negativeTotal = 0;
  const answerDocs: any[] = [];
  const subjMap = new Map<
    string,
    { subjectCode: string; subjectName: string; total: number; attempted: number; correct: number; incorrect: number; unanswered: number }
  >();
  const topicStats = new Map<string, { attempted: number; correct: number }>();

  const meta = SEBI_PAPER_META[paperCode];
  const isCustomQuiz = Boolean(existing.quizConfigMeta?.isCustomQuiz);
  const pos = isCustomQuiz
    ? Number(existing.quizConfigMeta?.positiveMarks ?? (paperCode === 'SEBI_P1_P2' ? 2 : 1))
    : meta.positiveMarks ?? (paperCode === 'SEBI_P1_P2' ? 2 : 1);
  const neg = isCustomQuiz && typeof existing.negativeMarkRate === 'number'
    ? existing.negativeMarkRate
    : meta.negativeMarks ?? (paperCode === 'SEBI_P1_P2' ? 0.5 : 0.25);

  const hasLegacyCoding = questions.some((q) => q.questionType === 'CODING');

  if (!hasLegacyCoding) {
    for (const link of links) {
      const q = qById.get(link.questionId);
      if (!q) continue;
      const qNum = link.order;
      const selected = String(finalAnswers[String(qNum)] ?? finalAnswers[q.id] ?? '')
        .trim()
        .toUpperCase()
        .replace(/[^A-E]/g, '')
        .slice(0, 1);
      const correct = String(q.correctAnswer || '').trim().toUpperCase().slice(0, 1);
      const isAttempted = selected.length === 1;
      const isCorrect = isAttempted && selected === correct;
      const marksAwarded = !isAttempted ? 0 : isCorrect ? pos : -neg;

      if (isAttempted) {
        attemptedCount++;
        if (isCorrect) {
          correctCount++;
          totalScore += pos;
        } else {
          incorrectCount++;
          totalScore -= neg;
          negativeTotal += neg;
        }
        const tk = `${q.subjectCode}: ${q.topic}`;
        const ts = topicStats.get(tk) || { attempted: 0, correct: 0 };
        ts.attempted++;
        if (isCorrect) ts.correct++;
        topicStats.set(tk, ts);
      } else {
        unansweredCount++;
      }

      const se = subjMap.get(q.subjectCode) || {
        subjectCode: q.subjectCode,
        subjectName: q.subjectName,
        total: 0,
        attempted: 0,
        correct: 0,
        incorrect: 0,
        unanswered: 0,
      };
      se.total++;
      if (isAttempted) {
        se.attempted++;
        if (isCorrect) se.correct++;
        else se.incorrect++;
      } else {
        se.unanswered++;
      }
      subjMap.set(q.subjectCode, se);

      answerDocs.push({
        id: uuidv4(),
        attemptId: existing.id,
        userId,
        examCode: 'SEBI',
        paperCode,
        dailyQuizId: existing.dailyQuizId,
        quizDate: existing.quizDate,
        questionId: q.id,
        questionNumber: qNum,
        subjectCode: q.subjectCode,
        difficulty: q.difficulty,
        questionType: 'MCQ',
        selectedAnswer: selected,
        correctAnswer: correct,
        isCorrect,
        isAttempted,
        isMarkedForReview: markedSet.has(qNum),
        marksAwarded,
        maxMarks: pos,
        evaluationJson: { timeSpentSeconds: finalTimes[String(qNum)] || 0 },
        answeredAt: nowIso,
      });
    }

    totalScore = Math.max(0, Math.round(totalScore * 100) / 100);
  } else {
    // Legacy archived coding fallback (only if an older draft attempt still references CODING questions)
    const evalRows: { link: any; q: any; code: string; lang: SebiCodingLanguage; evalRes: any; isAttempted: boolean }[] = [];

    const gradeTasks = links.map((link) => async () => {
      const q = qById.get(link.questionId);
      if (!q) return null;
      const qNum = link.order;
      const rawCode = String(finalAnswers[String(qNum)] ?? finalAnswers[q.id] ?? '').trim();
      const langRaw = finalLangs[String(qNum)] || 'python';
      const lang: SebiCodingLanguage =
        langRaw === 'java' || langRaw === 'cpp' ? langRaw : 'python';

      // Treat untouched starter template as unattempted
      const starter = String(q.codingSpec?.starterCode?.[lang] || '').trim();
      const isAttempted = rawCode.length >= 20 && rawCode !== starter;

      const evalRes = isAttempted
        ? await gradeSebiCodingSubmission({
            title: q.topic || 'Coding Problem',
            statement: q.text,
            inputFormat: q.codingSpec?.inputFormat || '',
            outputFormat: q.codingSpec?.outputFormat || '',
            constraints: q.codingSpec?.constraints || '',
            tier: (q.codingSpec?.tier as SebiCodingTier) || 'SIMPLE',
            maxMarks: q.codingSpec?.maxMarks || 10,
            expectedTimeComplexity: q.codingSpec?.timeComplexity || 'O(n)',
            sampleCases: q.codingSpec?.sampleCases || [],
            hiddenCases: q.codingSpec?.hiddenCases || [],
            referenceCode: q.codingSpec?.referenceCode || {},
            language: lang,
            code: rawCode,
          })
        : {
            marksAwarded: 0,
            maxMarks: q.codingSpec?.maxMarks || 10,
            passedCases: 0,
            totalCases: (q.codingSpec?.sampleCases?.length || 0) + (q.codingSpec?.hiddenCases?.length || 0),
            verdict: 'UNATTEMPTED' as const,
            timeComplexityObserved: 'N/A',
            feedback: 'Problem not attempted.',
            improvementTips: [],
            caseResults: [],
          };

      return { link, q, code: rawCode, lang, evalRes, isAttempted };
    });

    // Run grading with concurrency 3 to keep latency fast without 429 bursts
    let cursor = 0;
    const worker = async () => {
      while (cursor < gradeTasks.length) {
        const res = await gradeTasks[cursor++]();
        if (res) evalRows.push(res);
      }
    };
    await Promise.all(Array.from({ length: 3 }, () => worker()));
    evalRows.sort((a, b) => a.link.order - b.link.order);

    const best = computeSebiP2BestOfTiers(
      evalRows.map((r) => ({
        questionId: r.q.id,
        tier: (r.q.codingSpec?.tier as SebiCodingTier) || 'SIMPLE',
        marksAwarded: r.evalRes.marksAwarded,
        isAttempted: r.isAttempted,
      }))
    );

    totalScore = best.totalScore;

    for (const r of evalRows) {
      const qNum = r.link.order;
      const countedInTier = best.countedMap.get(r.q.id) ?? false;
      const isSolved = r.isAttempted && r.evalRes.marksAwarded >= r.evalRes.maxMarks * 0.8;

      if (r.isAttempted) {
        attemptedCount++;
        if (isSolved) correctCount++;
        else incorrectCount++;
      } else {
        unansweredCount++;
      }

      const se = subjMap.get(r.q.subjectCode) || {
        subjectCode: r.q.subjectCode,
        subjectName: r.q.subjectName,
        total: 0,
        attempted: 0,
        correct: 0,
        incorrect: 0,
        unanswered: 0,
      };
      se.total++;
      if (r.isAttempted) {
        se.attempted++;
        if (isSolved) se.correct++;
        else se.incorrect++;
      } else {
        se.unanswered++;
      }
      subjMap.set(r.q.subjectCode, se);

      answerDocs.push({
        id: uuidv4(),
        attemptId: existing.id,
        userId,
        examCode: 'SEBI',
        paperCode: 'SEBI_P2_P2',
        dailyQuizId: existing.dailyQuizId,
        quizDate: existing.quizDate,
        questionId: r.q.id,
        questionNumber: qNum,
        subjectCode: r.q.subjectCode,
        difficulty: r.q.difficulty,
        questionType: 'CODING',
        selectedAnswer: r.code.slice(0, 12000),
        correctAnswer: 'CODING',
        isCorrect: isSolved,
        isAttempted: r.isAttempted,
        isMarkedForReview: markedSet.has(qNum),
        marksAwarded: r.evalRes.marksAwarded,
        maxMarks: r.evalRes.maxMarks,
        language: r.lang,
        countedInTier,
        evaluationJson: r.evalRes,
        answeredAt: nowIso,
      });
    }
  }

  const maxScore = isCustomQuiz
    ? Math.round(links.length * pos * 100) / 100
    : 100;
  const percentage = maxScore > 0 ? Math.max(0, Math.min(100, Math.round((totalScore / maxScore) * 100))) : 0;
  const subjectBreakdown = Array.from(subjMap.values()).map((s) => ({
    ...s,
    accuracy: s.attempted > 0 ? Math.round((s.correct / s.attempted) * 100) : 0,
  }));
  const weakTopics = Array.from(topicStats.entries())
    .filter(([, st]) => st.attempted >= 1 && st.correct / st.attempted < 0.6)
    .sort((a, b) => a[1].correct / a[1].attempted - b[1].correct / b[1].attempted)
    .slice(0, 8)
    .map(([k]) => k);

  const finalStatus = autoSubmitted ? 'AUTO_SUBMITTED' : 'SUBMITTED';
  const shouldUpdateStreak = existing.mode === 'official' && !isCustomQuiz;

  let finalizedDoc: any = null;
  let streakUpdated = false;

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const updated = await QuizAttempt.findOneAndUpdate(
        { id: attemptId, userId, examCode: 'SEBI', status: 'IN_PROGRESS' },
        {
          $set: {
            status: finalStatus,
            submittedAt: nowIso,
            attemptedCount,
            correctCount,
            incorrectCount,
            unansweredCount,
            markedForReviewCount: markedSet.size,
            score: totalScore,
            maxScore,
            negativeMarks: Math.round(negativeTotal * 100) / 100,
            percentage,
            draftAnswers: new Map(Object.entries(finalAnswers)),
            timeSpentByQuestion: new Map(Object.entries(finalTimes)),
            codingLanguages: new Map(Object.entries(finalLangs)),
            markedQuestionNumbers: Array.from(markedSet),
            subjectBreakdown,
            weakTopics,
            streakUpdated: shouldUpdateStreak,
          },
        },
        { returnDocument: 'after', session }
      ).lean();

      if (!updated) {
        finalizedDoc = await QuizAttempt.findOne({ id: attemptId, userId, examCode: 'SEBI' }).session(session).lean();
        return;
      }

      if (answerDocs.length > 0) {
        await QuizAnswer.insertMany(answerDocs, { session });
      }

      if (shouldUpdateStreak) {
        await recordExamStreakCompletion(userId, 'SEBI', existing.quizDate, session);
        streakUpdated = true;
      }

      finalizedDoc = updated;
    });
  } finally {
    await session.endSession();
  }

  return {
    alreadyFinalized: !streakUpdated && finalizedDoc?.status !== finalStatus,
    attempt: finalizedDoc,
    streakUpdated,
  };
}
