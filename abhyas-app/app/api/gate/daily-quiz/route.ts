import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import { ensureExamsAndGateSubjectsSeeded } from '@/lib/db/exam-seed';
import { getExamStreak } from '@/lib/db/streak-store';
import connectToDatabase from '@/lib/db/mongoose';
import { DailyQuiz } from '@/lib/models/DailyQuiz';
import { QuizAttempt } from '@/lib/models/QuizAttempt';
import { getTodayDateIST } from '@/lib/utils/date-utils';

export const dynamic = 'force-dynamic';

/**
 * GET /api/gate/daily-quiz?date=YYYY-MM-DD
 * Focused endpoint for the GATE Daily Streak Arena.
 * Supports clicking any past/present date on the monthly streak calendar to open that day's quiz.
 */
export async function GET(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'GATE', { allowAdminOverride: true });
    if (guard.response) return guard.response;
    const user = guard.user;

    await ensureExamsAndGateSubjectsSeeded();
    await connectToDatabase();

    const today = getTodayDateIST();
    const { searchParams } = new URL(request.url);
    const requestedDate = searchParams.get('date')?.trim() || '';
    const isValidDate = /^\d{4}-\d{2}-\d{2}$/.test(requestedDate);
    const selectedDate = isValidDate ? requestedDate : today;
    const isFuture = selectedDate > today;
    const isTodaySelected = selectedDate === today;

    const [streak, quiz, attemptsForDate, publishedDatesDocs] = await Promise.all([
      getExamStreak(user.id, 'GATE'),
      isFuture
        ? Promise.resolve(null)
        : (DailyQuiz.findOne({ examCode: 'GATE', quizDate: selectedDate }).lean() as any),
      isFuture
        ? Promise.resolve([])
        : (QuizAttempt.find({ userId: user.id, examCode: 'GATE', quizDate: selectedDate })
            .sort({ startedAt: -1 })
            .select('id mode status score percentage correctCount incorrectCount unansweredCount totalQuestions startedAt expiresAt submittedAt')
            .lean() as any),
      DailyQuiz.find({ examCode: 'GATE', status: 'PUBLISHED' })
        .sort({ quizDate: -1 })
        .select('quizDate')
        .lean() as any,
    ]);

    const activeAttempt = quiz
      ? attemptsForDate.find((a: any) => a.status === 'IN_PROGRESS' && a.dailyQuizId === quiz.id) || null
      : null;
    const latestCompletedAttempt = quiz
      ? attemptsForDate.find(
          (a: any) => (a.status === 'SUBMITTED' || a.status === 'AUTO_SUBMITTED') && a.dailyQuizId === quiz.id
        ) || null
      : null;

    const availableDates: string[] = (publishedDatesDocs || [])
      .map((d: any) => d.quizDate)
      .filter((d: unknown): d is string => typeof d === 'string');

    return NextResponse.json({
      todayDate: today,
      selectedDate,
      isTodaySelected,
      isDateCompleted: streak.completedDates.includes(selectedDate),
      availableDates,
      streak,
      dailyQuiz: isFuture
        ? {
            id: null,
            quizDate: selectedDate,
            title: `Upcoming GATE Quiz (${selectedDate})`,
            description: 'This date is in the future. Daily quizzes unlock at 12:00 AM IST each day.',
            totalQuestions: 80,
            durationMinutes: 80,
            status: 'FUTURE',
            failureReason: null,
            progressValidated: 0,
            progressTarget: 80,
            publishedAt: null,
            generationStats: null,
          }
        : quiz
        ? {
            id: quiz.id,
            quizDate: quiz.quizDate,
            title: quiz.title,
            description: quiz.description,
            totalQuestions: quiz.totalQuestions,
            durationMinutes: quiz.durationMinutes,
            status: quiz.status,
            failureReason: quiz.failureReason || null,
            progressValidated: quiz.progressValidated || 0,
            progressTarget: quiz.progressTarget || 80,
            publishedAt: quiz.publishedAt || null,
            generationStats: quiz.generationStats || null,
          }
        : {
            id: null,
            quizDate: selectedDate,
            title: `Daily Streak Quiz — GATE CS/IT (${selectedDate})`,
            description:
              '80 official-standard GATE Computer Science & IT questions across all 11 subjects (MCQ + NAT) in one holistic 80-minute timed exam.',
            totalQuestions: 80,
            durationMinutes: 80,
            status: 'NOT_GENERATED',
            failureReason: null,
            progressValidated: 0,
            progressTarget: 80,
            publishedAt: null,
            generationStats: null,
          },
      activeAttempt: activeAttempt
        ? {
            id: activeAttempt.id,
            mode: activeAttempt.mode,
            startedAt: activeAttempt.startedAt,
            expiresAt: activeAttempt.expiresAt,
          }
        : null,
      latestCompletedAttempt: latestCompletedAttempt
        ? {
            id: latestCompletedAttempt.id,
            mode: latestCompletedAttempt.mode,
            status: latestCompletedAttempt.status,
            score: latestCompletedAttempt.score,
            percentage: latestCompletedAttempt.percentage,
            correctCount: latestCompletedAttempt.correctCount,
            incorrectCount: latestCompletedAttempt.incorrectCount,
            unansweredCount: latestCompletedAttempt.unansweredCount,
            totalQuestions: latestCompletedAttempt.totalQuestions,
            submittedAt: latestCompletedAttempt.submittedAt,
          }
        : null,
    });
  } catch (err: any) {
    console.error('GATE daily-quiz GET error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load daily quiz' }, { status: 500 });
  }
}
