import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { RbiEssaySubmission } from '@/lib/models/RbiEssaySubmission';
import { countWords } from '@/lib/services/rbi-essay-evaluator';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: { submissionId: string } }
) {
  const guard = await requireExamApiAccess(request, 'RBI');
  if (guard.response) return guard.response;
  const user = guard.user;

  await connectToDatabase();
  const doc = await RbiEssaySubmission.findOne({ id: params.submissionId, userId: user.id, examCode: 'RBI' }).lean();
  if (!doc) return NextResponse.json({ error: 'Essay session not found' }, { status: 404 });
  return NextResponse.json({ submission: doc, serverNow: new Date().toISOString() });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { submissionId: string } }
) {
  try {
    const guard = await requireExamApiAccess(request, 'RBI');
    if (guard.response) return guard.response;
    const user = guard.user;

    const body = await request.json();
    const responses: Record<string, string> = body?.responses || {};

    await connectToDatabase();
    const doc = await RbiEssaySubmission.findOne({ id: params.submissionId, userId: user.id, examCode: 'RBI' });
    if (!doc) return NextResponse.json({ error: 'Essay session not found' }, { status: 404 });
    if (doc.status !== 'IN_PROGRESS') {
      return NextResponse.json({ error: 'Submission already finalized' }, { status: 409 });
    }

    for (const task of doc.tasks) {
      const key = String(task.taskIndex);
      if (typeof responses[key] === 'string') {
        const clean = responses[key].slice(0, 12000);
        task.responseText = clean;
        task.wordCount = countWords(clean);
      }
    }
    doc.lastSavedAt = new Date().toISOString();
    await doc.save();

    return NextResponse.json({ success: true, savedAt: doc.lastSavedAt });
  } catch (err: any) {
    console.error('RBI essay save error:', err);
    return NextResponse.json({ error: err.message || 'Autosave failed' }, { status: 500 });
  }
}
