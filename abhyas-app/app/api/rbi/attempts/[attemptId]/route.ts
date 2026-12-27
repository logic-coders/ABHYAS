import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { QuizAttempt } from '@/lib/models/QuizAttempt';
import { DailyQuizQuestion } from '@/lib/models/DailyQuizQuestion';
import { Question } from '@/lib/models/Question';
import { finalizeRbiAttempt } from '@/lib/services/rbi-attempt-service';

export const dynamic = 'force-dynamic';

/**
 * GET /api/rbi/attempts/[attemptId]
 * NEVER leaks correctAnswer or explanation during an active examination!
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { attemptId: string } }
) {
  try {
    const guard = await requireExamApiAccess(request, 'RBI');
    if (guard.response) return guard.response;
    const user = guard.user;
    const { attemptId } = params;

    await connectToDatabase();
    const attempt = (await QuizAttempt.findOne({ id: attemptId, userId: user.id, examCode: 'RBI' }).lean()) as any;
    if (!attempt) return NextResponse.json({ error: 'RBI attempt not found' }, { status: 404 });

    const resultPath = `/rbi/quiz/${attempt.id}/result`;
    if (attempt.status !== 'IN_PROGRESS') {
      return NextResponse.json({ attemptId: attempt.id, status: attempt.status, redirectToResult: resultPath });
    }

    const nowMs = Date.now();
    if (!attempt.isUntimed && nowMs >= new Date(attempt.expiresAt).getTime()) {
      await finalizeRbiAttempt({ attemptId: attempt.id, userId: user.id, autoSubmitted: true });
      return NextResponse.json({ attemptId: attempt.id, status: 'AUTO_SUBMITTED', redirectToResult: resultPath });
    }

    let orderedIds: { order: number; questionId: string }[] = [];
    const links = (await DailyQuizQuestion.find({ dailyQuizId: attempt.dailyQuizId, examCode: 'RBI' })
      .sort({ order: 1 })
      .lean()) as any[];
    if (links.length > 0) {
      orderedIds = links.map((l) => ({ order: l.order, questionId: l.questionId }));
    } else if (Array.isArray(attempt.quizConfigMeta?.questionIds)) {
      orderedIds = attempt.quizConfigMeta.questionIds.map((qid: string, idx: number) => ({ order: idx + 1, questionId: qid }));
    }

    const qIds = orderedIds.map((o) => o.questionId);
    const questions = (await Question.find({ id: { $in: qIds }, examCode: 'RBI' })
      .select('id subjectCode subjectName topic difficulty text options')
      .lean()) as any[];
    const qById = new Map<string, any>(questions.map((q) => [q.id, q]));

    const ordered = orderedIds
      .map((l) => {
        const q = qById.get(l.questionId);
        if (!q) return null;
        return {
          number: l.order,
          id: q.id,
          subjectCode: q.subjectCode,
          subjectName: q.subjectName,
          topic: q.topic,
          difficulty: q.difficulty,
          text: q.text,
          options: q.options || [],
        };
      })
      .filter(Boolean);

    if (ordered.length === 0) {
      return NextResponse.json({ error: 'Quiz questions no longer exist.' }, { status: 410 });
    }

    const draftAnswers =
      attempt.draftAnswers instanceof Map ? Object.fromEntries(attempt.draftAnswers) : attempt.draftAnswers || {};
    const timeSpentByQuestion =
      attempt.timeSpentByQuestion instanceof Map
        ? Object.fromEntries(attempt.timeSpentByQuestion)
        : attempt.timeSpentByQuestion || {};

    return NextResponse.json({
      attemptId: attempt.id,
      paperCode: attempt.paperCode,
      quizTitle: attempt.quizTitle,
      quizDate: attempt.quizDate,
      isUntimed: Boolean(attempt.isUntimed),
      negativeMarkRate: typeof attempt.negativeMarkRate === 'number' ? attempt.negativeMarkRate : 0.3333,
      expiresAt: attempt.expiresAt,
      serverNow: new Date(nowMs).toISOString(),
      durationMinutes: attempt.durationMinutes,
      totalQuestions: ordered.length,
      draftAnswers,
      timeSpentByQuestion,
      markedQuestionNumbers: attempt.markedQuestionNumbers || [],
      visitedQuestionNumbers: attempt.visitedQuestionNumbers || [1],
      questions: ordered,
    });
  } catch (err: any) {
    console.error('RBI attempt GET error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load RBI attempt' }, { status: 500 });
  }
}
