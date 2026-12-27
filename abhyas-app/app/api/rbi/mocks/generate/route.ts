import { NextRequest, NextResponse } from 'next/server';
import { getFreshAuthenticatedUser } from '@/lib/utils/exam-guard';
import { generateRbiFullMock170 } from '@/lib/services/rbi-mock-generator';
import { getTodayDateIST } from '@/lib/utils/date-utils';
import connectToDatabase from '@/lib/db/mongoose';
import { DailyQuiz } from '@/lib/models/DailyQuiz';
import { RBI_FULL_PAPER_CODE } from '@/lib/services/rbi-mock-generator';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * POST /api/rbi/mocks/generate
 * Triggers exact 170-question Full-Length Mock (QA 50, ENG 20, REAS 50, GA 50).
 */
export async function POST(request: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    const reqSecret = request.headers.get('x-cron-secret');
    const isCron = Boolean(cronSecret && reqSecret && reqSecret === cronSecret);

    let isAdmin = false;
    if (!isCron) {
      const user = await getFreshAuthenticatedUser(request);
      if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      isAdmin = user.role === 'admin';
      if (!isAdmin && user.selectedExam !== 'RBI') {
        return NextResponse.json({ error: 'Only RBI candidates or admins can trigger RBI mock generation.' }, { status: 403 });
      }
    }

    let body: any = {};
    try { body = await request.json(); } catch { body = {}; }
    const quizDate =
      (isCron || isAdmin) && typeof body?.quizDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.quizDate)
        ? body.quizDate
        : getTodayDateIST();

    if (!isCron && !isAdmin) {
      await connectToDatabase();
      const existing = (await DailyQuiz.findOne({ examCode: 'RBI', paperCode: RBI_FULL_PAPER_CODE, quizDate }).lean()) as any;
      if (existing?.status === 'PUBLISHED') {
        return NextResponse.json({ success: true, quizId: existing.id, quizDate, status: 'PUBLISHED', totalQuestions: existing.totalQuestions });
      }
      if (existing?.status === 'GENERATING') {
        return NextResponse.json({ success: false, quizId: existing.id, quizDate, status: 'GENERATING', progressValidated: existing.progressValidated || 0 }, { status: 202 });
      }
    }

    const sections =
      Array.isArray(body?.sections) && body.sections.length > 0
        ? body.sections.filter((s: string) => ['QA', 'ENG', 'REAS', 'GA'].includes(s))
        : undefined;
    const res = await generateRbiFullMock170({ quizDate, sections });
    const status = res.status === 'PUBLISHED' ? 200 : res.status === 'GENERATING' || res.status === 'PARTIAL' ? 202 : 500;
    return NextResponse.json(res, { status });
  } catch (err: any) {
    console.error('RBI mocks generate error:', err);
    return NextResponse.json({ success: false, status: 'FAILED', failureReason: err.message }, { status: 500 });
  }
}

/**
 * GET /api/rbi/mocks/generate — Admin generation history logs.
 */
export async function GET(request: NextRequest) {
  const user = await getFreshAuthenticatedUser(request);
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized. Admin access required.' }, { status: 401 });
  }
  await connectToDatabase();
  const quizzes = await DailyQuiz.find({ examCode: 'RBI', paperCode: RBI_FULL_PAPER_CODE })
    .sort({ quizDate: -1 })
    .limit(30)
    .lean();
  return NextResponse.json({ quizzes });
}
