import { handleSchedule } from '@vercel/schedules';
import { generateTreDailyQuiz } from '@/lib/services/tre-generator';
import { getTodayDateIST } from '@/lib/utils/date-utils';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * Private Vercel Schedules target (schedule/v1beta) — runs daily at 5:00 AM IST.
 * Stage 1 of 3: Generates & checkpoints Part II General Studies (40 Qs, 7 units)
 * so every invocation completes comfortably under the 300s limit.
 */
export const POST = handleSchedule(async (metadata) => {
  const quizDate = getTodayDateIST();
  const outcome = await generateTreDailyQuiz({ quizDate, sections: ['GS'] });

  console.log('[Schedule][daily-quiz-tre][Stage1-GS]', metadata.executionId, outcome);

  if (outcome.status === 'FAILED') {
    throw new Error(outcome.failureReason || 'TRE Stage 1 (GS) generation failed');
  }
});
