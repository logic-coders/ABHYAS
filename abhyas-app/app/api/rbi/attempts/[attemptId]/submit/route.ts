import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import { finalizeRbiAttempt } from '@/lib/services/rbi-attempt-service';

export const dynamic = 'force-dynamic';

export async function POST(
  request: NextRequest,
  { params }: { params: { attemptId: string } }
) {
  try {
    const guard = await requireExamApiAccess(request, 'RBI');
    if (guard.response) return guard.response;
    const user = guard.user;
    const { attemptId } = params;

    let body: any = {};
    try { body = await request.json(); } catch { body = {}; }

    const result = await finalizeRbiAttempt({
      attemptId,
      userId: user.id,
      incomingAnswers: body?.answers,
      incomingTimeSpent: body?.timeSpentByQuestion,
      markedQuestionNumbers: body?.markedQuestionNumbers,
      autoSubmitted: Boolean(body?.autoSubmitted),
    });

    return NextResponse.json({
      success: true,
      attemptId,
      redirectToResult: `/rbi/quiz/${attemptId}/result`,
      score: result.attempt.score,
      maxScore: result.attempt.maxScore,
      percentage: result.attempt.percentage,
    });
  } catch (err: any) {
    console.error('RBI submit error:', err);
    const status = err?.message === 'RBI attempt not found' ? 404 : 500;
    return NextResponse.json({ error: err.message || 'Submit failed' }, { status });
  }
}
