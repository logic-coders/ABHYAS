import { NextRequest, NextResponse } from 'next/server';
import { getFreshAuthenticatedUser } from '@/lib/utils/exam-guard';
import { generateSebiP1DailyQuiz } from '@/lib/services/sebi-p1-generator';
import { generateSebiP2DailyQuiz } from '@/lib/services/sebi-p2-generator';
import { getTodayDateIST } from '@/lib/utils/date-utils';
import connectToDatabase from '@/lib/db/mongoose';
import { DailyQuiz } from '@/lib/models/DailyQuiz';
import { isValidSebiPaperCode, SebiPaperCode } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * POST /api/sebi/daily-quiz/generate
 * Body: { paperCode: 'SEBI_P1_P2' | 'SEBI_P2_P2', quizDate?: 'YYYY-MM-DD' }
 */
export async function POST(request: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    const reqSecret = request.headers.get('x-cron-secret');
    const isCron = Boolean(cronSecret && reqSecret && reqSecret === cronSecret);

    let isAdmin = false;
    let isSebiUser = false;

    if (!isCron) {
      const user = await getFreshAuthenticatedUser(request);
      if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      isAdmin = user.role === 'admin';
      isSebiUser = user.selectedExam === 'SEBI';
      if (!isAdmin && !isSebiUser) {
        return NextResponse.json({ error: 'Only SEBI candidates or admins can trigger SEBI IT generation.' }, { status: 403 });
      }
    }

    let body: any = {};
    try { body = await request.json(); } catch { body = {}; }

    const rawPaper = String(body?.paperCode || 'SEBI_P1_P2').toUpperCase();
    const paperCode: SebiPaperCode = isValidSebiPaperCode(rawPaper) ? rawPaper : 'SEBI_P1_P2';
    const quizDate =
      (isCron || isAdmin) && typeof body?.quizDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.quizDate)
        ? body.quizDate
        : getTodayDateIST();

    if (!isCron && !isAdmin) {
      await connectToDatabase();
      const existing = (await DailyQuiz.findOne({ examCode: 'SEBI', paperCode, quizDate }).lean()) as any;
      if (existing?.status === 'PUBLISHED') {
        return NextResponse.json({
          success: true,
          paperCode,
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
            paperCode,
            quizId: existing.id,
            quizDate,
            status: 'GENERATING',
            progressValidated: existing.progressValidated || 0,
            message: 'Generation already running.',
          },
          { status: 202 }
        );
      }
    }

    const result =
      paperCode === 'SEBI_P2_P2'
        ? await generateSebiP2DailyQuiz({ quizDate })
        : await generateSebiP1DailyQuiz({ quizDate });

    const code = result.status === 'PUBLISHED' ? 200 : result.status === 'GENERATING' ? 202 : 500;
    return NextResponse.json(result, { status: code });
  } catch (err: any) {
    console.error('SEBI daily-quiz generate error:', err);
    return NextResponse.json({ success: false, status: 'FAILED', failureReason: err.message }, { status: 500 });
  }
}

/**
 * GET /api/sebi/daily-quiz/generate
 * Admin logs for BOTH SEBI IT papers (Phase I & Phase II).
 */
export async function GET(request: NextRequest) {
  const user = await getFreshAuthenticatedUser(request);
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized. Admin access required.' }, { status: 401 });
  }

  await connectToDatabase();
  const quizzes = await DailyQuiz.find({ examCode: 'SEBI' })
    .sort({ quizDate: -1, paperCode: 1 })
    .limit(40)
    .lean();

  return NextResponse.json({ quizzes });
}
