import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { Bookmark } from '@/lib/models/Bookmark';

export const dynamic = 'force-dynamic';

/**
 * DELETE /api/gate/bookmarks/[questionId]
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ questionId: string }> }
) {
  try {
    const guard = await requireExamApiAccess(request, 'GATE');
    if (guard.response) return guard.response;
    const user = guard.user;

    const { questionId } = await params;
    await connectToDatabase();
    await Bookmark.deleteOne({ userId: user.id, examCode: 'GATE', questionId });
    return NextResponse.json({ bookmarked: false, questionId });
  } catch (err: any) {
    console.error('GATE bookmark DELETE error:', err);
    return NextResponse.json({ error: err.message || 'Failed to delete bookmark' }, { status: 500 });
  }
}
