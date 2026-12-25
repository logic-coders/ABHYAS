import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { Question } from '@/lib/models/Question';
import { QuizAnswer } from '@/lib/models/QuizAnswer';
import { Bookmark } from '@/lib/models/Bookmark';
import { DailyQuiz } from '@/lib/models/DailyQuiz';
import { PracticeHistory } from '@/lib/models/PracticeHistory';

export const dynamic = 'force-dynamic';

/**
 * GET /api/gate/practice/questions
 * Central Practice & Historical Quiz API strictly isolated to GATE.
 * Query params:
 *  - mode: 'history' | 'subject' | 'incorrect' | 'solved' | 'bookmarked' (default 'history')
 *  - solvedStatus: 'unsolved' | 'solved' | 'all' (defaults to 'unsolved' for history/subject so solved Qs do not repeat!)
 *  - date: YYYY-MM-DD
 *  - subject: subjectCode (e.g. 'OS', 'ALGO', ...)
 *  - difficulty: 'easy' | 'medium' | 'hard'
 *  - type: 'MCQ' | 'NAT'
 *  - page, limit
 */
export async function GET(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'GATE');
    if (guard.response) return guard.response;
    const user = guard.user;

    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const mode = (searchParams.get('mode') || 'history').toLowerCase();
    const rawSolvedStatus = (searchParams.get('solvedStatus') || '').toLowerCase();
    const date = searchParams.get('date') || '';
    const subject = (searchParams.get('subject') || '').toUpperCase();
    const difficulty = (searchParams.get('difficulty') || '').toLowerCase();
    const qType = (searchParams.get('type') || '').toUpperCase();
    const page = Math.max(1, Number(searchParams.get('page') || 1));
    const limit = Math.min(80, Math.max(5, Number(searchParams.get('limit') || 20)));

    // Fetch candidate's quiz answers, bookmarks, practice attempts, and published quiz dates
    const [quizAnswers, bookmarks, practiceRows, publishedQuizzes] = await Promise.all([
      QuizAnswer.find({ userId: user.id, examCode: 'GATE' })
        .sort({ answeredAt: -1 })
        .select('questionId selectedAnswer isCorrect isAttempted quizDate answeredAt')
        .lean() as any,
      Bookmark.find({ userId: user.id, examCode: 'GATE' })
        .select('questionId createdAt note')
        .lean() as any,
      PracticeHistory.find({ userId: user.id, examCode: 'GATE' })
        .sort({ practicedAt: -1 })
        .select('questionId selectedAnswer isCorrect practicedAt')
        .lean() as any,
      DailyQuiz.find({ examCode: 'GATE', status: 'PUBLISHED' })
        .sort({ quizDate: -1 })
        .select('quizDate title totalQuestions')
        .lean() as any,
    ]);

    const latestQuizAnsMap = new Map<string, any>();
    const latestPracticeMap = new Map<string, any>();
    const solvedAtMap = new Map<string, string>();
    const attemptedWrongIds = new Set<string>();

    // Determine Solved status: answered correctly in ANY Daily Quiz OR Practice Mode attempt
    for (const a of quizAnswers) {
      if (!latestQuizAnsMap.has(a.questionId)) {
        latestQuizAnsMap.set(a.questionId, a);
      }
      if (a.isAttempted && a.isCorrect && !solvedAtMap.has(a.questionId)) {
        solvedAtMap.set(a.questionId, a.answeredAt);
      } else if (a.isAttempted && !a.isCorrect) {
        attemptedWrongIds.add(a.questionId);
      }
    }

    for (const p of practiceRows) {
      if (!latestPracticeMap.has(p.questionId)) {
        latestPracticeMap.set(p.questionId, p);
      }
      if (p.isCorrect && !solvedAtMap.has(p.questionId)) {
        solvedAtMap.set(p.questionId, p.practicedAt);
      } else if (!p.isCorrect) {
        attemptedWrongIds.add(p.questionId);
      }
    }

    const solvedIds = new Set<string>(solvedAtMap.keys());
    const bookmarkIds = new Set<string>(bookmarks.map((b: any) => b.questionId));
    // Unresolved wrong questions (attempted wrong and not yet solved correctly)
    const unresolvedWrongIds = new Set<string>(
      Array.from(attemptedWrongIds).filter((id) => !solvedIds.has(id))
    );

    // Resolve default solvedStatus based on selected section
    const effectiveSolvedStatus: 'unsolved' | 'solved' | 'all' =
      rawSolvedStatus === 'unsolved' || rawSolvedStatus === 'solved' || rawSolvedStatus === 'all'
        ? rawSolvedStatus
        : mode === 'solved'
        ? 'solved'
        : mode === 'bookmarked'
        ? 'all'
        : 'unsolved';

    // Build strict GATE query
    const query: Record<string, any> = {
      examCode: 'GATE',
      isPublished: true,
    };

    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      query.generatedDate = date;
    }
    if (subject && subject !== 'ALL') {
      query.subjectCode = subject;
    }
    if (['easy', 'medium', 'hard'].includes(difficulty)) {
      query.difficulty = difficulty;
    }
    if (['MCQ', 'NAT'].includes(qType)) {
      query.questionType = qType;
    }

    // Apply section + solved status cleanly so solved questions NEVER repeat in unsolved queue
    if (mode === 'solved') {
      query.id = { $in: Array.from(solvedIds) };
    } else if (mode === 'incorrect') {
      const targetWrong = effectiveSolvedStatus === 'all' ? attemptedWrongIds : unresolvedWrongIds;
      query.id = { $in: Array.from(targetWrong) };
    } else if (mode === 'bookmarked') {
      const bmList = Array.from(bookmarkIds).filter((id) => {
        if (effectiveSolvedStatus === 'solved') return solvedIds.has(id);
        if (effectiveSolvedStatus === 'unsolved') return !solvedIds.has(id);
        return true;
      });
      query.id = { $in: bmList };
    } else {
      // 'history' or 'subject'
      if (effectiveSolvedStatus === 'solved') {
        query.id = { $in: Array.from(solvedIds) };
      } else if (effectiveSolvedStatus === 'unsolved' && solvedIds.size > 0) {
        query.id = { $nin: Array.from(solvedIds) };
      }
    }

    const total = await Question.countDocuments(query);
    const docs = await Question.find(query)
      .sort({ generatedDate: -1, subjectCode: 1, createdAt: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .select('id subjectCode subjectName topic questionType difficulty text options correctAnswer natRange explanation generatedDate metadata.treMusicRelevant')
      .lean() as any[];

    const items = docs.map((q) => {
      const prevQuiz = latestQuizAnsMap.get(q.id);
      const prevPractice = latestPracticeMap.get(q.id);
      const isSolved = solvedIds.has(q.id);
      return {
        id: q.id,
        subjectCode: q.subjectCode,
        subjectName: q.subjectName,
        topic: q.topic,
        questionType: q.questionType,
        difficulty: q.difficulty,
        text: q.text,
        options: q.options || [],
        correctAnswer: q.correctAnswer,
        natRange: q.natRange || null,
        explanation: q.explanation,
        generatedDate: q.generatedDate,
        treMusicRelevant: Boolean(q.metadata?.treMusicRelevant),
        isBookmarked: bookmarkIds.has(q.id),
        isSolved,
        solvedAt: solvedAtMap.get(q.id) || null,
        hasWrongAttempt: attemptedWrongIds.has(q.id),
        previousQuizAnswer: prevQuiz
          ? {
              selectedAnswer: prevQuiz.selectedAnswer || '',
              isAttempted: Boolean(prevQuiz.isAttempted),
              isCorrect: Boolean(prevQuiz.isCorrect),
              quizDate: prevQuiz.quizDate,
            }
          : null,
        latestPracticeAnswer: prevPractice
          ? {
              selectedAnswer: prevPractice.selectedAnswer || '',
              isCorrect: Boolean(prevPractice.isCorrect),
              practicedAt: prevPractice.practicedAt,
            }
          : null,
      };
    });

    return NextResponse.json({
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
      questions: items,
    });
  } catch (err: any) {
    console.error('GATE practice questions GET error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load practice questions' }, { status: 500 });
  }
}
