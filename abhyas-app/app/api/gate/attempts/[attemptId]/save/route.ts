import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { QuizAttempt } from '@/lib/models/QuizAttempt';

export const dynamic = 'force-dynamic';

/**
 * PATCH /api/gate/attempts/[attemptId]/save
 * Persists draft answers, marked-for-review list, and visited question numbers server-side
 * without affecting the holistic timer or finalizing the attempt.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ attemptId: string }> }
) {
  try {
    const guard = await requireExamApiAccess(request, 'GATE');
    if (guard.response) return guard.response;
    const user = guard.user;

    const { attemptId } = await params;
    const body = await request.json();
    const { answers, markedQuestionNumbers, visitedQuestionNumbers } = body || {};

    await connectToDatabase();
    const attempt = await QuizAttempt.findOne({ id: attemptId, userId: user.id, examCode: 'GATE' });
    if (!attempt) {
      return NextResponse.json({ error: 'Attempt not found' }, { status: 404 });
    }
    if (attempt.status !== 'IN_PROGRESS') {
      return NextResponse.json({ error: 'Attempt already submitted', status: attempt.status }, { status: 409 });
    }

    const updateSet: Record<string, any> = {};

    if (answers && typeof answers === 'object') {
      const cleanMap = new Map<string, string>();
      for (const [k, v] of Object.entries(answers)) {
        if (v !== null && v !== undefined && String(v).trim() !== '') {
          cleanMap.set(String(k), String(v).trim().slice(0, 40));
        }
      }
      updateSet.draftAnswers = cleanMap;
      updateSet.attemptedCount = cleanMap.size;
      updateSet.unansweredCount = Math.max(0, attempt.totalQuestions - cleanMap.size);
    }

    if (Array.isArray(markedQuestionNumbers)) {
      const cleanMarked = Array.from(new Set(markedQuestionNumbers.map(Number).filter(Number.isFinite)));
      updateSet.markedQuestionNumbers = cleanMarked;
      updateSet.markedForReviewCount = cleanMarked.length;
    }

    if (Array.isArray(visitedQuestionNumbers)) {
      updateSet.visitedQuestionNumbers = Array.from(
        new Set(visitedQuestionNumbers.map(Number).filter(Number.isFinite))
      );
    }

    if (Object.keys(updateSet).length > 0) {
      await QuizAttempt.updateOne({ id: attemptId, userId: user.id, examCode: 'GATE' }, { $set: updateSet });
    }

    return NextResponse.json({ success: true, savedAt: new Date().toISOString() });
  } catch (err: any) {
    console.error('GATE attempt save error:', err);
    return NextResponse.json({ error: err.message || 'Failed to save progress' }, { status: 500 });
  }
}
