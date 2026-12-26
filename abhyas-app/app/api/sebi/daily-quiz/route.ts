import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import { ensureExamsAndGateSubjectsSeeded } from '@/lib/db/exam-seed';
import connectToDatabase from '@/lib/db/mongoose';
import { DailyQuiz } from '@/lib/models/DailyQuiz';
import { QuizAttempt } from '@/lib/models/QuizAttempt';
import { getTodayDateIST } from '@/lib/utils/date-utils';
import { SEBI_PAPER_META, SebiPaperCode, isValidSebiPaperCode } from '@/lib/types';
import { getSebiCurriculumDay, getSebiRoadmapOverview } from '@/lib/services/sebi-curriculum';

export const dynamic = 'force-dynamic';

function computePaperStreak(completedDates: string[], today: string) {
  const uniqueSorted = Array.from(new Set(completedDates)).sort();
  const set = new Set(uniqueSorted);
  let longest = 0;
  let run = 0;
  let prevMs: number | null = null;

  for (const d of uniqueSorted) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
    if (!m) continue;
    const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (prevMs !== null && ms - prevMs === 86400000) run++;
    else run = 1;
    if (run > longest) longest = run;
    prevMs = ms;
  }

  let current = 0;
  const startOffset = set.has(today) ? 0 : 1;
  const tm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(today)!;
  let cursorMs = Date.UTC(Number(tm[1]), Number(tm[2]) - 1, Number(tm[3])) - startOffset * 86400000;
  while (true) {
    const dt = new Date(cursorMs).toISOString().slice(0, 10);
    if (set.has(dt)) {
      current++;
      cursorMs -= 86400000;
    } else break;
  }

  return {
    currentStreak: current,
    longestStreak: longest,
    completedDates: uniqueSorted,
    totalCompletedDays: uniqueSorted.length,
    isTodayCompleted: set.has(today),
    lastCompletedDate: uniqueSorted.length > 0 ? uniqueSorted[uniqueSorted.length - 1] : null,
  };
}

/**
 * GET /api/sebi/daily-quiz?paper=SEBI_P1_P2|SEBI_P2_P2&date=YYYY-MM-DD
 * Strictly isolated per paperCode — Phase I Paper 2 and Phase II Paper 2 maintain separate streaks, calendars & roadmaps.
 */
export async function GET(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'SEBI', { allowAdminOverride: true });
    if (guard.response) return guard.response;
    const user = guard.user;

    await ensureExamsAndGateSubjectsSeeded();
    await connectToDatabase();

    const { searchParams } = new URL(request.url);
    const rawPaper = (searchParams.get('paper') || 'SEBI_P1_P2').toUpperCase();
    const paperCode: SebiPaperCode = isValidSebiPaperCode(rawPaper) ? rawPaper : 'SEBI_P1_P2';
    const meta = SEBI_PAPER_META[paperCode];

    const today = getTodayDateIST();
    const reqDate = searchParams.get('date')?.trim() || '';
    const selectedDate = /^\d{4}-\d{2}-\d{2}$/.test(reqDate) ? reqDate : today;
    const isFuture = selectedDate > today;
    const isTodaySelected = selectedDate === today;
    const plan = getSebiCurriculumDay(selectedDate, paperCode);

    const [quiz, attemptsForDate, publishedDatesDocs, completedPaperDocs] = await Promise.all([
      isFuture
        ? Promise.resolve(null)
        : (DailyQuiz.findOne({ examCode: 'SEBI', paperCode, quizDate: selectedDate }).lean() as any),
      isFuture
        ? Promise.resolve([])
        : (QuizAttempt.find({ userId: user.id, examCode: 'SEBI', paperCode, quizDate: selectedDate })
            .sort({ startedAt: -1 })
            .select('id dailyQuizId mode status score maxScore percentage correctCount incorrectCount unansweredCount totalQuestions startedAt expiresAt submittedAt')
            .lean() as any),
      DailyQuiz.find({ examCode: 'SEBI', paperCode, status: 'PUBLISHED' })
        .sort({ quizDate: -1 })
        .select('quizDate')
        .lean() as any,
      QuizAttempt.find({
        userId: user.id,
        examCode: 'SEBI',
        paperCode,
        mode: 'official',
        status: { $in: ['SUBMITTED', 'AUTO_SUBMITTED'] },
      })
        .select('quizDate')
        .lean() as any,
    ]);

    const paperStreak = computePaperStreak(
      completedPaperDocs.map((d: any) => d.quizDate).filter(Boolean),
      today
    );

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
      paperCode,
      paperMeta: meta,
      todayDate: today,
      selectedDate,
      isTodaySelected,
      isDateCompleted: paperStreak.completedDates.includes(selectedDate),
      availableDates,
      streak: paperStreak,
      roadmap: getSebiRoadmapOverview(today),
      curriculum: {
        stage: plan.stage,
        stageName: plan.stageName,
        weekNumber: plan.weekNumber,
        dayNumber: plan.dayNumber,
        focusSummary: plan.focusSummary,
        focusTopicBySubject: plan.focusTopicBySubject,
      },
      dailyQuiz: isFuture
        ? {
            id: null,
            paperCode,
            quizDate: selectedDate,
            title: `Upcoming ${meta.shortLabel} (${selectedDate})`,
            description: `Scheduled ${meta.title} unlocks at 5:00 AM IST.`,
            totalQuestions: meta.totalQuestions,
            maxMarks: meta.maxMarks,
            durationMinutes: meta.durationMinutes,
            status: 'FUTURE',
            failureReason: null,
            progressValidated: 0,
            progressTarget: meta.totalQuestions,
            publishedAt: null,
          }
        : quiz
        ? {
            id: quiz.id,
            paperCode,
            quizDate: quiz.quizDate,
            title: quiz.title,
            description: quiz.description,
            totalQuestions: quiz.totalQuestions,
            maxMarks: meta.maxMarks,
            durationMinutes: quiz.durationMinutes,
            status: quiz.status,
            failureReason: quiz.failureReason || null,
            progressValidated: quiz.progressValidated || 0,
            progressTarget: quiz.progressTarget || meta.totalQuestions,
            publishedAt: quiz.publishedAt || null,
            curriculumMeta: quiz.curriculumMeta || null,
          }
        : {
            id: null,
            paperCode,
            quizDate: selectedDate,
            title: `${meta.title} (${selectedDate})`,
            description: meta.description,
            totalQuestions: meta.totalQuestions,
            maxMarks: meta.maxMarks,
            durationMinutes: meta.durationMinutes,
            status: 'NOT_GENERATED',
            failureReason: null,
            progressValidated: 0,
            progressTarget: meta.totalQuestions,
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
            maxScore: latestCompletedAttempt.maxScore || 100,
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
    console.error('SEBI daily-quiz GET error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load SEBI daily quiz' }, { status: 500 });
  }
}
