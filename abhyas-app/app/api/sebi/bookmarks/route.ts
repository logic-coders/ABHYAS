import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { Bookmark } from '@/lib/models/Bookmark';
import { Question } from '@/lib/models/Question';

export const dynamic = 'force-dynamic';

/**
 * POST /api/sebi/bookmarks
 */
export async function POST(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'SEBI');
    if (guard.response) return guard.response;
    const user = guard.user;

    const body = await request.json();
    const { questionId, action = 'toggle', note = '' } = body || {};
    if (!questionId || typeof questionId !== 'string') {
      return NextResponse.json({ error: 'questionId is required' }, { status: 400 });
    }

    await connectToDatabase();
    const q = (await Question.findOne({ id: questionId, examCode: 'SEBI', isPublished: true })
      .select('id paperCode')
      .lean()) as any;
    if (!q) return NextResponse.json({ error: 'SEBI IT question not found' }, { status: 404 });

    const paperCode = q.paperCode === 'SEBI_P2_P2' ? 'SEBI_P2_P2' : 'SEBI_P1_P2';
    const existing = await Bookmark.findOne({ userId: user.id, examCode: 'SEBI', questionId });

    if (action === 'remove' || (action === 'toggle' && existing)) {
      if (existing) await Bookmark.deleteOne({ _id: existing._id });
      return NextResponse.json({ bookmarked: false, questionId, paperCode });
    }

    if (!existing) {
      await Bookmark.create({
        id: uuidv4(),
        userId: user.id,
        examCode: 'SEBI',
        paperCode,
        questionId,
        note: String(note || '').slice(0, 400),
        createdAt: new Date().toISOString(),
      });
    }

    return NextResponse.json({ bookmarked: true, questionId, paperCode });
  } catch (err: any) {
    console.error('SEBI bookmark POST error:', err);
    return NextResponse.json({ error: err.message || 'Bookmark failed' }, { status: 500 });
  }
}
