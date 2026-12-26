import { handleSchedule } from '@vercel/schedules';
import { runScheduledExamDailyQuiz } from '@/lib/services/daily-quiz-scheduler';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * Private Vercel Schedules target (schedule/v1beta) — runs daily at 5:00 AM IST.
 * Generates & 2-pass verifies 50 unique SEBI Grade A Phase I – Paper 2 (IT) MCQs (A–E).
 * Zero non-IT content; separate question bank and March 2027 preparation roadmap.
 */
export const POST = handleSchedule(async (metadata) => {
  const outcome = await runScheduledExamDailyQuiz({
    examCode: 'SEBI',
    paperCode: 'SEBI_P1_P2',
    schedulerKey: 'SEBI_P1',
    executionId: metadata.executionId,
    scheduleName: metadata.name,
    scheduledAt: metadata.scheduledAt,
  });

  console.log('[Schedule][daily-quiz-sebi-p1]', outcome);

  if (outcome.status === 'FAILED') {
    throw new Error(outcome.error || 'SEBI Phase I IT scheduled daily quiz generation failed');
  }
});
