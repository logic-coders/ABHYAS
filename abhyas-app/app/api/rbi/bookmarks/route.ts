import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { Bookmark } from '@/lib/models/Bookmark';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'RBI');
    if (guard.response) return guard.response;
    const user = guard.user;

    const { questionId } = await request.json();
    if (!questionId || typeof questionId !== 'string') {
      return NextResponse.json({ error: 'questionId required' }, { status: 400 });
    }

    await connectToDatabase();
    const existing = await Bookmark.findOne({ userId: user.id, examCode: 'RBI', questionId });
    if (existing) {
      await Bookmark.deleteOne({ id: existing.id });
      return NextResponse.json({ bookmarked: false });
    }

    await Bookmark.create({
      id: uuidv4(),
      userId: user.id,
      examCode: 'RBI',
      paperCode: 'RBI_OBJ',
      questionId,
      createdAt: new Date().toISOString(),
    });
    return NextResponse.json({ bookmarked: true });
  } catch (err: any) {
    console.error('RBI bookmark toggle error:', err);
    return NextResponse.json({ error: err.message || 'Bookmark failed' }, { status: 500 });
  }
}
