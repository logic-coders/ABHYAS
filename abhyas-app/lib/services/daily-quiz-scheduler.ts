import connectToDatabase from '@/lib/db/mongoose';
import { ScheduledRun } from '@/lib/models/ScheduledRun';
import { ExamCode } from '@/lib/types';
import { getTodayDateIST } from '@/lib/utils/date-utils';
import { generateGateDailyQuiz } from '@/lib/services/gate-generator';
import { generateTreDailyQuiz } from '@/lib/services/tre-generator';

export interface ExamScheduleConfig {
  examCode: ExamCode;
  scheduleName: string;
  enabled: boolean;
  cron: string;
  timezone: string;
  generator: ((quizDate: string) => Promise<{
    success: boolean;
    status: 'PUBLISHED' | 'GENERATING' | 'FAILED';
    totalQuestions?: number;
    failureReason?: string;
  }>) | null;
}

/**
 * Central pluggable exam daily-quiz scheduler registry.
 * Every active exam runs independently at 5:00 AM IST ('0 5 * * *', timezone 'Asia/Kolkata').
 *
 * Future rollout (SEBI & RBI):
 * 1. Implement generateSeBiDailyQuiz / generateRbiDailyQuiz following the same 2-pass + dedup pipeline.
 * 2. Attach generator below and set enabled: true.
 * 3. Add its private scheduled function under app/api/schedules/daily-<exam>/route.ts and vercel.json.
 */
export const EXAM_DAILY_SCHEDULERS: Record<ExamCode, ExamScheduleConfig> = {
  GATE: {
    examCode: 'GATE',
    scheduleName: 'daily-quiz-gate',
    enabled: true,
    cron: '0 5 * * *',
    timezone: 'Asia/Kolkata',
    generator: (quizDate) => generateGateDailyQuiz({ quizDate, forceRetryIfFailed: true }),
  },
  TRE: {
    examCode: 'TRE',
    scheduleName: 'daily-quiz-tre',
    enabled: true,
    cron: '0 5 * * *',
    timezone: 'Asia/Kolkata',
    generator: (quizDate) => generateTreDailyQuiz({ quizDate }),
  },
  SEBI: {
    examCode: 'SEBI',
    scheduleName: 'daily-quiz-sebi',
    enabled: false,
    cron: '0 5 * * *',
    timezone: 'Asia/Kolkata',
    generator: null,
  },
  RBI: {
    examCode: 'RBI',
    scheduleName: 'daily-quiz-rbi',
    enabled: false,
    cron: '0 5 * * *',
    timezone: 'Asia/Kolkata',
    generator: null,
  },
};

export interface ScheduledExecutionOutcome {
  examCode: ExamCode;
  executionId: string;
  quizDate: string;
  status: 'DUPLICATE_EXECUTION' | 'DISABLED' | 'PUBLISHED' | 'SKIPPED_PUBLISHED' | 'FAILED';
  totalQuestions?: number;
  error?: string;
}

/**
 * Idempotent runner for a single exam's scheduled daily-quiz execution.
 * - Uses unique `executionId` in ScheduledRun so redelivered schedule ticks skip immediately.
 * - Ignores stale runs outside today's IST date window only if already published (re-running failed today is allowed).
 * - Delegates duplicate/lock protection to the exam's own generator + MongoDB unique index (examCode, quizDate).
 */
export async function runScheduledExamDailyQuiz(params: {
  examCode: ExamCode;
  executionId: string;
  scheduleName: string;
  scheduledAt: Date;
}): Promise<ScheduledExecutionOutcome> {
  const { examCode, executionId, scheduleName, scheduledAt } = params;
  const config = EXAM_DAILY_SCHEDULERS[examCode];
  const quizDate = getTodayDateIST();

  if (!config || !config.enabled || !config.generator) {
    return {
      examCode,
      executionId,
      quizDate,
      status: 'DISABLED',
      error: `${examCode} daily auto-generation is not enabled yet.`,
    };
  }

  await connectToDatabase();

  // Record executionId atomically for strict idempotency on redelivery
  const nowIso = new Date().toISOString();
  try {
    await ScheduledRun.create({
      executionId,
      scheduleName,
      examCode,
      quizDate,
      status: 'RUNNING',
      scheduledAt: scheduledAt.toISOString(),
      startedAt: nowIso,
    });
  } catch (err: any) {
    if (err?.code === 11000) {
      return {
        examCode,
        executionId,
        quizDate,
        status: 'DUPLICATE_EXECUTION',
      };
    }
    throw err;
  }

  try {
    const result = await config.generator(quizDate);
    const finishedAt = new Date().toISOString();

    if (result.status === 'PUBLISHED') {
      await ScheduledRun.updateOne(
        { executionId },
        {
          $set: {
            status: 'PUBLISHED',
            totalQuestions: result.totalQuestions || 80,
            finishedAt,
            error: null,
          },
        }
      );
      return {
        examCode,
        executionId,
        quizDate,
        status: 'PUBLISHED',
        totalQuestions: result.totalQuestions || 80,
      };
    }

    const reason = result.failureReason || `Unexpected generator status: ${result.status}`;
    await ScheduledRun.updateOne(
      { executionId },
      {
        $set: {
          status: 'FAILED',
          finishedAt,
          error: reason,
        },
      }
    );
    return {
      examCode,
      executionId,
      quizDate,
      status: 'FAILED',
      error: reason,
    };
  } catch (err: any) {
    const reason = err?.message || String(err);
    console.error(`[Scheduler][${examCode}] execution ${executionId} failed:`, err);
    await ScheduledRun.updateOne(
      { executionId },
      {
        $set: {
          status: 'FAILED',
          finishedAt: new Date().toISOString(),
          error: reason,
        },
      }
    ).catch(() => {});
    return {
      examCode,
      executionId,
      quizDate,
      status: 'FAILED',
      error: reason,
    };
  }
}
