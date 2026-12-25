import { handleSchedule } from '@vercel/schedules';
import { runScheduledExamDailyQuiz } from '@/lib/services/daily-quiz-scheduler';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * Private Vercel Schedules target (schedule/v1beta) — runs daily at 5:00 AM IST.
 * Generates & 2-pass verifies 80 bilingual (Hindi + English) TRE questions (alternating Music / General).
 */
export const POST = handleSchedule(async (metadata) => {
  const outcome = await runScheduledExamDailyQuiz({
    examCode: 'TRE',
    executionId: metadata.executionId,
    scheduleName: metadata.name,
    scheduledAt: metadata.scheduledAt,
  });

  console.log('[Schedule][daily-quiz-tre]', outcome);

  if (outcome.status === 'FAILED') {
    throw new Error(outcome.error || 'TRE scheduled daily quiz generation failed');
  }
});
