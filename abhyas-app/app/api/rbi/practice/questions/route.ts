import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { Question } from '@/lib/models/Question';
import { QuizAnswer } from '@/lib/models/QuizAnswer';
import { Bookmark } from '@/lib/models/Bookmark';
import { PracticeHistory } from '@/lib/models/PracticeHistory';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'RBI');
    if (guard.response) return guard.response;
    const user = guard.user;

    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const mode = (searchParams.get('mode') || 'history').toLowerCase();
    const rawSolvedStatus = (searchParams.get('solvedStatus') || '').toLowerCase();
    const subject = (searchParams.get('subject') || '').toUpperCase();
    const topic = searchParams.get('topic') || '';
    const difficulty = (searchParams.get('difficulty') || '').toLowerCase();
    const sourceFilter = (searchParams.get('source') || '').toLowerCase();
    const page = Math.max(1, Number(searchParams.get('page') || 1));
    const limit = Math.min(50, Math.max(5, Number(searchParams.get('limit') || 20)));

    const [quizAnswers, bookmarks, practiceRows] = await Promise.all([
      QuizAnswer.find({ userId: user.id, examCode: 'RBI' }).sort({ answeredAt: -1 }).select('questionId selectedAnswer isCorrect isAttempted answeredAt').lean() as any,
      Bookmark.find({ userId: user.id, examCode: 'RBI' }).select('questionId').lean() as any,
      PracticeHistory.find({ userId: user.id, examCode: 'RBI' }).sort({ practicedAt: -1 }).select('questionId selectedAnswer isCorrect practicedAt').lean() as any,
    ]);

    const solvedAtMap = new Map<string, string>();
    const wrongIds = new Set<string>();
    for (const a of quizAnswers) {
      if (a.isAttempted && a.isCorrect && !solvedAtMap.has(a.questionId)) solvedAtMap.set(a.questionId, a.answeredAt);
      else if (a.isAttempted && !a.isCorrect) wrongIds.add(a.questionId);
    }
    for (const p of practiceRows) {
      if (p.isCorrect && !solvedAtMap.has(p.questionId)) solvedAtMap.set(p.questionId, p.practicedAt);
      else if (!p.isCorrect) wrongIds.add(p.questionId);
    }

    const solvedIds = new Set<string>(solvedAtMap.keys());
    const bookmarkIds = new Set<string>(bookmarks.map((b: any) => b.questionId));
    const unresolvedWrong = new Set<string>(Array.from(wrongIds).filter((id) => !solvedIds.has(id)));

    const effectiveSolved: 'unsolved' | 'solved' | 'all' =
      rawSolvedStatus === 'unsolved' || rawSolvedStatus === 'solved' || rawSolvedStatus === 'all'
        ? rawSolvedStatus
        : mode === 'solved'
        ? 'solved'
        : mode === 'bookmarked'
        ? 'all'
        : 'unsolved';

    const query: Record<string, any> = { examCode: 'RBI', isPublished: true };
    if (subject && subject !== 'ALL') query.subjectCode = subject;
    if (topic && topic !== 'ALL') query.topic = { $regex: topic.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    if (['easy', 'medium', 'hard'].includes(difficulty)) query.difficulty = difficulty;
    if (sourceFilter === 'pyq') query.source = { $in: ['admin', 'legacy'] };

    if (mode === 'solved') query.id = { $in: Array.from(solvedIds) };
    else if (mode === 'incorrect') query.id = { $in: Array.from(effectiveSolved === 'all' ? wrongIds : unresolvedWrong) };
    else if (mode === 'bookmarked') {
      const bm = Array.from(bookmarkIds).filter((id) =>
        effectiveSolved === 'solved' ? solvedIds.has(id) : effectiveSolved === 'unsolved' ? !solvedIds.has(id) : true
      );
      query.id = { $in: bm };
    } else if (effectiveSolved === 'solved') query.id = { $in: Array.from(solvedIds) };
    else if (effectiveSolved === 'unsolved' && solvedIds.size > 0) query.id = { $nin: Array.from(solvedIds) };

    const total = await Question.countDocuments(query);
    const docs = (await Question.find(query)
      .sort({ generatedDate: -1, subjectCode: 1, createdAt: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select('id subjectCode subjectName topic difficulty text options correctAnswer explanation source generatedDate')
      .lean()) as any[];

    return NextResponse.json({
      mode,
      solvedStatus: effectiveSolved,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      questions: docs.map((q) => ({
        ...q,
        isBookmarked: bookmarkIds.has(q.id),
        isSolved: solvedIds.has(q.id),
      })),
    });
  } catch (err: any) {
    console.error('RBI practice questions GET error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load questions' }, { status: 500 });
  }
}
