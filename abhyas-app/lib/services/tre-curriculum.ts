import {
  TRE_GS_TOTAL_DAILY_QUOTA,
  TRE_GS_UNITS,
  TRE_MUSIC_CATEGORIES,
  TRE_MUSIC_UNITS,
  TreGsUnitDefinition,
  TreMusicCategory,
  TreMusicDifficulty,
  TreMusicUnitCode,
  TreMusicUnitDefinition,
} from '@/lib/data/tre-music-syllabus';

export interface TreMusicStageDefinition {
  stage: number;
  name: string;
  nameHi: string;
  dayRange: string;
  goal: string;
  difficultyRatios: Record<TreMusicDifficulty, number>;
}

/**
 * 4-Stage Progressive BPSC TRE Music Preparation Roadmap.
 * Calibrated to remain grounded in actual BPSC TRE 2.0/3.0 standard,
 * progressively pushing slightly ABOVE the historical average in Stages 3 & 4.
 * Target exam date is configurable via TRE_TARGET_EXAM_DATE (default: null since TRE 4.0 date is unannounced).
 */
export const TRE_MUSIC_ROADMAP_STAGES: TreMusicStageDefinition[] = [
  {
    stage: 1,
    name: 'Foundation',
    nameHi: 'आधार निर्माण (Foundation)',
    dayRange: 'Days 1–20',
    goal: 'Build core BPSC TRE concepts in simple, clear language across Part A (Math, History, Geography, Science, Current Affairs) and Part B (Music) at Medium-to-Hard exam standard.',
    difficultyRatios: { easy: 0, medium: 0.40, hard: 0.35, advanced: 0.25 },
  },
  {
    stage: 2,
    name: 'Syllabus Coverage',
    nameHi: 'पूर्ण पाठ्यक्रम कवरेज',
    dayRange: 'Days 21–50',
    goal: 'Systematically cover every Part A & Part B syllabus topic using historical BPSC TRE weightage with Medium-to-Hard conceptual rigor.',
    difficultyRatios: { easy: 0, medium: 0.40, hard: 0.35, advanced: 0.25 },
  },
  {
    stage: 3,
    name: 'Advanced Examination Practice',
    nameHi: 'उच्चस्तरीय परीक्षा अभ्यास',
    dayRange: 'Days 51–80',
    goal: 'Deepen analytical accuracy across statement comparisons, numerical problems, Samprakriti ragas, Layakari math & verified Current Affairs.',
    difficultyRatios: { easy: 0, medium: 0.40, hard: 0.35, advanced: 0.25 },
  },
  {
    stage: 4,
    name: 'Final Revision',
    nameHi: 'अंतिम पुनरावृत्ति (Final Revision)',
    dayRange: 'Days 81+',
    goal: 'High-yield historical weightage sprint reinforcing Mathematics, History, Geography, Science, Current Affairs, and all 10 Music units.',
    difficultyRatios: { easy: 0, medium: 0.40, hard: 0.35, advanced: 0.25 },
  },
];

const ANCHOR_UTC_MS = Date.UTC(2026, 11, 28); // 2026-12-28 IST = Day 1 of upgraded Music engine

export function getTreMusicTargetExamDate(): string | null {
  const raw = process.env.TRE_TARGET_EXAM_DATE?.trim() || '';
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
}

export function getTreMusicDayNumber(quizDate: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(quizDate);
  if (!m) return 1;
  const targetMs = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Math.max(1, Math.floor((targetMs - ANCHOR_UTC_MS) / 86400000) + 1);
}

export function getTreMusicStageForDate(quizDate: string, targetExamDate?: string | null): TreMusicStageDefinition {
  const dayNumber = getTreMusicDayNumber(quizDate);

  // If an official target exam date is configured, shift dynamically into Stage 4 in the final 14 days
  const tDate = targetExamDate === undefined ? getTreMusicTargetExamDate() : targetExamDate;
  if (tDate && /^\d{4}-\d{2}-\d{2}$/.test(tDate) && /^\d{4}-\d{2}-\d{2}$/.test(quizDate)) {
    const daysLeft = Math.floor(
      (Date.UTC(Number(tDate.slice(0, 4)), Number(tDate.slice(5, 7)) - 1, Number(tDate.slice(8, 10))) -
        Date.UTC(Number(quizDate.slice(0, 4)), Number(quizDate.slice(5, 7)) - 1, Number(quizDate.slice(8, 10)))) /
        86400000
    );
    if (daysLeft >= 0 && daysLeft <= 14) return TRE_MUSIC_ROADMAP_STAGES[3];
    if (daysLeft > 14 && daysLeft <= 35) return TRE_MUSIC_ROADMAP_STAGES[2];
  }

  if (dayNumber <= 20) return TRE_MUSIC_ROADMAP_STAGES[0];
  if (dayNumber <= 50) return TRE_MUSIC_ROADMAP_STAGES[1];
  if (dayNumber <= 80) return TRE_MUSIC_ROADMAP_STAGES[2];
  return TRE_MUSIC_ROADMAP_STAGES[3];
}

export function allocateDifficultyCounts(
  total: number,
  ratios: Record<TreMusicDifficulty, number>
): Record<TreMusicDifficulty, number> {
  const raw = {
    easy: total * ratios.easy,
    medium: total * ratios.medium,
    hard: total * ratios.hard,
    advanced: total * ratios.advanced,
  };
  const out: Record<TreMusicDifficulty, number> = {
    easy: Math.floor(raw.easy),
    medium: Math.floor(raw.medium),
    hard: Math.floor(raw.hard),
    advanced: Math.floor(raw.advanced),
  };
  let rem = total - (out.easy + out.medium + out.hard + out.advanced);
  const order = (Object.keys(raw) as TreMusicDifficulty[]).sort(
    (a, b) => raw[b] - Math.floor(raw[b]) - (raw[a] - Math.floor(raw[a]))
  );
  let i = 0;
  while (rem > 0) {
    out[order[i % order.length]]++;
    rem--;
    i++;
  }
  return out;
}

export interface TreMusicUnitBatchPlan {
  unit: TreMusicUnitDefinition;
  subtopicFocus: string;
  secondaryHotspot: string;
  categoryFocus: TreMusicCategory[];
  count: number;
  difficultyCounts: Record<TreMusicDifficulty, number>;
}

export interface TreMusicCurriculumDayPlan {
  quizDate: string;
  dayNumber: number;
  weekNumber: number;
  stage: number;
  stageName: string;
  stageGoal: string;
  targetExamDate: string | null;
  totalQuestions: number; // Always 80
  overallDifficultyCounts: Record<TreMusicDifficulty, number>;
  focusSummary: string;
  unitPlans: TreMusicUnitBatchPlan[];
}

/**
 * Deterministic daily Music plan covering ALL 10 official syllabus units
 * weighted according to historical TRE 2.0/3.0 review ranges (summing to EXACTLY 80 questions).
 */
export function getTreMusicCurriculumDay(quizDate: string, targetExamDate?: string | null): TreMusicCurriculumDayPlan {
  const dayNumber = getTreMusicDayNumber(quizDate);
  const weekNumber = Math.ceil(dayNumber / 7);
  const resolvedTarget = targetExamDate === undefined ? getTreMusicTargetExamDate() : targetExamDate;
  const stageObj = getTreMusicStageForDate(quizDate, resolvedTarget);

  const unitPlans: TreMusicUnitBatchPlan[] = TRE_MUSIC_UNITS.map((unit) => {
    const subIdx = (dayNumber - 1 + unit.order - 1) % unit.subtopics.length;
    const hotIdx = (dayNumber - 1 + unit.order) % unit.pyqHotspots.length;
    const primaryCat = unit.recommendedCategories[(dayNumber - 1 + unit.order) % unit.recommendedCategories.length];
    const extraCat = TRE_MUSIC_CATEGORIES[(dayNumber + unit.order) % TRE_MUSIC_CATEGORIES.length].key;
    const categoryFocus = Array.from(new Set<TreMusicCategory>([primaryCat, ...unit.recommendedCategories.slice(0, 2), extraCat]));

    return {
      unit,
      subtopicFocus: unit.subtopics[subIdx],
      secondaryHotspot: unit.pyqHotspots[hotIdx],
      categoryFocus,
      count: unit.dailyQuota,
      difficultyCounts: allocateDifficultyCounts(unit.dailyQuota, stageObj.difficultyRatios),
    };
  });

  const overallDifficultyCounts = allocateDifficultyCounts(80, stageObj.difficultyRatios);
  const topFocus = unitPlans
    .slice(0, 3)
    .map((p) => `${p.unit.shortName}: ${p.subtopicFocus.split(':')[0].slice(0, 28)}`)
    .join(' | ');

  return {
    quizDate,
    dayNumber,
    weekNumber,
    stage: stageObj.stage,
    stageName: stageObj.name,
    stageGoal: stageObj.goal,
    targetExamDate: resolvedTarget,
    totalQuestions: 80,
    overallDifficultyCounts,
    focusSummary: `Stage ${stageObj.stage} (${stageObj.name}) • Week ${weekNumber} Day ${dayNumber} • ${topFocus}`,
    unitPlans,
  };
}

export function getTreMusicRoadmapOverview(todayDate: string) {
  const plan = getTreMusicCurriculumDay(todayDate);
  const daysRemaining = plan.targetExamDate
    ? Math.max(
        0,
        Math.floor(
          (Date.UTC(
            Number(plan.targetExamDate.slice(0, 4)),
            Number(plan.targetExamDate.slice(5, 7)) - 1,
            Number(plan.targetExamDate.slice(8, 10))
          ) -
            Date.UTC(
              Number(todayDate.slice(0, 4)),
              Number(todayDate.slice(5, 7)) - 1,
              Number(todayDate.slice(8, 10))
            )) /
            86400000
        )
      )
    : null;

  return {
    anchorDate: '2026-12-28',
    targetExamDate: plan.targetExamDate,
    targetExamDateNote: plan.targetExamDate
      ? `Configured target exam date: ${plan.targetExamDate}`
      : 'BPSC TRE 4.0 exam date is officially unannounced (set TRE_TARGET_EXAM_DATE env var when announced to auto-shift into Final Revision).',
    daysRemaining,
    dayNumber: plan.dayNumber,
    weekNumber: plan.weekNumber,
    currentStage: TRE_MUSIC_ROADMAP_STAGES[plan.stage - 1],
    stages: TRE_MUSIC_ROADMAP_STAGES,
    todayDifficultyMix: plan.overallDifficultyCounts,
    todayFocusSummary: plan.focusSummary,
    todayUnitAllocations: plan.unitPlans.map((u) => ({
      code: u.unit.code as TreMusicUnitCode,
      name: u.unit.name,
      shortName: u.unit.shortName,
      dailyQuota: u.count,
      subtopicFocus: u.subtopicFocus,
      secondaryHotspot: u.secondaryHotspot,
    })),
    gsAllocations: getTreGsCurriculumDay(todayDate).gsPlans.map((g) => ({
      code: g.unit.code,
      shortName: g.unit.shortName,
      dailyQuota: g.count,
      historicalWeightRange: g.unit.historicalWeightRange,
      subtopicFocus: g.subtopicFocus,
    })),
  };
}

export interface TreGsUnitBatchPlan {
  unit: TreGsUnitDefinition;
  subtopicFocus: string;
  secondaryHotspot: string;
  count: number;
  difficultyCounts: Record<TreMusicDifficulty, number>;
}

/**
 * Deterministic daily Part A plan (EXACT 40 questions/day across 5 mandatory subjects):
 * Math 10 + History 8 + Geography 7 + General Science 8 + Current Affairs 7 = 40.
 * Zero Reasoning! Strictly Medium (40%) / Moderate-to-Difficult (35%) / Hard (25%).
 */
export function getTreGsCurriculumDay(quizDate: string, targetExamDate?: string | null): {
  quizDate: string;
  dayNumber: number;
  weekNumber: number;
  stage: number;
  stageName: string;
  totalQuestions: number; // Always 40
  gsPlans: TreGsUnitBatchPlan[];
} {
  const dayNumber = getTreMusicDayNumber(quizDate);
  const weekNumber = Math.ceil(dayNumber / 7);
  const resolvedTarget = targetExamDate === undefined ? getTreMusicTargetExamDate() : targetExamDate;
  const stageObj = getTreMusicStageForDate(quizDate, resolvedTarget);

  const gsPlans: TreGsUnitBatchPlan[] = TRE_GS_UNITS.map((unit) => {
    const subIdx = (dayNumber - 1 + unit.order - 1) % unit.subtopics.length;
    const hotIdx = (dayNumber - 1 + unit.order) % unit.pyqHotspots.length;
    return {
      unit,
      subtopicFocus: unit.subtopics[subIdx],
      secondaryHotspot: unit.pyqHotspots[hotIdx],
      count: unit.dailyQuota,
      difficultyCounts: allocateDifficultyCounts(unit.dailyQuota, stageObj.difficultyRatios),
    };
  });

  return {
    quizDate,
    dayNumber,
    weekNumber,
    stage: stageObj.stage,
    stageName: stageObj.name,
    totalQuestions: TRE_GS_TOTAL_DAILY_QUOTA, // 40
    gsPlans,
  };
}
