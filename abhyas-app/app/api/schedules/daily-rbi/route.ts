import { handleSchedule } from '@vercel/schedules';
import { generateRbiFullMock170 } from '@/lib/services/rbi-mock-generator';
import { getTodayDateIST } from '@/lib/utils/date-utils';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * Private Vercel Schedules target (schedule/v1beta) — runs daily at 5:00 AM IST.
 * Stage 1 of 2: Generates & stages QA (50) + ENG (20) = 70 verified Qs so each run finishes safely <300s.
 */
export const POST = handleSchedule(async (metadata) => {
  const quizDate = getTodayDateIST();
  const res = await generateRbiFullMock170({ quizDate, sections: ['QA', 'ENG'] });
  console.log('[Schedule][daily-quiz-rbi-stage1]', metadata.executionId, res);
  if (res.status === 'FAILED') throw new Error(res.failureReason || 'RBI Stage 1 failed');
});
