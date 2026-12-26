import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { Bookmark } from '@/lib/models/Bookmark';

export const dynamic = 'force-dynamic';

/**
 * DELETE /api/sebi/bookmarks/[questionId]
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: { questionId: string } }
) {
  try {
    const guard = await requireExamApiAccess(request, 'SEBI');
    if (guard.response) return guard.response;
    const user = guard.user;

    await connectToDatabase();
    await Bookmark.deleteOne({ userId: user.id, examCode: 'SEBI', questionId: params.questionId });
    return NextResponse.json({ bookmarked: false, questionId: params.questionId });
  } catch (err: any) {
    console.error('SEBI bookmark DELETE error:', err);
    return NextResponse.json({ error: err.message || 'Failed to delete bookmark' }, { status: 500 });
  }
}
