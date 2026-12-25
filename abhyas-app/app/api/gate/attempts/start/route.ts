import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { DailyQuiz } from '@/lib/models/DailyQuiz';
import { DailyQuizQuestion } from '@/lib/models/DailyQuizQuestion';
import { QuizAttempt } from '@/lib/models/QuizAttempt';
import { getExamStreak } from '@/lib/db/streak-store';
import { getTodayDateIST } from '@/lib/utils/date-utils';
import { finalizeGateAttempt } from '@/lib/services/gate-attempt-service';

export const dynamic = 'force-dynamic';

/**
 * POST /api/gate/attempts/start
 * Body (optional): { quizDate?: 'YYYY-MM-DD' }
 * Starts or resumes an 80-question, 80-minute GATE Daily Quiz attempt for today OR any past published date.
 * Only today's first completion counts as mode='official' (updates streak). Past dates always run as mode='retake'
 * so opening an older quiz from the calendar never alters the active daily streak.
 */
export async function POST(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'GATE');
    if (guard.response) return guard.response;
    const user = guard.user;

    let body: any = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const today = getTodayDateIST();
    const rawDate = typeof body?.quizDate === 'string' ? body.quizDate.trim() : '';
    const quizDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : today;

    if (quizDate > today) {
      return NextResponse.json(
        { error: 'Cannot start a quiz scheduled for a future date.' },
        { status: 400 }
      );
    }

    await connectToDatabase();

    const quiz = (await DailyQuiz.findOne({
      examCode: 'GATE',
      quizDate,
      status: 'PUBLISHED',
    }).lean()) as any;

    if (!quiz) {
      return NextResponse.json(
        { error: `No published GATE Daily Quiz found for ${quizDate}.` },
        { status: 404 }
      );
    }

    const qCount = await DailyQuizQuestion.countDocuments({ dailyQuizId: quiz.id, examCode: 'GATE' });
    if (qCount !== quiz.totalQuestions) {
      return NextResponse.json(
        { error: 'Quiz integrity check failed. Incomplete quiz cannot be started.' },
        { status: 500 }
      );
    }

    // Resume existing in-progress attempt for this specific date's quiz
    const existingInProgress = (await QuizAttempt.findOne({
      userId: user.id,
      examCode: 'GATE',
      dailyQuizId: quiz.id,
      status: 'IN_PROGRESS',
    }).lean()) as any;

    if (existingInProgress) {
      const expiresMs = new Date(existingInProgress.expiresAt).getTime();
      if (Date.now() < expiresMs) {
        return NextResponse.json({
          attemptId: existingInProgress.id,
          resumed: true,
          mode: existingInProgress.mode,
          quizDate,
          expiresAt: existingInProgress.expiresAt,
        });
      }
      await finalizeGateAttempt({
        attemptId: existingInProgress.id,
        userId: user.id,
        autoSubmitted: true,
      });
    }

    const streak = await getExamStreak(user.id, 'GATE');
    const priorCompletedForQuiz = await QuizAttempt.countDocuments({
      userId: user.id,
      examCode: 'GATE',
      dailyQuizId: quiz.id,
      status: { $in: ['SUBMITTED', 'AUTO_SUBMITTED'] },
    });

    const isToday = quizDate === today;
    const mode: 'official' | 'retake' =
      isToday && !streak.isTodayCompleted && priorCompletedForQuiz === 0 ? 'official' : 'retake';

    const now = Date.now();
    const durationMinutes = quiz.durationMinutes || 80;
    const expiresAt = new Date(now + durationMinutes * 60 * 1000).toISOString();
    const attemptId = uuidv4();

    await QuizAttempt.create({
      id: attemptId,
      userId: user.id,
      examCode: 'GATE',
      dailyQuizId: quiz.id,
      quizDate: quiz.quizDate,
      quizTitle: quiz.title,
      mode,
      status: 'IN_PROGRESS',
      startedAt: new Date(now).toISOString(),
      expiresAt,
      durationMinutes,
      totalQuestions: quiz.totalQuestions,
      unansweredCount: quiz.totalQuestions,
      draftAnswers: new Map(),
      markedQuestionNumbers: [],
      visitedQuestionNumbers: [1],
    });

    return NextResponse.json(
      {
        attemptId,
        resumed: false,
        mode,
        quizDate,
        expiresAt,
        durationMinutes,
        totalQuestions: quiz.totalQuestions,
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('GATE attempt start error:', err);
    return NextResponse.json({ error: err.message || 'Failed to start quiz attempt' }, { status: 500 });
  }
}
