import { v4 as uuidv4 } from 'uuid';
import mongoose from 'mongoose';
import connectToDatabase from '@/lib/db/mongoose';
import { QuizAttempt } from '@/lib/models/QuizAttempt';
import { QuizAnswer } from '@/lib/models/QuizAnswer';
import { DailyQuizQuestion } from '@/lib/models/DailyQuizQuestion';
import { Question } from '@/lib/models/Question';
import { recordExamStreakCompletion } from '@/lib/db/streak-store';

export async function finalizeRbiAttempt(params: {
  attemptId: string;
  userId: string;
  incomingAnswers?: Record<string, string>;
  incomingTimeSpent?: Record<string, number>;
  markedQuestionNumbers?: number[];
  autoSubmitted?: boolean;
}) {
  await connectToDatabase();
  const { attemptId, userId, incomingAnswers, incomingTimeSpent, markedQuestionNumbers, autoSubmitted } = params;

  const existing = (await QuizAttempt.findOne({ id: attemptId, userId, examCode: 'RBI' }).lean()) as any;
  if (!existing) throw new Error('RBI attempt not found');
  if (existing.status !== 'IN_PROGRESS') {
    return { alreadyFinalized: true, attempt: existing, streakUpdated: Boolean(existing.streakUpdated) };
  }

  const savedDraft: Record<string, string> =
    existing.draftAnswers instanceof Map
      ? Object.fromEntries(existing.draftAnswers)
      : existing.draftAnswers && typeof existing.draftAnswers === 'object'
      ? { ...existing.draftAnswers }
      : {};
  const finalAnswers: Record<string, string> = { ...savedDraft };
  if (incomingAnswers && typeof incomingAnswers === 'object') {
    for (const [k, v] of Object.entries(incomingAnswers)) {
      if (!v) delete finalAnswers[k];
      else finalAnswers[k] = String(v);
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

  // Ordered questions: DailyQuizQuestion links for full mock, or quizConfigMeta.questionIds for custom quiz
  let orderedIds: { order: number; questionId: string }[] = [];
  const links = (await DailyQuizQuestion.find({ dailyQuizId: existing.dailyQuizId, examCode: 'RBI' })
    .sort({ order: 1 })
    .lean()) as any[];
  if (links.length > 0) {
    orderedIds = links.map((l) => ({ order: l.order, questionId: l.questionId }));
  } else if (Array.isArray(existing.quizConfigMeta?.questionIds)) {
    orderedIds = existing.quizConfigMeta.questionIds.map((qid: string, idx: number) => ({
      order: idx + 1,
      questionId: qid,
    }));
  }

  const qIds = orderedIds.map((l) => l.questionId);
  const questions = (await Question.find({ id: { $in: qIds }, examCode: 'RBI' }).lean()) as any[];
  const qById = new Map<string, any>(questions.map((q) => [q.id, q]));

  const negRate = typeof existing.negativeMarkRate === 'number' ? existing.negativeMarkRate : 0.3333;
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

  for (const item of orderedIds) {
    const q = qById.get(item.questionId);
    if (!q) continue;
    const qNum = item.order;
    const selected = String(finalAnswers[String(qNum)] ?? finalAnswers[q.id] ?? '')
      .trim()
      .toUpperCase()
      .replace(/[^A-D]/g, '')
      .slice(0, 1);
    const correct = String(q.correctAnswer || '').trim().toUpperCase().slice(0, 1);
    const isAttempted = selected.length === 1;
    const isCorrect = isAttempted && selected === correct;
    const marksAwarded = !isAttempted ? 0 : isCorrect ? 1 : -negRate;

    if (isAttempted) {
      attemptedCount++;
      if (isCorrect) {
        correctCount++;
        totalScore += 1;
      } else {
        incorrectCount++;
        totalScore -= negRate;
        negativeTotal += negRate;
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
      examCode: 'RBI',
      paperCode: existing.paperCode || 'RBI_FULL_170',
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
      marksAwarded: Math.round(marksAwarded * 100) / 100,
      maxMarks: 1,
      evaluationJson: { timeSpentSeconds: finalTimes[String(qNum)] || 0 },
      answeredAt: nowIso,
    });
  }

  const maxScore = orderedIds.length || existing.totalQuestions || 170;
  totalScore = Math.max(0, Math.round(totalScore * 100) / 100);
  const percentage = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;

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
  const shouldUpdateStreak = existing.mode === 'official' && existing.paperCode === 'RBI_FULL_170';

  let finalizedDoc: any = null;
  let streakUpdated = false;

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const updated = await QuizAttempt.findOneAndUpdate(
        { id: attemptId, userId, examCode: 'RBI', status: 'IN_PROGRESS' },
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
            markedQuestionNumbers: Array.from(markedSet),
            subjectBreakdown,
            weakTopics,
            streakUpdated: shouldUpdateStreak,
          },
        },
        { returnDocument: 'after', session }
      ).lean();

      if (!updated) {
        finalizedDoc = await QuizAttempt.findOne({ id: attemptId, userId, examCode: 'RBI' }).session(session).lean();
        return;
      }

      if (answerDocs.length > 0) {
        await QuizAnswer.insertMany(answerDocs, { session });
      }

      if (shouldUpdateStreak) {
        await recordExamStreakCompletion(userId, 'RBI', existing.quizDate, session);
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
