import {
  SEBI_P1_SUBJECTS,
  SEBI_P2_SUBJECTS,
  SebiPaperCode,
  getSebiP1DailyCounts,
} from '@/lib/types';

export interface SebiCurriculumStage {
  stage: number;
  name: string;
  dayRange: string;
  weeksLabel: string;
  easyRatio: number;
  mediumRatio: number;
  hardRatio: number;
  goal: string;
}

/**
 * Structured 13-week preparation roadmap anchored to 2026-12-27 targeting the March 2027 SEBI Grade A IT exam window.
 * Ensures every daily quiz progresses systematically through the entire official IT Paper 2 syllabus instead of random sampling.
 */
export const SEBI_ROADMAP_STAGES: SebiCurriculumStage[] = [
  {
    stage: 1,
    name: 'Foundation & Core IT Mastery',
    dayRange: 'Days 1–28',
    weeksLabel: 'Weeks 1–4 (Late Dec – Jan)',
    easyRatio: 0.35,
    mediumRatio: 0.50,
    hardRatio: 0.15,
    goal: 'Lock down every syllabus pillar: C/C++/Java syntax & OOPs, DBMS normal forms, SQL essentials, Python/R, core DS, networking layers, security basics, DW schemas & Linux commands.',
  },
  {
    stage: 2,
    name: 'Weightage Mastery & Code Tracing',
    dayRange: 'Days 29–56',
    weeksLabel: 'Weeks 5–8 (Late Jan – Feb)',
    easyRatio: 0.20,
    mediumRatio: 0.50,
    hardRatio: 0.30,
    goal: 'Sharpen high-weightage PYQ hotspots: 30% Java/C/C++ dry-run tracing, complex SQL joins/subqueries, subnetting, AVL/Heaps/DP/Graphs, OWASP/PKI & debugging/complexity MCQs.',
  },
  {
    stage: 3,
    name: 'Elevated Difficulty & Edge Cases',
    dayRange: 'Days 57–77',
    weeksLabel: 'Weeks 9–11 (Late Feb – Mid Mar)',
    easyRatio: 0.10,
    mediumRatio: 0.45,
    hardRatio: 0.45,
    goal: 'Push slightly ABOVE official SEBI difficulty: tricky edge cases, multi-concept traps, debugging & error identification, logic-flow completion, and tight complexity analysis.',
  },
  {
    stage: 4,
    name: 'March Full Exam-Standard Mock Sprints',
    dayRange: 'Days 78+',
    weeksLabel: 'Weeks 12+ (March Exam Window)',
    easyRatio: 0.15,
    mediumRatio: 0.45,
    hardRatio: 0.40,
    goal: 'Full-syllabus realistic mock calibration matching exact SEBI Grade A IT Phase I (50 MCQs/40m, +2/−0.5) and Phase II (100 MCQs/180m, +1/−0.25) exam pressure.',
  },
];

const ANCHOR_UTC_MS = Date.UTC(2026, 11, 27); // 2026-12-27 IST = Day 1

export function getSebiDayNumber(quizDate: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(quizDate);
  if (!m) return 1;
  const targetMs = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const diff = Math.floor((targetMs - ANCHOR_UTC_MS) / 86400000);
  return Math.max(1, diff + 1);
}

export function getSebiStageForDay(dayNumber: number): SebiCurriculumStage {
  if (dayNumber <= 28) return SEBI_ROADMAP_STAGES[0];
  if (dayNumber <= 56) return SEBI_ROADMAP_STAGES[1];
  if (dayNumber <= 77) return SEBI_ROADMAP_STAGES[2];
  return SEBI_ROADMAP_STAGES[3];
}

export interface SebiCurriculumDayPlan {
  quizDate: string;
  paperCode: SebiPaperCode;
  dayNumber: number;
  weekNumber: number;
  stage: number;
  stageName: string;
  stageGoal: string;
  focusSummary: string;
  difficultyCounts: (total: number) => { easy: number; medium: number; hard: number };
  focusTopicBySubject: Record<string, string>;
}

/**
 * Deterministic daily curriculum plan for either Phase I Paper 2 or Phase II Paper 2.
 * Cycles cleanly through each subject's official topic list so EVERY topic receives systematic coverage before March.
 */
export function getSebiCurriculumDay(
  quizDate: string,
  paperCode: SebiPaperCode
): SebiCurriculumDayPlan {
  const dayNumber = getSebiDayNumber(quizDate);
  const weekNumber = Math.ceil(dayNumber / 7);
  const stageObj = getSebiStageForDay(dayNumber);
  const subjects = paperCode === 'SEBI_P1_P2' ? SEBI_P1_SUBJECTS : SEBI_P2_SUBJECTS;

  const focusTopicBySubject: Record<string, string> = {};
  const highlights: string[] = [];

  for (const subj of subjects) {
    const topicIdx = (dayNumber - 1 + subj.order - 1) % subj.topics.length;
    const topic = subj.topics[topicIdx];
    focusTopicBySubject[subj.code] = topic;
    if (highlights.length < 3) {
      const cleanUnit = topic
        .replace(/\s*\([^)]*\)/g, '')
        .split(',')[0]
        .trim()
        .slice(0, 44);
      highlights.push(`${subj.shortName}: ${cleanUnit}`);
    }
  }

  const difficultyCounts = (total: number) => {
    const easy = Math.max(total >= 5 ? 1 : 0, Math.round(total * stageObj.easyRatio));
    const hard = Math.max(total >= 5 ? 1 : 0, Math.round(total * stageObj.hardRatio));
    const medium = Math.max(0, total - easy - hard);
    return { easy, medium, hard };
  };

  const p1Counts = paperCode === 'SEBI_P1_P2' ? getSebiP1DailyCounts(quizDate) : null;
  const dwCount = p1Counts?.find((c) => c.code === 'DW')?.count ?? 3;
  const shellCount = p1Counts?.find((c) => c.code === 'SHELL')?.count ?? 2;

  const focusSummary =
    paperCode === 'SEBI_P1_P2'
      ? `Week ${weekNumber} (Day ${dayNumber}) • ${stageObj.name} • DW:${dwCount}/Shell:${shellCount} • ${highlights.join(' | ')}`
      : `Week ${weekNumber} (Day ${dayNumber}) • ${stageObj.name} • 100 MCQs (DS:40/ALGO:30/OOP:20/STR:10) • ${highlights.join(' | ')}`;

  return {
    quizDate,
    paperCode,
    dayNumber,
    weekNumber,
    stage: stageObj.stage,
    stageName: stageObj.name,
    stageGoal: stageObj.goal,
    focusSummary,
    difficultyCounts,
    focusTopicBySubject,
  };
}

export function getSebiRoadmapOverview(todayDate: string) {
  const dayNumber = getSebiDayNumber(todayDate);
  const currentStage = getSebiStageForDay(dayNumber);
  const targetExamDate = '2027-03-20';
  const daysRemaining = Math.max(
    0,
    Math.floor(
      (Date.UTC(2027, 2, 20) -
        Date.UTC(
          Number(todayDate.slice(0, 4)),
          Number(todayDate.slice(5, 7)) - 1,
          Number(todayDate.slice(8, 10))
        )) /
        86400000
    )
  );
  const p1Plan = getSebiCurriculumDay(todayDate, 'SEBI_P1_P2');
  const p2Plan = getSebiCurriculumDay(todayDate, 'SEBI_P2_P2');

  return {
    anchorDate: '2026-12-27',
    targetExamDate,
    dayNumber,
    weekNumber: Math.ceil(dayNumber / 7),
    daysRemaining,
    currentStage,
    stages: SEBI_ROADMAP_STAGES,
    todayFocus: {
      phase1: p1Plan.focusSummary,
      phase2: p2Plan.focusSummary,
      phase1Topics: p1Plan.focusTopicBySubject,
      phase2Topics: p2Plan.focusTopicBySubject,
    },
  };
}
