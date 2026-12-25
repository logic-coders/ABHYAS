import { NextRequest, NextResponse } from 'next/server';
import { getFreshAuthenticatedUser } from '@/lib/utils/exam-guard';
import { generateTreDailyQuiz } from '@/lib/services/tre-generator';
import { getTodayDateIST } from '@/lib/utils/date-utils';
import connectToDatabase from '@/lib/db/mongoose';
import { DailyQuiz } from '@/lib/models/DailyQuiz';
import { TreDayType } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * POST /api/tre/daily-quiz/generate
 * Triggers AI bilingual generation + dedup + 2-pass verification of an 80-Q TRE DailyQuiz.
 */
export async function POST(request: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    const reqSecret = request.headers.get('x-cron-secret');
    const isCron = Boolean(cronSecret && reqSecret && reqSecret === cronSecret);

    let isAdmin = false;
    let isTreUser = false;

    if (!isCron) {
      const user = await getFreshAuthenticatedUser(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
      isAdmin = user.role === 'admin';
      isTreUser = user.selectedExam === 'TRE';
      if (!isAdmin && !isTreUser) {
        return NextResponse.json(
          { error: 'Access denied. Only TRE candidates or admins can trigger TRE daily quiz generation.' },
          { status: 403 }
        );
      }
    }

    let body: any = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const quizDate =
      (isCron || isAdmin) && typeof body?.quizDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.quizDate)
        ? body.quizDate
        : getTodayDateIST();

    const rawDayType = typeof body?.dayType === 'string' ? body.dayType.toUpperCase() : '';
    const dayTypeOverride: TreDayType | undefined =
      (isCron || isAdmin) && (rawDayType === 'MUSIC' || rawDayType === 'GENERAL')
        ? (rawDayType as TreDayType)
        : undefined;

    if (!isCron && !isAdmin) {
      await connectToDatabase();
      const existing = (await DailyQuiz.findOne({ examCode: 'TRE', quizDate }).lean()) as any;
      if (existing?.status === 'PUBLISHED') {
        return NextResponse.json({
          success: true,
          quizId: existing.id,
          quizDate,
          dayType: existing.dayType,
          status: 'PUBLISHED',
          totalQuestions: existing.totalQuestions,
        });
      }
      if (existing?.status === 'GENERATING') {
        return NextResponse.json(
          {
            success: false,
            quizId: existing.id,
            quizDate,
            dayType: existing.dayType,
            status: 'GENERATING',
            progressValidated: existing.progressValidated || 0,
            message: 'Today’s TRE quiz is currently being generated. Please wait.',
          },
          { status: 202 }
        );
      }
    }

    const result = await generateTreDailyQuiz({ quizDate, dayTypeOverride });
    const httpStatus = result.status === 'PUBLISHED' ? 200 : result.status === 'GENERATING' ? 202 : 500;
    return NextResponse.json(result, { status: httpStatus });
  } catch (err: any) {
    console.error('TRE daily-quiz generate error:', err);
    return NextResponse.json(
      { success: false, status: 'FAILED', failureReason: err.message || 'Generation failed' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/tre/daily-quiz/generate
 * Admin overview of TRE daily quiz generation logs.
 */
export async function GET(request: NextRequest) {
  const user = await getFreshAuthenticatedUser(request);
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized. Admin access required.' }, { status: 401 });
  }

  await connectToDatabase();
  const quizzes = await DailyQuiz.find({ examCode: 'TRE' })
    .sort({ quizDate: -1 })
    .limit(30)
    .lean();

  return NextResponse.json({ quizzes });
}
