import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { QuizAttempt } from '@/lib/models/QuizAttempt';
import { DailyQuizQuestion } from '@/lib/models/DailyQuizQuestion';
import { Question } from '@/lib/models/Question';
import { finalizeTreAttempt } from '@/lib/services/tre-attempt-service';

export const dynamic = 'force-dynamic';

/**
 * GET /api/tre/attempts/[attemptId]
 * Returns ordered bilingual (English + Hindi) questions WITHOUT leaking answers or explanations.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ attemptId: string }> }
) {
  try {
    const guard = await requireExamApiAccess(request, 'TRE');
    if (guard.response) return guard.response;
    const user = guard.user;

    const { attemptId } = await params;
    await connectToDatabase();

    const attempt = (await QuizAttempt.findOne({ id: attemptId, userId: user.id, examCode: 'TRE' }).lean()) as any;
    if (!attempt) {
      return NextResponse.json({ error: 'Quiz attempt not found' }, { status: 404 });
    }

    if (attempt.status !== 'IN_PROGRESS') {
      return NextResponse.json({
        attemptId: attempt.id,
        status: attempt.status,
        redirectToResult: `/tre/quiz/${attempt.id}/result`,
      });
    }

    const nowMs = Date.now();
    const expiresMs = new Date(attempt.expiresAt).getTime();
    if (nowMs >= expiresMs) {
      await finalizeTreAttempt({
        attemptId: attempt.id,
        userId: user.id,
        autoSubmitted: true,
      });
      return NextResponse.json({
        attemptId: attempt.id,
        status: 'AUTO_SUBMITTED',
        autoSubmitted: true,
        redirectToResult: `/tre/quiz/${attempt.id}/result`,
      });
    }

    const links = (await DailyQuizQuestion.find({ dailyQuizId: attempt.dailyQuizId, examCode: 'TRE' })
      .sort({ order: 1 })
      .lean()) as any[];

    const qIds = links.map((l) => l.questionId);
    const questions = (await Question.find({ id: { $in: qIds }, examCode: 'TRE' })
      .select('id subjectCode subjectName topic difficulty text options textHi optionsHi')
      .lean()) as any[];
    const qById = new Map<string, any>(questions.map((q) => [q.id, q]));

    const orderedQuestions = links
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
          textHi: q.textHi || '',
          optionsHi: q.optionsHi || [],
        };
      })
      .filter(Boolean);

    if (orderedQuestions.length === 0) {
      return NextResponse.json(
        { error: 'This quiz attempt refers to an older replaced quiz. Please return to Daily Quiz and start a fresh attempt.' },
        { status: 410 }
      );
    }

    const draftAnswers: Record<string, string> =
      attempt.draftAnswers instanceof Map
        ? Object.fromEntries(attempt.draftAnswers)
        : attempt.draftAnswers && typeof attempt.draftAnswers === 'object'
        ? attempt.draftAnswers
        : {};

    return NextResponse.json({
      attemptId: attempt.id,
      quizTitle: attempt.quizTitle,
      quizDate: attempt.quizDate,
      mode: attempt.mode,
      status: attempt.status,
      startedAt: attempt.startedAt,
      expiresAt: attempt.expiresAt,
      serverNow: new Date(nowMs).toISOString(),
      durationMinutes: attempt.durationMinutes,
      totalQuestions: orderedQuestions.length,
      draftAnswers,
      markedQuestionNumbers: attempt.markedQuestionNumbers || [],
      visitedQuestionNumbers: attempt.visitedQuestionNumbers || [1],
      questions: orderedQuestions,
    });
  } catch (err: any) {
    console.error('TRE attempt GET error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load attempt' }, { status: 500 });
  }
}
