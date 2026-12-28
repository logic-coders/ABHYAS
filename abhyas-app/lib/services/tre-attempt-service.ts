import { v4 as uuidv4 } from 'uuid';
import mongoose from 'mongoose';
import connectToDatabase from '@/lib/db/mongoose';
import { QuizAttempt } from '@/lib/models/QuizAttempt';
import { QuizAnswer } from '@/lib/models/QuizAnswer';
import { DailyQuizQuestion } from '@/lib/models/DailyQuizQuestion';
import { Question } from '@/lib/models/Question';
import { recordExamStreakCompletion } from '@/lib/db/streak-store';

export interface TreFinalizedAttemptResult {
  alreadyFinalized: boolean;
  attempt: any;
  streakUpdated: boolean;
}

/**
 * Atomically and transaction-safely finalizes an IN_PROGRESS TRE QuizAttempt.
 * Strictly isolated under examCode: 'TRE'. Updates TRE Streak ONLY when mode === 'official'.
 */
export async function finalizeTreAttempt(params: {
  attemptId: string;
  userId: string;
  incomingAnswers?: Record<string, string>;
  markedQuestionNumbers?: number[];
  autoSubmitted?: boolean;
}): Promise<TreFinalizedAttemptResult> {
  await connectToDatabase();
  const { attemptId, userId, incomingAnswers, markedQuestionNumbers, autoSubmitted } = params;

  const existing = (await QuizAttempt.findOne({ id: attemptId, userId, examCode: 'TRE' }).lean()) as any;
  if (!existing) {
    throw new Error('Attempt not found');
  }

  if (existing.status !== 'IN_PROGRESS') {
    return { alreadyFinalized: true, attempt: existing, streakUpdated: Boolean(existing.streakUpdated) };
  }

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
        finalAnswerMap[k] = String(v).trim().toUpperCase().slice(0, 1);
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

  const links = (await DailyQuizQuestion.find({ dailyQuizId: existing.dailyQuizId, examCode: 'TRE' })
    .sort({ order: 1 })
    .lean()) as any[];
  const qIds = links.map((l) => l.questionId);
  const questions = (await Question.find({ id: { $in: qIds }, examCode: 'TRE' }).lean()) as any[];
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
  const topicStats = new Map<string, { attempted: number; correct: number }>();

  const answerDocs: any[] = [];

  for (const link of links) {
    const q = qById.get(link.questionId);
    if (!q) continue;
    const qNum = link.order;
    const rawUserAns = String(finalAnswerMap[String(qNum)] ?? finalAnswerMap[q.id] ?? '')
      .trim()
      .toUpperCase()
      .replace(/[^A-D]/g, '')
      .slice(0, 1);
    const correctLetter = String(q.correctAnswer || '').trim().toUpperCase().slice(0, 1);

    const isAttempted = rawUserAns.length === 1;
    const isCorrect = isAttempted && rawUserAns === correctLetter;

    if (isAttempted) {
      attemptedCount++;
      if (isCorrect) correctCount++;
      else incorrectCount++;
      const tk = `${q.curriculumMeta?.unit || q.subjectCode}: ${q.topic}`;
      const ts = topicStats.get(tk) || { attempted: 0, correct: 0 };
      ts.attempted++;
      if (isCorrect) ts.correct++;
      topicStats.set(tk, ts);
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
    if (isAttempted) {
      subjEntry.attempted++;
      if (isCorrect) subjEntry.correct++;
      else subjEntry.incorrect++;
    } else {
      subjEntry.unanswered++;
    }
    subjectMap.set(q.subjectCode, subjEntry);

    answerDocs.push({
      id: uuidv4(),
      attemptId: existing.id,
      userId,
      examCode: 'TRE',
      dailyQuizId: existing.dailyQuizId,
      quizDate: existing.quizDate,
      questionId: q.id,
      questionNumber: qNum,
      subjectCode: q.subjectCode,
      difficulty: q.difficulty,
      questionType: 'MCQ',
      selectedAnswer: rawUserAns,
      correctAnswer: correctLetter,
      isCorrect,
      isAttempted,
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

  const weakTopics = Array.from(topicStats.entries())
    .filter(([, st]) => st.attempted >= 1 && st.correct / st.attempted < 0.6)
    .sort((a, b) => a[1].correct / a[1].attempted - b[1].correct / b[1].attempted)
    .slice(0, 8)
    .map(([k]) => k);

  const finalStatus = autoSubmitted ? 'AUTO_SUBMITTED' : 'SUBMITTED';
  const shouldUpdateStreak = existing.mode === 'official';

  let finalizedDoc: any = null;
  let streakUpdated = false;

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const updated = await QuizAttempt.findOneAndUpdate(
        { id: attemptId, userId, examCode: 'TRE', status: 'IN_PROGRESS' },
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
            weakTopics,
            streakUpdated: shouldUpdateStreak,
          },
        },
        { returnDocument: 'after', session }
      ).lean();

      if (!updated) {
        finalizedDoc = await QuizAttempt.findOne({ id: attemptId, userId, examCode: 'TRE' }).session(session).lean();
        return;
      }

      if (answerDocs.length > 0) {
        await QuizAnswer.insertMany(answerDocs, { session });
      }

      if (shouldUpdateStreak) {
        await recordExamStreakCompletion(userId, 'TRE', existing.quizDate, session);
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
