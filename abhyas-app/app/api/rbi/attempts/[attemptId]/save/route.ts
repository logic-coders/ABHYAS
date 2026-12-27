import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { QuizAttempt } from '@/lib/models/QuizAttempt';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: NextRequest,
  { params }: { params: { attemptId: string } }
) {
  try {
    const guard = await requireExamApiAccess(request, 'RBI');
    if (guard.response) return guard.response;
    const user = guard.user;
    const { attemptId } = params;

    const body = await request.json();
    const { answers, timeSpentByQuestion, markedQuestionNumbers, visitedQuestionNumbers } = body || {};

    await connectToDatabase();
    const attempt = await QuizAttempt.findOne({ id: attemptId, userId: user.id, examCode: 'RBI' });
    if (!attempt) return NextResponse.json({ error: 'Attempt not found' }, { status: 404 });
    if (attempt.status !== 'IN_PROGRESS') {
      return NextResponse.json({ error: 'Already submitted', status: attempt.status }, { status: 409 });
    }

    const updateSet: Record<string, any> = {};
    if (answers && typeof answers === 'object') {
      const cleanMap = new Map<string, string>();
      for (const [k, v] of Object.entries(answers)) {
        if (v !== null && v !== undefined && String(v).trim() !== '') {
          cleanMap.set(String(k), String(v).slice(0, 4));
        }
      }
      updateSet.draftAnswers = cleanMap;
      updateSet.attemptedCount = cleanMap.size;
      updateSet.unansweredCount = Math.max(0, attempt.totalQuestions - cleanMap.size);
    }

    if (timeSpentByQuestion && typeof timeSpentByQuestion === 'object') {
      const tm = new Map<string, number>();
      for (const [k, v] of Object.entries(timeSpentByQuestion)) {
        const n = Number(v);
        if (Number.isFinite(n) && n >= 0) tm.set(String(k), Math.round(Math.min(n, 7200)));
      }
      updateSet.timeSpentByQuestion = tm;
    }

    if (Array.isArray(markedQuestionNumbers)) {
      const cleanMarked = Array.from(new Set(markedQuestionNumbers.map(Number).filter(Number.isFinite)));
      updateSet.markedQuestionNumbers = cleanMarked;
      updateSet.markedForReviewCount = cleanMarked.length;
    }

    if (Array.isArray(visitedQuestionNumbers)) {
      updateSet.visitedQuestionNumbers = Array.from(new Set(visitedQuestionNumbers.map(Number).filter(Number.isFinite)));
    }

    if (Object.keys(updateSet).length > 0) {
      await QuizAttempt.updateOne({ id: attemptId, userId: user.id, examCode: 'RBI' }, { $set: updateSet });
    }

    return NextResponse.json({ success: true, savedAt: new Date().toISOString() });
  } catch (err: any) {
    console.error('RBI attempt save error:', err);
    return NextResponse.json({ error: err.message || 'Save failed' }, { status: 500 });
  }
}
