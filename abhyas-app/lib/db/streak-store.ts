import connectToDatabase from '@/lib/db/mongoose';
import { Streak } from '@/lib/models/Streak';
import { ExamCode } from '@/lib/types';
import { getTodayDateIST, getYesterdayDateIST } from '@/lib/utils/date-utils';

export interface StreakSummary {
  examCode: ExamCode;
  currentStreak: number;
  longestStreak: number;
  lastCompletedDate: string | null;
  completedDates: string[];
  totalCompletedDays: number;
  isTodayCompleted: boolean;
}

export async function getExamStreak(userId: string, examCode: ExamCode): Promise<StreakSummary> {
  await connectToDatabase();
  const doc = await Streak.findOne({ userId, examCode }).lean() as any;
  const today = getTodayDateIST();
  const yesterday = getYesterdayDateIST();

  if (!doc) {
    return {
      examCode,
      currentStreak: 0,
      longestStreak: 0,
      lastCompletedDate: null,
      completedDates: [],
      totalCompletedDays: 0,
      isTodayCompleted: false,
    };
  }

  const completedDates: string[] = Array.isArray(doc.completedDates) ? doc.completedDates : [];
  const lastDate: string | null = doc.lastCompletedDate || null;
  // Active streak resets visually to 0 if user missed yesterday and hasn't completed today
  const effectiveCurrent =
    lastDate === today || lastDate === yesterday ? (doc.currentStreak || 0) : 0;

  return {
    examCode,
    currentStreak: effectiveCurrent,
    longestStreak: doc.longestStreak || 0,
    lastCompletedDate: lastDate,
    completedDates,
    totalCompletedDays: doc.totalCompletedDays ?? completedDates.length,
    isTodayCompleted: lastDate === today,
  };
}

/**
 * Records a completed daily streak day strictly for (userId, examCode).
 * Idempotent for the same quizDate (retaking never double-counts).
 */
export async function recordExamStreakCompletion(
  userId: string,
  examCode: ExamCode,
  quizDate: string = getTodayDateIST(),
  session?: any
): Promise<StreakSummary> {
  await connectToDatabase();
  const yesterday = getYesterdayDateIST();
  const now = new Date().toISOString();

  const existing = await Streak.findOne({ userId, examCode }).session(session || null).lean() as any;
  const prevHistory: string[] = Array.isArray(existing?.completedDates) ? existing.completedDates : [];
  const alreadyCompleted = existing?.lastCompletedDate === quizDate || prevHistory.includes(quizDate);

  let currentStreak = existing?.currentStreak || 0;
  let longestStreak = existing?.longestStreak || 0;
  let lastCompletedDate = existing?.lastCompletedDate || null;
  let completedDates = prevHistory;

  if (!alreadyCompleted) {
    if (lastCompletedDate === yesterday) {
      currentStreak = currentStreak + 1;
    } else if (lastCompletedDate && lastCompletedDate > quizDate) {
      // Backdated completion guard: don't rewind lastCompletedDate
    } else {
      currentStreak = 1;
    }

    if (!lastCompletedDate || quizDate >= lastCompletedDate) {
      lastCompletedDate = quizDate;
    }

    if (currentStreak > longestStreak) {
      longestStreak = currentStreak;
    }

    completedDates = Array.from(new Set([...prevHistory, quizDate])).sort();

    await Streak.findOneAndUpdate(
      { userId, examCode },
      {
        $set: {
          currentStreak,
          longestStreak,
          lastCompletedDate,
          completedDates,
          totalCompletedDays: completedDates.length,
          updatedAt: now,
        },
      },
      { upsert: true, returnDocument: 'after', session: session || undefined }
    );
  }

  const today = getTodayDateIST();
  return {
    examCode,
    currentStreak,
    longestStreak,
    lastCompletedDate,
    completedDates,
    totalCompletedDays: completedDates.length,
    isTodayCompleted: lastCompletedDate === today,
  };
}

export async function getAllExamStreaksForUser(userId: string): Promise<Record<ExamCode, StreakSummary>> {
  await connectToDatabase();
  const docs = await Streak.find({ userId }).lean() as any[];
  const today = getTodayDateIST();
  const yesterday = getYesterdayDateIST();

  const empty = (code: ExamCode): StreakSummary => ({
    examCode: code,
    currentStreak: 0,
    longestStreak: 0,
    lastCompletedDate: null,
    completedDates: [],
    totalCompletedDays: 0,
    isTodayCompleted: false,
  });

  const out: Record<ExamCode, StreakSummary> = {
    TRE: empty('TRE'),
    GATE: empty('GATE'),
    SEBI: empty('SEBI'),
    RBI: empty('RBI'),
  };

  for (const doc of docs) {
    const code = doc.examCode as ExamCode;
    if (out[code]) {
      const dates: string[] = Array.isArray(doc.completedDates) ? doc.completedDates : [];
      const lastDate: string | null = doc.lastCompletedDate || null;
      out[code] = {
        examCode: code,
        currentStreak: lastDate === today || lastDate === yesterday ? (doc.currentStreak || 0) : 0,
        longestStreak: doc.longestStreak || 0,
        lastCompletedDate: lastDate,
        completedDates: dates,
        totalCompletedDays: doc.totalCompletedDays ?? dates.length,
        isTodayCompleted: lastDate === today,
      };
    }
  }

  return out;
}
