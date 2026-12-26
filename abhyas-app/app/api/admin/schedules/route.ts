import { NextRequest, NextResponse } from 'next/server';
import { getFreshAuthenticatedUser } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { ScheduledRun } from '@/lib/models/ScheduledRun';
import { EXAM_DAILY_SCHEDULERS } from '@/lib/services/daily-quiz-scheduler';

export const dynamic = 'force-dynamic';

/**
 * GET /api/admin/schedules
 * Returns configured daily 5:00 AM IST auto-generation schedules and recent run history.
 */
export async function GET(request: NextRequest) {
  const user = await getFreshAuthenticatedUser(request);
  if (!user || user.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized. Admin access required.' }, { status: 401 });
  }

  await connectToDatabase();
  const recentRuns = await ScheduledRun.find({})
    .sort({ startedAt: -1 })
    .limit(20)
    .lean();

  const schedules = Object.values(EXAM_DAILY_SCHEDULERS).map((s) => ({
    key: s.key,
    label: s.label,
    examCode: s.examCode,
    paperCode: s.paperCode,
    scheduleName: s.scheduleName,
    enabled: s.enabled,
    cron: s.cron,
    timezone: s.timezone,
  }));

  return NextResponse.json({ schedules, recentRuns });
}
