import { handleSchedule } from '@vercel/schedules';
import { generateSebiP2DailyQuiz } from '@/lib/services/sebi-p2-generator';
import { getTodayDateIST } from '@/lib/utils/date-utils';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * Private Vercel Schedules target (schedule/v1beta) — runs daily at 5:00 AM IST.
 * Stage 1 of 2: Generates, checkpoints & 2-pass verifies 100 unique SEBI Grade A Phase II – Paper 2 (IT)
 * objective MCQs (5 options A–E, +1.0/−0.25, 180m; DS 40%, ALGO 30%, OOP 20%, STR 10%).
 */
export const POST = handleSchedule(async (metadata) => {
  const quizDate = getTodayDateIST();
  const outcome = await generateSebiP2DailyQuiz({ quizDate });

  console.log('[Schedule][daily-quiz-sebi-p2][Stage1]', metadata.executionId, outcome);

  if (outcome.status === 'FAILED') {
    throw new Error(outcome.failureReason || 'SEBI Phase II IT Stage 1 generation failed');
  }
});
