import { handleSchedule } from '@vercel/schedules';
import { generateRbiFullMock170 } from '@/lib/services/rbi-mock-generator';
import { getTodayDateIST } from '@/lib/utils/date-utils';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * Private Vercel Schedules target (schedule/v1beta) — runs daily at 5:04 AM IST.
 * Stage 2 of 2: Generates & stages REAS (50) + GA (50) = 100 verified Qs and atomically publishes all 170!
 */
export const POST = handleSchedule(async (metadata) => {
  const quizDate = getTodayDateIST();
  const res = await generateRbiFullMock170({ quizDate, sections: ['REAS', 'GA'] });
  console.log('[Schedule][daily-quiz-rbi-stage2]', metadata.executionId, res);
  if (res.status === 'FAILED') throw new Error(res.failureReason || 'RBI Stage 2 failed');
});
