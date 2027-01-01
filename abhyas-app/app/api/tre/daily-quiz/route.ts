import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import { ensureExamsAndGateSubjectsSeeded } from '@/lib/db/exam-seed';
import { getExamStreak } from '@/lib/db/streak-store';
import connectToDatabase from '@/lib/db/mongoose';
import { DailyQuiz } from '@/lib/models/DailyQuiz';
import { QuizAttempt } from '@/lib/models/QuizAttempt';
import { getTodayDateIST } from '@/lib/utils/date-utils';
import { getTreDayMode, TreDayType, TRE_DAILY_DURATION_MINUTES, TRE_TOTAL_DAILY_QUESTIONS } from '@/lib/types';
import { getTreGsCurriculumDay, getTreMusicCurriculumDay } from '@/lib/services/tre-curriculum';
import { TRE_GS_ANALYSIS_NOTE } from '@/lib/data/tre-music-syllabus';

export const dynamic = 'force-dynamic';

/**
 * GET /api/tre/daily-quiz?date=YYYY-MM-DD
 * Focused endpoint for the TRE Daily Streak Arena.
 * New days (FULL_MERIT): 120 bilingual (Hindi + English) Qs in 120 mins = Part II GS (40 Qs) + Part III Music (80 Qs).
 * Historical days keep their stored dayType ('MUSIC' | 'GENERAL', 80 Qs / 80 mins).
 */
export async function GET(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'TRE', { allowAdminOverride: true });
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
    const scheduledDayType: TreDayType = getTreDayMode(selectedDate);

    const [streak, quiz, attemptsForDate, publishedDatesDocs] = await Promise.all([
      getExamStreak(user.id, 'TRE'),
      isFuture
        ? Promise.resolve(null)
        : (DailyQuiz.findOne({ examCode: 'TRE', quizDate: selectedDate }).lean() as any),
      isFuture
        ? Promise.resolve([])
        : (QuizAttempt.find({ userId: user.id, examCode: 'TRE', quizDate: selectedDate })
            .sort({ startedAt: -1 })
            .select('id mode status score percentage correctCount incorrectCount unansweredCount totalQuestions startedAt expiresAt submittedAt')
            .lean() as any),
      DailyQuiz.find({ examCode: 'TRE', status: 'PUBLISHED' })
        .sort({ quizDate: -1 })
        .select('quizDate dayType')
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

    const effectiveDayType: TreDayType = (quiz?.dayType as TreDayType) || scheduledDayType;
    const isFullMerit = effectiveDayType === 'FULL_MERIT';
    const defaultTotal = isFullMerit ? TRE_TOTAL_DAILY_QUESTIONS : 80;
    const defaultDuration = isFullMerit ? TRE_DAILY_DURATION_MINUTES : 80;
    const scheduledIsFull = scheduledDayType === 'FULL_MERIT';
    const scheduledTotal = scheduledIsFull ? TRE_TOTAL_DAILY_QUESTIONS : 80;
    const scheduledDuration = scheduledIsFull ? TRE_DAILY_DURATION_MINUTES : 80;

    const defaultTitle = isFullMerit
      ? `Daily Streak Quiz — TRE Music Merit Paper (${selectedDate})`
      : effectiveDayType === 'MUSIC'
      ? `Daily Streak Quiz — TRE Music (${selectedDate})`
      : `Daily Streak Quiz — TRE General Studies (${selectedDate})`;
    const defaultDesc = isFullMerit
      ? '120 bilingual (Hindi + English) questions: Part A – GK, GS, Mathematics & Current Affairs (40 Qs) + Part B – Music (80 Qs) • Medium-to-Hard (40% / 35% / 25%).'
      : effectiveDayType === 'MUSIC'
      ? '80 bilingual (Hindi + English) Music questions in one holistic 80-minute timed exam.'
      : '80 bilingual (Hindi + English) questions across Math, Modern History, Geography, Science, English & Hindi in one holistic 80-minute timed exam.';
    const musicCurriculum =
      effectiveDayType === 'FULL_MERIT' || effectiveDayType === 'MUSIC'
        ? getTreMusicCurriculumDay(selectedDate)
        : null;
    const gsCurriculum = isFullMerit ? getTreGsCurriculumDay(selectedDate) : null;

    return NextResponse.json({
      todayDate: today,
      selectedDate,
      isTodaySelected,
      isDateCompleted: streak.completedDates.includes(selectedDate),
      availableDates,
      dayType: effectiveDayType,
      gsCurriculum: gsCurriculum
        ? {
            totalQuestions: gsCurriculum.totalQuestions,
            analysisNote: TRE_GS_ANALYSIS_NOTE,
            unitQuotas: gsCurriculum.gsPlans.map((g) => ({
              code: g.unit.code,
              shortName: g.unit.shortName,
              count: g.count,
              historicalWeightRange: g.unit.historicalWeightRange,
            })),
          }
        : null,
      musicCurriculum: musicCurriculum
        ? {
            stage: musicCurriculum.stage,
            stageName: musicCurriculum.stageName,
            weekNumber: musicCurriculum.weekNumber,
            dayNumber: musicCurriculum.dayNumber,
            focusSummary: musicCurriculum.focusSummary,
            targetExamDate: musicCurriculum.targetExamDate,
            overallDifficultyCounts: musicCurriculum.overallDifficultyCounts,
            unitQuotas: musicCurriculum.unitPlans.map((u) => ({
              code: u.unit.code,
              shortName: u.unit.shortName,
              count: u.count,
            })),
          }
        : null,
      streak,
      dailyQuiz: isFuture
        ? {
            id: null,
            quizDate: selectedDate,
            title: `Upcoming TRE Quiz (${selectedDate})`,
            description: scheduledIsFull
              ? 'Scheduled Merit Paper — Part A: GK, GS, Mathematics & Current Affairs (40 Qs) + Part B: Music (80 Qs) = 120 Qs / 120 mins (Medium-to-Hard) unlocks at 5:00 AM IST.'
              : `Scheduled ${scheduledDayType === 'MUSIC' ? 'Music (80 Qs)' : 'General Studies (80 Qs)'} quiz unlocks at 12:00 AM IST.`,
            totalQuestions: scheduledTotal,
            durationMinutes: scheduledDuration,
            dayType: scheduledDayType,
            status: 'FUTURE',
            failureReason: null,
            progressValidated: 0,
            progressTarget: scheduledTotal,
            publishedAt: null,
          }
        : quiz
        ? {
            id: quiz.id,
            quizDate: quiz.quizDate,
            title: quiz.title,
            description: quiz.description,
            totalQuestions: quiz.totalQuestions || defaultTotal,
            durationMinutes: quiz.durationMinutes || defaultDuration,
            dayType: effectiveDayType,
            status: quiz.status,
            failureReason: quiz.failureReason || null,
            progressValidated: quiz.progressValidated || 0,
            progressTarget: quiz.progressTarget || quiz.totalQuestions || defaultTotal,
            publishedAt: quiz.publishedAt || null,
          }
        : {
            id: null,
            quizDate: selectedDate,
            title: defaultTitle,
            description: defaultDesc,
            totalQuestions: defaultTotal,
            durationMinutes: defaultDuration,
            dayType: effectiveDayType,
            status: 'NOT_GENERATED',
            failureReason: null,
            progressValidated: 0,
            progressTarget: defaultTotal,
            publishedAt: null,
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
    console.error('TRE daily-quiz GET error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load TRE daily quiz' }, { status: 500 });
  }
}
