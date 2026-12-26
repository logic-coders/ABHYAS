import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { Question } from '@/lib/models/Question';
import { QuizAnswer } from '@/lib/models/QuizAnswer';
import { Bookmark } from '@/lib/models/Bookmark';
import { DailyQuiz } from '@/lib/models/DailyQuiz';
import { PracticeHistory } from '@/lib/models/PracticeHistory';
import { isValidSebiPaperCode, SebiPaperCode } from '@/lib/types';

export const dynamic = 'force-dynamic';

/**
 * GET /api/sebi/practice/questions?paper=SEBI_P1_P2|SEBI_P2_P2&mode=...&solvedStatus=...
 * Strictly isolates Phase I Paper 2 and Phase II Paper 2 question banks!
 */
export async function GET(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'SEBI');
    if (guard.response) return guard.response;
    const user = guard.user;

    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const rawPaper = (searchParams.get('paper') || 'SEBI_P1_P2').toUpperCase();
    const paperCode: SebiPaperCode = isValidSebiPaperCode(rawPaper) ? rawPaper : 'SEBI_P1_P2';

    const mode = (searchParams.get('mode') || 'history').toLowerCase();
    const rawSolvedStatus = (searchParams.get('solvedStatus') || '').toLowerCase();
    const date = searchParams.get('date') || '';
    const subject = (searchParams.get('subject') || '').toUpperCase();
    const difficulty = (searchParams.get('difficulty') || '').toLowerCase();
    const tier = (searchParams.get('tier') || '').toUpperCase();
    const page = Math.max(1, Number(searchParams.get('page') || 1));
    const limit = Math.min(50, Math.max(5, Number(searchParams.get('limit') || 20)));

    const [quizAnswers, bookmarks, practiceRows, publishedQuizzes] = await Promise.all([
      QuizAnswer.find({ userId: user.id, examCode: 'SEBI', paperCode })
        .sort({ answeredAt: -1 })
        .select('questionId selectedAnswer isCorrect isAttempted quizDate answeredAt marksAwarded maxMarks')
        .lean() as any,
      Bookmark.find({ userId: user.id, examCode: 'SEBI', paperCode })
        .select('questionId createdAt')
        .lean() as any,
      PracticeHistory.find({ userId: user.id, examCode: 'SEBI', paperCode })
        .sort({ practicedAt: -1 })
        .select('questionId selectedAnswer isCorrect practicedAt marksAwarded maxMarks')
        .lean() as any,
      DailyQuiz.find({ examCode: 'SEBI', paperCode, status: 'PUBLISHED' })
        .sort({ quizDate: -1 })
        .select('quizDate title totalQuestions')
        .lean() as any,
    ]);

    const solvedAtMap = new Map<string, string>();
    const wrongIds = new Set<string>();
    const latestAnsMap = new Map<string, any>();

    for (const a of quizAnswers) {
      if (!latestAnsMap.has(a.questionId)) latestAnsMap.set(a.questionId, a);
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

    const effectiveSolvedStatus: 'unsolved' | 'solved' | 'all' =
      rawSolvedStatus === 'unsolved' || rawSolvedStatus === 'solved' || rawSolvedStatus === 'all'
        ? rawSolvedStatus
        : mode === 'solved'
        ? 'solved'
        : mode === 'bookmarked'
        ? 'all'
        : 'unsolved';

    const query: Record<string, any> = {
      examCode: 'SEBI',
      paperCode,
      isPublished: true,
    };

    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) query.generatedDate = date;
    if (subject && subject !== 'ALL') query.subjectCode = subject;
    if (['easy', 'medium', 'hard'].includes(difficulty)) query.difficulty = difficulty;
    if (paperCode === 'SEBI_P2_P2' && ['SIMPLE', 'MEDIUM', 'HIGH'].includes(tier)) {
      query['codingSpec.tier'] = tier;
    }

    if (mode === 'solved') {
      query.id = { $in: Array.from(solvedIds) };
    } else if (mode === 'incorrect') {
      const target = effectiveSolvedStatus === 'all' ? wrongIds : unresolvedWrong;
      query.id = { $in: Array.from(target) };
    } else if (mode === 'bookmarked') {
      const bmList = Array.from(bookmarkIds).filter((id) => {
        if (effectiveSolvedStatus === 'solved') return solvedIds.has(id);
        if (effectiveSolvedStatus === 'unsolved') return !solvedIds.has(id);
        return true;
      });
      query.id = { $in: bmList };
    } else {
      if (effectiveSolvedStatus === 'solved') query.id = { $in: Array.from(solvedIds) };
      else if (effectiveSolvedStatus === 'unsolved' && solvedIds.size > 0) query.id = { $nin: Array.from(solvedIds) };
    }

    const total = await Question.countDocuments(query);
    const docs = (await Question.find(query)
      .sort({ generatedDate: -1, subjectCode: 1, createdAt: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select('id paperCode subjectCode subjectName topic questionType difficulty text options correctAnswer explanation codingSpec generatedDate curriculumMeta')
      .lean()) as any[];

    return NextResponse.json({
      paperCode,
      mode,
      solvedStatus: effectiveSolvedStatus,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      solvedTotal: solvedIds.size,
      availableDates: publishedQuizzes.map((q: any) => ({
        date: q.quizDate,
        title: q.title,
        totalQuestions: q.totalQuestions,
      })),
      questions: docs.map((q) => ({
        id: q.id,
        paperCode: q.paperCode,
        subjectCode: q.subjectCode,
        subjectName: q.subjectName,
        topic: q.topic,
        questionType: q.questionType,
        difficulty: q.difficulty,
        text: q.text,
        options: q.options || [],
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
        codingSpec: q.questionType === 'CODING' ? q.codingSpec : null,
        generatedDate: q.generatedDate,
        curriculumMeta: q.curriculumMeta || null,
        isBookmarked: bookmarkIds.has(q.id),
        isSolved: solvedIds.has(q.id),
        solvedAt: solvedAtMap.get(q.id) || null,
        previousQuizAnswer: latestAnsMap.get(q.id) || null,
      })),
    });
  } catch (err: any) {
    console.error('SEBI practice questions GET error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load practice questions' }, { status: 500 });
  }
}
