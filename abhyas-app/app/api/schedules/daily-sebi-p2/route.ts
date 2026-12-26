import { handleSchedule } from '@vercel/schedules';
import { runScheduledExamDailyQuiz } from '@/lib/services/daily-quiz-scheduler';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * Private Vercel Schedules target (schedule/v1beta) — runs daily at 5:00 AM IST.
 * Generates & 2-pass verifies 100 unique SEBI Grade A Phase II – Paper 2 (IT) objective MCQs
 * (5 options A–E, +1.0/−0.25, 180m; DS 40%, ALGO 30%, OOP 20%, STR 10%).
 * Zero non-IT or descriptive content; separate question bank and March 2027 preparation roadmap.
 */
export const POST = handleSchedule(async (metadata) => {
  const outcome = await runScheduledExamDailyQuiz({
    examCode: 'SEBI',
    paperCode: 'SEBI_P2_P2',
    schedulerKey: 'SEBI_P2',
    executionId: metadata.executionId,
    scheduleName: metadata.name,
    scheduledAt: metadata.scheduledAt,
  });

  console.log('[Schedule][daily-quiz-sebi-p2]', outcome);

  if (outcome.status === 'FAILED') {
    throw new Error(outcome.error || 'SEBI Phase II IT scheduled daily quiz generation failed');
  }
});
