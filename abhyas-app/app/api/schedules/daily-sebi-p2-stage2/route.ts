import { handleSchedule } from '@vercel/schedules';
import { generateSebiP2DailyQuiz } from '@/lib/services/sebi-p2-generator';
import { getTodayDateIST } from '@/lib/utils/date-utils';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * Private Vercel Schedules target (schedule/v1beta) — runs daily at 5:07 AM IST.
 * Stage 2 of 2 (Auto-Resume Safety Net): Instant no-op (<1s) when Stage 1 already published 100/100;
 * otherwise resumes ONLY missing checkpointed batches (e.g. DS-4 9/10) and publishes atomically.
 */
export const POST = handleSchedule(async (metadata) => {
  const quizDate = getTodayDateIST();
  const outcome = await generateSebiP2DailyQuiz({ quizDate });

  console.log('[Schedule][daily-quiz-sebi-p2-stage2][Resume]', metadata.executionId, outcome);

  if (outcome.status === 'FAILED') {
    throw new Error(outcome.failureReason || 'SEBI Phase II IT Stage 2 auto-resume failed');
  }
});
