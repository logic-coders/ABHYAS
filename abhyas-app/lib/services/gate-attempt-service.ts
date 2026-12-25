import { v4 as uuidv4 } from 'uuid';
import mongoose from 'mongoose';
import connectToDatabase from '@/lib/db/mongoose';
import { QuizAttempt } from '@/lib/models/QuizAttempt';
import { QuizAnswer } from '@/lib/models/QuizAnswer';
import { DailyQuizQuestion } from '@/lib/models/DailyQuizQuestion';
import { Question } from '@/lib/models/Question';
import { evaluateGateAnswer } from '@/lib/services/gate-scoring';
import { recordExamStreakCompletion } from '@/lib/db/streak-store';

export interface FinalizedAttemptResult {
  alreadyFinalized: boolean;
  attempt: any;
  streakUpdated: boolean;
}

/**
 * Atomically and transaction-safely finalizes an IN_PROGRESS GATE QuizAttempt.
 * - Prevents double submission & race conditions between manual submit and timer expiry.
 * - Merges any incoming answers over server-saved draftAnswers.
 * - Writes QuizAnswer rows strictly under examCode: 'GATE'.
 * - Updates Streak ONLY if attempt.mode === 'official' (retakes never alter official streak).
 */
export async function finalizeGateAttempt(params: {
  attemptId: string;
  userId: string;
  incomingAnswers?: Record<string, string>;
  markedQuestionNumbers?: number[];
  autoSubmitted?: boolean;
}): Promise<FinalizedAttemptResult> {
  await connectToDatabase();
  const { attemptId, userId, incomingAnswers, markedQuestionNumbers, autoSubmitted } = params;

  const existing = await QuizAttempt.findOne({ id: attemptId, userId, examCode: 'GATE' }).lean() as any;
  if (!existing) {
    throw new Error('Attempt not found');
  }

  if (existing.status !== 'IN_PROGRESS') {
    return { alreadyFinalized: true, attempt: existing, streakUpdated: Boolean(existing.streakUpdated) };
  }

  // Merge draftAnswers (from Mongoose Map or plain obj) with incomingAnswers
  const savedDraft: Record<string, string> =
    existing.draftAnswers instanceof Map
      ? Object.fromEntries(existing.draftAnswers)
      : existing.draftAnswers && typeof existing.draftAnswers === 'object'
      ? { ...existing.draftAnswers }
      : {};

  const finalAnswerMap: Record<string, string> = { ...savedDraft };
  if (incomingAnswers && typeof incomingAnswers === 'object') {
    for (const [k, v] of Object.entries(incomingAnswers)) {
      if (v === '' || v === null || v === undefined) {
        delete finalAnswerMap[k];
      } else {
        finalAnswerMap[k] = String(v).trim();
      }
    }
  }

  const markedSet = new Set<number>(
    Array.isArray(markedQuestionNumbers)
      ? markedQuestionNumbers.map(Number).filter(Number.isFinite)
      : Array.isArray(existing.markedQuestionNumbers)
      ? existing.markedQuestionNumbers.map(Number).filter(Number.isFinite)
      : []
  );

  // Load ordered quiz questions + full Question documents
  const links = await DailyQuizQuestion.find({ dailyQuizId: existing.dailyQuizId, examCode: 'GATE' })
    .sort({ order: 1 })
    .lean() as any[];
  const qIds = links.map((l) => l.questionId);
  const questions = await Question.find({ id: { $in: qIds }, examCode: 'GATE' }).lean() as any[];
  const qById = new Map<string, any>(questions.map((q) => [q.id, q]));

  const nowIso = new Date().toISOString();
  let attemptedCount = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;

  const subjectMap = new Map<
    string,
    { subjectCode: string; subjectName: string; total: number; attempted: number; correct: number; incorrect: number; unanswered: number }
  >();

  const answerDocs: any[] = [];

  for (const link of links) {
    const q = qById.get(link.questionId);
    if (!q) continue;
    const qNum = link.order;
    const rawUserAns = finalAnswerMap[String(qNum)] ?? finalAnswerMap[q.id] ?? '';

    const evalRes = evaluateGateAnswer({
      questionType: q.questionType,
      selectedAnswer: rawUserAns,
      correctAnswer: q.correctAnswer,
      natRange: q.natRange,
    });

    if (evalRes.isAttempted) {
      attemptedCount++;
      if (evalRes.isCorrect) correctCount++;
      else incorrectCount++;
    } else {
      unansweredCount++;
    }

    const subjEntry = subjectMap.get(q.subjectCode) || {
      subjectCode: q.subjectCode,
      subjectName: q.subjectName,
      total: 0,
      attempted: 0,
      correct: 0,
      incorrect: 0,
      unanswered: 0,
    };
    subjEntry.total++;
    if (evalRes.isAttempted) {
      subjEntry.attempted++;
      if (evalRes.isCorrect) subjEntry.correct++;
      else subjEntry.incorrect++;
    } else {
      subjEntry.unanswered++;
    }
    subjectMap.set(q.subjectCode, subjEntry);

    answerDocs.push({
      id: uuidv4(),
      attemptId: existing.id,
      userId,
      examCode: 'GATE',
      dailyQuizId: existing.dailyQuizId,
      quizDate: existing.quizDate,
      questionId: q.id,
      questionNumber: qNum,
      subjectCode: q.subjectCode,
      difficulty: q.difficulty,
      questionType: q.questionType,
      selectedAnswer: evalRes.normalizedSelected,
      correctAnswer: q.correctAnswer,
      isCorrect: evalRes.isCorrect,
      isAttempted: evalRes.isAttempted,
      isMarkedForReview: markedSet.has(qNum),
      answeredAt: nowIso,
    });
  }

  const totalQuestions = links.length;
  const percentage = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
  const subjectBreakdown = Array.from(subjectMap.values()).map((s) => ({
    ...s,
    accuracy: s.attempted > 0 ? Math.round((s.correct / s.attempted) * 100) : 0,
  }));

  const finalStatus = autoSubmitted ? 'AUTO_SUBMITTED' : 'SUBMITTED';
  const shouldUpdateStreak = existing.mode === 'official';

  let finalizedDoc: any = null;
  let streakUpdated = false;

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      // Conditional atomic transition prevents race conditions / double submission
      const updated = await QuizAttempt.findOneAndUpdate(
        { id: attemptId, userId, examCode: 'GATE', status: 'IN_PROGRESS' },
        {
          $set: {
            status: finalStatus,
            submittedAt: nowIso,
            attemptedCount,
            correctCount,
            incorrectCount,
            unansweredCount,
            markedForReviewCount: markedSet.size,
            score: correctCount,
            percentage,
            draftAnswers: new Map(Object.entries(finalAnswerMap)),
            markedQuestionNumbers: Array.from(markedSet),
            subjectBreakdown,
            streakUpdated: shouldUpdateStreak,
          },
        },
        { returnDocument: 'after', session }
      ).lean();

      if (!updated) {
        finalizedDoc = await QuizAttempt.findOne({ id: attemptId, userId, examCode: 'GATE' }).session(session).lean();
        return;
      }

      if (answerDocs.length > 0) {
        await QuizAnswer.insertMany(answerDocs, { session });
      }

      if (shouldUpdateStreak) {
        await recordExamStreakCompletion(userId, 'GATE', existing.quizDate, session);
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
