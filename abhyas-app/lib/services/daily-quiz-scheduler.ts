import connectToDatabase from '@/lib/db/mongoose';
import { ScheduledRun } from '@/lib/models/ScheduledRun';
import { ExamCode } from '@/lib/types';
import { getTodayDateIST } from '@/lib/utils/date-utils';
import { generateGateDailyQuiz } from '@/lib/services/gate-generator';
import { generateTreDailyQuiz } from '@/lib/services/tre-generator';
import { generateSebiP1DailyQuiz } from '@/lib/services/sebi-p1-generator';
import { generateSebiP2DailyQuiz } from '@/lib/services/sebi-p2-generator';
import { generateRbiFullMock170, RBI_FULL_PAPER_CODE } from '@/lib/services/rbi-mock-generator';

export type SchedulerKey = 'GATE' | 'TRE' | 'SEBI_P1' | 'SEBI_P2' | 'RBI';

export interface ExamScheduleConfig {
  key: SchedulerKey;
  label: string;
  examCode: ExamCode;
  paperCode: string;
  scheduleName: string;
  enabled: boolean;
  cron: string;
  timezone: string;
  generator: ((quizDate: string) => Promise<{
    success: boolean;
    status: 'PUBLISHED' | 'GENERATING' | 'PARTIAL' | 'FAILED';
    totalQuestions?: number;
    failureReason?: string;
  }>) | null;
}

/**
 * Central pluggable exam daily-quiz scheduler registry.
 * Every active paper runs independently at 5:00 AM IST ('0 5 * * *', timezone 'Asia/Kolkata').
 *
 * SEBI Grade A – IT Technical Paper 2 ONLY:
 * - SEBI_P1 (SEBI_P1_P2): Phase I Paper 2 — 50 MCQs (A–E), 40m, +2.0/−0.5
 * - SEBI_P2 (SEBI_P2_P2): Phase II Paper 2 — 100 Objective MCQs (A–E), 180m, +1.0/−0.25
 */
export const EXAM_DAILY_SCHEDULERS: Record<SchedulerKey, ExamScheduleConfig> = {
  GATE: {
    key: 'GATE',
    label: 'GATE CS/IT',
    examCode: 'GATE',
    paperCode: 'DEFAULT',
    scheduleName: 'daily-quiz-gate',
    enabled: true,
    cron: '0 5 * * *',
    timezone: 'Asia/Kolkata',
    generator: (quizDate) => generateGateDailyQuiz({ quizDate, forceRetryIfFailed: true }),
  },
  TRE: {
    key: 'TRE',
    label: 'TRE Bilingual',
    examCode: 'TRE',
    paperCode: 'DEFAULT',
    scheduleName: 'daily-quiz-tre',
    enabled: true,
    cron: '0 5 * * *',
    timezone: 'Asia/Kolkata',
    generator: (quizDate) => generateTreDailyQuiz({ quizDate }),
  },
  SEBI_P1: {
    key: 'SEBI_P1',
    label: 'SEBI P1 IT',
    examCode: 'SEBI',
    paperCode: 'SEBI_P1_P2',
    scheduleName: 'daily-quiz-sebi-p1',
    enabled: true,
    cron: '0 5 * * *',
    timezone: 'Asia/Kolkata',
    generator: (quizDate) => generateSebiP1DailyQuiz({ quizDate }),
  },
  SEBI_P2: {
    key: 'SEBI_P2',
    label: 'SEBI P2 IT',
    examCode: 'SEBI',
    paperCode: 'SEBI_P2_P2',
    scheduleName: 'daily-quiz-sebi-p2',
    enabled: true,
    cron: '0 5 * * *',
    timezone: 'Asia/Kolkata',
    generator: (quizDate) => generateSebiP2DailyQuiz({ quizDate }),
  },
  RBI: {
    key: 'RBI',
    label: 'RBI Grade A',
    examCode: 'RBI',
    paperCode: RBI_FULL_PAPER_CODE,
    scheduleName: 'daily-quiz-rbi',
    enabled: true,
    cron: '0 5 * * *',
    timezone: 'Asia/Kolkata',
    generator: (quizDate) => generateRbiFullMock170({ quizDate }),
  },
};

export interface ScheduledExecutionOutcome {
  examCode: ExamCode;
  paperCode: string;
  executionId: string;
  quizDate: string;
  status: 'DUPLICATE_EXECUTION' | 'DISABLED' | 'PUBLISHED' | 'SKIPPED_PUBLISHED' | 'FAILED';
  totalQuestions?: number;
  error?: string;
}

/**
 * Idempotent runner for a single exam/paper's scheduled daily-quiz execution.
 * - Uses unique `executionId` in ScheduledRun so redelivered schedule ticks skip immediately.
 * - Delegates duplicate/lock protection to the exam's generator + MongoDB unique index
 *   (examCode, paperCode, quizDate).
 */
export async function runScheduledExamDailyQuiz(params: {
  examCode: ExamCode;
  paperCode?: string;
  schedulerKey?: SchedulerKey;
  executionId: string;
  scheduleName: string;
  scheduledAt: Date;
}): Promise<ScheduledExecutionOutcome> {
  const { examCode, executionId, scheduleName, scheduledAt } = params;
  const resolvedPaperCode = params.paperCode || 'DEFAULT';
  const config =
    (params.schedulerKey ? EXAM_DAILY_SCHEDULERS[params.schedulerKey] : undefined) ||
    Object.values(EXAM_DAILY_SCHEDULERS).find(
      (s) => s.examCode === examCode && s.paperCode === resolvedPaperCode
    );
  const quizDate = getTodayDateIST();

  if (!config || !config.enabled || !config.generator) {
    return {
      examCode,
      paperCode: resolvedPaperCode,
      executionId,
      quizDate,
      status: 'DISABLED',
      error: `${examCode} (${resolvedPaperCode}) daily auto-generation is not enabled yet.`,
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
      paperCode: config.paperCode,
      quizDate,
      status: 'RUNNING',
      scheduledAt: scheduledAt.toISOString(),
      startedAt: nowIso,
    });
  } catch (err: any) {
    if (err?.code === 11000) {
      return {
        examCode,
        paperCode: config.paperCode,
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
            totalQuestions: result.totalQuestions ?? 0,
            finishedAt,
            error: null,
          },
        }
      );
      return {
        examCode,
        paperCode: config.paperCode,
        executionId,
        quizDate,
        status: 'PUBLISHED',
        totalQuestions: result.totalQuestions ?? 0,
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
      paperCode: config.paperCode,
      executionId,
      quizDate,
      status: 'FAILED',
      error: reason,
    };
  } catch (err: any) {
    const reason = err?.message || String(err);
    console.error(`[Scheduler][${config.key}] execution ${executionId} failed:`, err);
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
      paperCode: config.paperCode,
      executionId,
      quizDate,
      status: 'FAILED',
      error: reason,
    };
  }
}
