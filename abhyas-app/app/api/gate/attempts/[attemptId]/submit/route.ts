import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import { finalizeGateAttempt } from '@/lib/services/gate-attempt-service';
import { getExamStreak } from '@/lib/db/streak-store';

export const dynamic = 'force-dynamic';

/**
 * POST /api/gate/attempts/[attemptId]/submit
 * Transaction-safe manual or auto-submission of a GATE Daily Streak Quiz attempt.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ attemptId: string }> }
) {
  try {
    const guard = await requireExamApiAccess(request, 'GATE');
    if (guard.response) return guard.response;
    const user = guard.user;

    const { attemptId } = await params;
    let body: any = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const result = await finalizeGateAttempt({
      attemptId,
      userId: user.id,
      incomingAnswers: body?.answers,
      markedQuestionNumbers: body?.markedQuestionNumbers,
      autoSubmitted: Boolean(body?.autoSubmitted),
    });

    const streak = await getExamStreak(user.id, 'GATE');

    return NextResponse.json({
      success: true,
      attemptId,
      status: result.attempt.status,
      score: result.attempt.score,
      percentage: result.attempt.percentage,
      correctCount: result.attempt.correctCount,
      incorrectCount: result.attempt.incorrectCount,
      unansweredCount: result.attempt.unansweredCount,
      totalQuestions: result.attempt.totalQuestions,
      streakUpdated: result.streakUpdated,
      alreadyFinalized: result.alreadyFinalized,
      streak,
      redirectToResult: `/gate/quiz/${attemptId}/result`,
    });
  } catch (err: any) {
    console.error('GATE attempt submit error:', err);
    const status = err?.message === 'Attempt not found' ? 404 : 500;
    return NextResponse.json({ error: err.message || 'Submission failed' }, { status });
  }
}
