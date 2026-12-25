import { handleSchedule } from '@vercel/schedules';
import { runScheduledExamDailyQuiz } from '@/lib/services/daily-quiz-scheduler';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * Private Vercel Schedules target (schedule/v1beta) — runs daily at 5:00 AM IST.
 * Generates & 2-pass verifies 80 unique GATE CS/IT questions with zero human intervention.
 */
export const POST = handleSchedule(async (metadata) => {
  const outcome = await runScheduledExamDailyQuiz({
    examCode: 'GATE',
    executionId: metadata.executionId,
    scheduleName: metadata.name,
    scheduledAt: metadata.scheduledAt,
  });

  console.log('[Schedule][daily-quiz-gate]', outcome);

  if (outcome.status === 'FAILED') {
    throw new Error(outcome.error || 'GATE scheduled daily quiz generation failed');
  }
});
