import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { DailyQuiz } from '@/lib/models/DailyQuiz';
import { QuizAttempt } from '@/lib/models/QuizAttempt';
import { Question } from '@/lib/models/Question';
import { getExamStreak } from '@/lib/db/streak-store';
import { getTodayDateIST } from '@/lib/utils/date-utils';
import { RBI_OFFICIAL_NOTIFICATION, RBI_PRACTICE_CONFIG, RBI_SUBJECTS } from '@/lib/types/rbi';
import { RBI_FULL_PAPER_CODE } from '@/lib/services/rbi-mock-generator';

export const dynamic = 'force-dynamic';

/**
 * GET /api/rbi/mocks
 * Returns today's/selected date's 170-Q full mock status, available dates, bank coverage, streak & recent attempts.
 */
export async function GET(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'RBI', { allowAdminOverride: true });
    if (guard.response) return guard.response;
    const user = guard.user;

    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const today = getTodayDateIST();
    const reqDate = searchParams.get('date')?.trim() || '';
    const selectedDate = /^\d{4}-\d{2}-\d{2}$/.test(reqDate) ? reqDate : today;

    const [streak, quiz, publishedDates, attempts, subjBankCounts] = await Promise.all([
      getExamStreak(user.id, 'RBI'),
      DailyQuiz.findOne({ examCode: 'RBI', paperCode: RBI_FULL_PAPER_CODE, quizDate: selectedDate }).lean() as any,
      DailyQuiz.find({ examCode: 'RBI', paperCode: RBI_FULL_PAPER_CODE, status: 'PUBLISHED' })
        .sort({ quizDate: -1 })
        .select('quizDate title totalQuestions')
        .lean() as any,
      QuizAttempt.find({ userId: user.id, examCode: 'RBI' })
        .sort({ startedAt: -1 })
        .limit(20)
        .select('id dailyQuizId paperCode quizDate quizTitle mode status score maxScore percentage totalQuestions isUntimed startedAt submittedAt')
        .lean() as any,
      Question.aggregate([
        { $match: { examCode: 'RBI', isPublished: true } },
        { $group: { _id: '$subjectCode', count: { $sum: 1 } } },
      ]),
    ]);

    const bankBySubject: Record<string, number> = { QA: 0, ENG: 0, REAS: 0, GA: 0 };
    for (const row of subjBankCounts) {
      if (row._id in bankBySubject) bankBySubject[row._id] = row.count;
    }

    const activeFullAttempt = quiz
      ? attempts.find((a: any) => a.status === 'IN_PROGRESS' && a.dailyQuizId === quiz.id) || null
      : null;

    const activeCustomAttempts = attempts.filter(
      (a: any) => a.status === 'IN_PROGRESS' && a.paperCode === 'RBI_CUSTOM'
    );

    return NextResponse.json({
      officialNotification: RBI_OFFICIAL_NOTIFICATION,
      practiceConfig: RBI_PRACTICE_CONFIG,
      todayDate: today,
      selectedDate,
      isTodaySelected: selectedDate === today,
      streak,
      bankBySubject,
      subjects: RBI_SUBJECTS,
      availableDates: publishedDates.map((d: any) => d.quizDate),
      fullMock: quiz
        ? {
            id: quiz.id,
            quizDate: quiz.quizDate,
            title: quiz.title,
            totalQuestions: quiz.totalQuestions,
            durationMinutes: quiz.durationMinutes,
            status: quiz.status,
            failureReason: quiz.failureReason || null,
            progressValidated: quiz.progressValidated || 0,
            progressTarget: quiz.progressTarget || 170,
          }
        : {
            id: null,
            quizDate: selectedDate,
            title: `RBI Grade A – General | Full Mock 170 Qs (${selectedDate})`,
            totalQuestions: 170,
            durationMinutes: 135,
            status: selectedDate > today ? 'FUTURE' : 'NOT_GENERATED',
            failureReason: null,
            progressValidated: 0,
            progressTarget: 170,
          },
      activeFullAttempt,
      activeCustomAttempts,
      recentAttempts: attempts.filter((a: any) => a.status !== 'IN_PROGRESS').slice(0, 10),
    });
  } catch (err: any) {
    console.error('RBI mocks GET error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load RBI mocks' }, { status: 500 });
  }
}
