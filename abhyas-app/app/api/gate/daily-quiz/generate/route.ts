import { NextRequest, NextResponse } from 'next/server';
import { getFreshAuthenticatedUser } from '@/lib/utils/exam-guard';
import { generateGateDailyQuiz } from '@/lib/services/gate-generator';
import { getTodayDateIST } from '@/lib/utils/date-utils';
import connectToDatabase from '@/lib/db/mongoose';
import { DailyQuiz } from '@/lib/models/DailyQuiz';

export const dynamic = 'force-dynamic';
export const maxDuration = 300; // Allow ample runtime for 80-Q validated AI generation

/**
 * POST /api/gate/daily-quiz/generate
 * Triggers AI generation + persistent dedup of today's 80-question GATE CS/IT DailyQuiz.
 * Authorized for:
 *  - Scheduled cron requests carrying matching `x-cron-secret` (env CRON_SECRET)
 *  - Admin users (can also inspect/retry specific dates)
 *  - Active GATE candidates when today's quiz is NOT_GENERATED or FAILED (protected by atomic lock)
 */
export async function POST(request: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    const reqSecret = request.headers.get('x-cron-secret');
    const isCron = Boolean(cronSecret && reqSecret && reqSecret === cronSecret);

    let isAdmin = false;
    let isGateUser = false;

    if (!isCron) {
      const user = await getFreshAuthenticatedUser(request);
      if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
      isAdmin = user.role === 'admin';
      isGateUser = user.selectedExam === 'GATE';

      if (!isAdmin && !isGateUser) {
        return NextResponse.json(
          { error: 'Access denied. Only GATE candidates or admins can trigger GATE daily quiz generation.' },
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

    // Non-admin candidates can only trigger generation if quiz is NOT_GENERATED or FAILED
    if (!isCron && !isAdmin) {
      await connectToDatabase();
      const existing = await DailyQuiz.findOne({ examCode: 'GATE', quizDate }).lean() as any;
      if (existing?.status === 'PUBLISHED') {
        return NextResponse.json({
          success: true,
          quizId: existing.id,
          quizDate,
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
            status: 'GENERATING',
            progressValidated: existing.progressValidated || 0,
            message: 'Today’s GATE quiz is currently being generated. Please wait.',
          },
          { status: 202 }
        );
      }
    }

    const result = await generateGateDailyQuiz({
      quizDate,
      forceRetryIfFailed: true,
    });

    const httpStatus = result.status === 'PUBLISHED' ? 200 : result.status === 'GENERATING' ? 202 : 500;
    return NextResponse.json(result, { status: httpStatus });
  } catch (err: any) {
    console.error('GATE daily-quiz generate error:', err);
    return NextResponse.json(
      { success: false, status: 'FAILED', failureReason: err.message || 'Generation failed' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/gate/daily-quiz/generate
 * Admin overview of recent GATE daily quiz generation logs & stats.
 */
export async function GET(request: NextRequest) {
  const user = await getFreshAuthenticatedUser(request);
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized. Admin access required.' }, { status: 401 });
  }

  await connectToDatabase();
  const quizzes = await DailyQuiz.find({ examCode: 'GATE' })
    .sort({ quizDate: -1 })
    .limit(30)
    .lean();

  return NextResponse.json({ quizzes });
}
