import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import { finalizeSebiAttempt } from '@/lib/services/sebi-attempt-service';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * POST /api/sebi/attempts/[attemptId]/submit
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { attemptId: string } }
) {
  try {
    const guard = await requireExamApiAccess(request, 'SEBI');
    if (guard.response) return guard.response;
    const user = guard.user;
    const { attemptId } = params;

    let body: any = {};
    try { body = await request.json(); } catch { body = {}; }

    const result = await finalizeSebiAttempt({
      attemptId,
      userId: user.id,
      incomingAnswers: body?.answers,
      incomingTimeSpent: body?.timeSpentByQuestion,
      incomingLanguages: body?.codingLanguages,
      markedQuestionNumbers: body?.markedQuestionNumbers,
      autoSubmitted: Boolean(body?.autoSubmitted),
    });

    const paperCode = result.attempt.paperCode === 'SEBI_P2_P2' ? 'SEBI_P2_P2' : 'SEBI_P1_P2';
    const redirectToResult =
      paperCode === 'SEBI_P2_P2'
        ? `/sebi/phase2/${attemptId}/result`
        : `/sebi/phase1/${attemptId}/result`;

    return NextResponse.json({
      success: true,
      attemptId,
      paperCode,
      status: result.attempt.status,
      score: result.attempt.score,
      maxScore: result.attempt.maxScore || 100,
      negativeMarks: result.attempt.negativeMarks || 0,
      percentage: result.attempt.percentage,
      correctCount: result.attempt.correctCount,
      incorrectCount: result.attempt.incorrectCount,
      unansweredCount: result.attempt.unansweredCount,
      totalQuestions: result.attempt.totalQuestions,
      streakUpdated: result.streakUpdated,
      alreadyFinalized: result.alreadyFinalized,
      redirectToResult,
    });
  } catch (err: any) {
    console.error('SEBI attempt submit error:', err);
    const status = err?.message === 'Attempt not found' ? 404 : 500;
    return NextResponse.json({ error: err.message || 'Submission failed' }, { status });
  }
}
