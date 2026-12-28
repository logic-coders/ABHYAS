import { handleSchedule } from '@vercel/schedules';
import { generateTreDailyQuiz } from '@/lib/services/tre-generator';
import { getTodayDateIST } from '@/lib/utils/date-utils';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * Private Vercel Schedules target (schedule/v1beta) — runs daily at 5:19 AM IST.
 * Stage 4 of 4 (Final Safety Net): Instant no-op (<1s) once today's 120-Q TRE quiz is
 * PUBLISHED; otherwise resumes only any remaining missing units and publishes atomically.
 */
export const POST = handleSchedule(async (metadata) => {
  const quizDate = getTodayDateIST();
  const outcome = await generateTreDailyQuiz({ quizDate });

  console.log('[Schedule][daily-quiz-tre-stage4][FinalResume]', metadata.executionId, outcome);

  if (outcome.status === 'FAILED') {
    throw new Error(outcome.failureReason || 'TRE Stage 4 final auto-resume failed');
  }
});
