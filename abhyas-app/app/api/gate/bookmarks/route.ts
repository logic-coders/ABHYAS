import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { Bookmark } from '@/lib/models/Bookmark';
import { Question } from '@/lib/models/Question';

export const dynamic = 'force-dynamic';

/**
 * POST /api/gate/bookmarks
 * Toggles or saves a bookmark strictly for a published GATE question.
 * Body: { questionId, action?: 'toggle' | 'add' | 'remove', note?: string }
 */
export async function POST(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'GATE');
    if (guard.response) return guard.response;
    const user = guard.user;

    const body = await request.json();
    const { questionId, action = 'toggle', note = '' } = body || {};

    if (!questionId || typeof questionId !== 'string') {
      return NextResponse.json({ error: 'questionId is required' }, { status: 400 });
    }

    await connectToDatabase();
    const q = await Question.findOne({ id: questionId, examCode: 'GATE', isPublished: true }).select('id').lean();
    if (!q) {
      return NextResponse.json({ error: 'GATE question not found' }, { status: 404 });
    }

    const existing = await Bookmark.findOne({ userId: user.id, examCode: 'GATE', questionId });

    if (action === 'remove' || (action === 'toggle' && existing)) {
      if (existing) await Bookmark.deleteOne({ _id: existing._id });
      return NextResponse.json({ bookmarked: false, questionId });
    }

    if (!existing) {
      await Bookmark.create({
        id: uuidv4(),
        userId: user.id,
        examCode: 'GATE',
        questionId,
        note: String(note || '').slice(0, 400),
        createdAt: new Date().toISOString(),
      });
    } else if (typeof note === 'string') {
      existing.note = note.slice(0, 400);
      await existing.save();
    }

    return NextResponse.json({ bookmarked: true, questionId });
  } catch (err: any) {
    console.error('GATE bookmark POST error:', err);
    return NextResponse.json({ error: err.message || 'Bookmark failed' }, { status: 500 });
  }
}
