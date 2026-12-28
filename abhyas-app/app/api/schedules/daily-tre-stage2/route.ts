import { handleSchedule } from '@vercel/schedules';
import { generateTreDailyQuiz } from '@/lib/services/tre-generator';
import { getTodayDateIST } from '@/lib/utils/date-utils';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * Private Vercel Schedules target (schedule/v1beta) — runs daily at 5:05 AM IST.
 * Stage 2 of 3: Generates & checkpoints Part III Music (80 Qs, 10 units) and
 * atomically publishes all 120 Qs (40 GS + 80 Music) as soon as every unit is ready.
 */
export const POST = handleSchedule(async (metadata) => {
  const quizDate = getTodayDateIST();
  const outcome = await generateTreDailyQuiz({ quizDate, sections: ['MUSIC'] });

  console.log('[Schedule][daily-quiz-tre-stage2][Music]', metadata.executionId, outcome);

  if (outcome.status === 'FAILED') {
    throw new Error(outcome.failureReason || 'TRE Stage 2 (Music) generation failed');
  }
});
