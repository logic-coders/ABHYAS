import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { SebiLearningProgress } from '@/lib/models/SebiLearningProgress';

export const dynamic = 'force-dynamic';

/**
 * GET /api/sebi/learn/progress
 */
export async function GET(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'SEBI');
    if (guard.response) return guard.response;
    const user = guard.user;

    await connectToDatabase();
    const doc = (await SebiLearningProgress.findOne({ userId: user.id, examCode: 'SEBI' }).lean()) as any;
    return NextResponse.json({
      p1CompletedTopics: doc?.p1CompletedTopics || [],
      p2CompletedTopics: doc?.p2CompletedTopics || [],
      engCompletedLessons: doc?.engCompletedLessons || [],
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load progress' }, { status: 500 });
  }
}

/**
 * POST /api/sebi/learn/progress
 * Body: { module: 'p1' | 'p2' | 'eng', slug: string, completed?: boolean }
 */
export async function POST(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'SEBI');
    if (guard.response) return guard.response;
    const user = guard.user;

    const body = await request.json();
    const mod = body?.module;
    const slug = String(body?.slug || '').trim().slice(0, 120);
    if (!['p1', 'p2', 'eng'].includes(mod) || !slug) {
      return NextResponse.json({ error: 'Valid module (p1|p2|eng) and slug required' }, { status: 400 });
    }

    const field =
      mod === 'p1' ? 'p1CompletedTopics' : mod === 'p2' ? 'p2CompletedTopics' : 'engCompletedLessons';

    await connectToDatabase();
    const existing = (await SebiLearningProgress.findOne({ userId: user.id, examCode: 'SEBI' }).lean()) as any;
    const currentList: string[] = Array.isArray(existing?.[field]) ? existing[field] : [];
    const wantCompleted = typeof body?.completed === 'boolean' ? body.completed : !currentList.includes(slug);

    const nowIso = new Date().toISOString();
    if (!existing) {
      await SebiLearningProgress.create({
        id: uuidv4(),
        userId: user.id,
        examCode: 'SEBI',
        p1CompletedTopics: mod === 'p1' && wantCompleted ? [slug] : [],
        p2CompletedTopics: mod === 'p2' && wantCompleted ? [slug] : [],
        engCompletedLessons: mod === 'eng' && wantCompleted ? [slug] : [],
        updatedAt: nowIso,
      });
    } else if (wantCompleted) {
      await SebiLearningProgress.updateOne(
        { userId: user.id, examCode: 'SEBI' },
        { $addToSet: { [field]: slug }, $set: { updatedAt: nowIso } }
      );
    } else {
      await SebiLearningProgress.updateOne(
        { userId: user.id, examCode: 'SEBI' },
        { $pull: { [field]: slug }, $set: { updatedAt: nowIso } }
      );
    }

    const updated = (await SebiLearningProgress.findOne({ userId: user.id, examCode: 'SEBI' }).lean()) as any;
    return NextResponse.json({
      success: true,
      p1CompletedTopics: updated?.p1CompletedTopics || [],
      p2CompletedTopics: updated?.p2CompletedTopics || [],
      engCompletedLessons: updated?.engCompletedLessons || [],
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update progress' }, { status: 500 });
  }
}
