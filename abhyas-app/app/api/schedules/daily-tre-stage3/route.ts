import { handleSchedule } from '@vercel/schedules';
import { generateTreDailyQuiz } from '@/lib/services/tre-generator';
import { getTodayDateIST } from '@/lib/utils/date-utils';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * Private Vercel Schedules target (schedule/v1beta) — runs daily at 5:12 AM IST.
 * Stage 3 of 3 (Auto-Retry Safety Net): No-op (<1s) when today's 120-Q TRE quiz is already
 * PUBLISHED; otherwise automatically resumes ONLY missing GS/Music units and publishes.
 */
export const POST = handleSchedule(async (metadata) => {
  const quizDate = getTodayDateIST();
  const outcome = await generateTreDailyQuiz({ quizDate });

  console.log('[Schedule][daily-quiz-tre-stage3][Resume]', metadata.executionId, outcome);

  if (outcome.status === 'FAILED') {
    throw new Error(outcome.failureReason || 'TRE Stage 3 auto-resume failed');
  }
});
