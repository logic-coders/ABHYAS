import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { RbiLearningProgress } from '@/lib/models/RbiLearningProgress';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const guard = await requireExamApiAccess(request, 'RBI');
  if (guard.response) return guard.response;
  const user = guard.user;

  await connectToDatabase();
  const doc = (await RbiLearningProgress.findOne({ userId: user.id, examCode: 'RBI' }).lean()) as any;
  return NextResponse.json({
    completedTopicSlugs: doc?.completedTopicSlugs || [],
    completedGaRevisions: doc?.completedGaRevisions || [],
    completedEssayLevels: doc?.completedEssayLevels || [],
    completedRoutineDays: doc?.completedRoutineDays || [],
  });
}

export async function POST(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'RBI');
    if (guard.response) return guard.response;
    const user = guard.user;

    const body = await request.json();
    const { type, value } = body || {};
    if (!type || value === undefined || value === null) {
      return NextResponse.json({ error: 'type and value are required' }, { status: 400 });
    }

    await connectToDatabase();
    let doc = await RbiLearningProgress.findOne({ userId: user.id, examCode: 'RBI' });
    if (!doc) {
      doc = await RbiLearningProgress.create({
        id: uuidv4(),
        userId: user.id,
        examCode: 'RBI',
        completedTopicSlugs: [],
        completedGaRevisions: [],
        completedEssayLevels: [],
        completedRoutineDays: [],
        updatedAt: new Date().toISOString(),
      });
    }

    const fieldMap: Record<string, string> = {
      topic: 'completedTopicSlugs',
      ga: 'completedGaRevisions',
      essayLevel: 'completedEssayLevels',
      routineDay: 'completedRoutineDays',
    };
    const field = fieldMap[type];
    if (!field) return NextResponse.json({ error: 'Invalid progress type' }, { status: 400 });

    const arr: any[] = [...((doc as any)[field] || [])];
    const cleanVal = type === 'essayLevel' || type === 'routineDay' ? Number(value) : String(value);
    const idx = arr.indexOf(cleanVal);
    if (idx === -1) arr.push(cleanVal);
    else arr.splice(idx, 1);

    (doc as any)[field] = arr;
    doc.updatedAt = new Date().toISOString();
    await doc.save();

    return NextResponse.json({
      completedTopicSlugs: doc.completedTopicSlugs,
      completedGaRevisions: doc.completedGaRevisions,
      completedEssayLevels: doc.completedEssayLevels,
      completedRoutineDays: doc.completedRoutineDays,
    });
  } catch (err: any) {
    console.error('RBI learn progress POST error:', err);
    return NextResponse.json({ error: err.message || 'Progress update failed' }, { status: 500 });
  }
}
