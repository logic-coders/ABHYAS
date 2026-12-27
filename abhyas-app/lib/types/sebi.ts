/* ─── SEBI Grade A – IT Officer: 3-Module Independent Platform Constants ─── */

export type SebiModuleCode = 'SEBI_P1_P2' | 'SEBI_P2_P2' | 'SEBI_P2_P1_ENG';

/**
 * Official sebi.gov.in notification specifications (distinguished clearly from user-configured practice settings).
 * Strictly NO General Awareness, Quantitative Aptitude, or Reasoning modules!
 */
export const SEBI_OFFICIAL_SPECS = {
  sourceLabel: 'Official SEBI Grade A (IT Stream) Information Handouts (sebi.gov.in)',
  phase1IT: {
    code: 'SEBI_P1_P2' as const,
    name: 'Phase I – IT Paper (Paper 2)',
    totalQuestions: 50,
    optionsCount: 5, // A–E in official SEBI handout
    maxMarks: 100,
    durationMinutes: 40,
    positiveMarks: 2,
    negativeMarks: 0.5, // 1/4th
    cutoffPercent: 40,
    note: 'Official pattern: 50 objective IT MCQs, 5 options (A–E), +2.0 / −0.5 (1/4th), 40 minutes, 40% qualifying cutoff.',
  },
  phase2IT: {
    code: 'SEBI_P2_P2' as const,
    name: 'Phase II – IT Paper (Paper 2)',
    totalQuestions: 100,
    optionsCount: 5, // A–E in official 2025 recruitment handout
    maxMarks: 100,
    durationMinutes: 180,
    positiveMarks: 1,
    negativeMarks: 0.25, // 1/4th
    cutoffPercent: 40,
    weightageInPhase2: '2/3rd',
    note: '2025 recruitment pattern: 100 objective IT MCQs, 5 options (A–E), +1.0 / −0.25 (1/4th), 180 minutes, 40% cutoff, 2/3rd Phase II weightage. Cross-check 2026 detailed notification.',
  },
  phase2English: {
    code: 'SEBI_P2_P1_ENG' as const,
    name: 'Phase II – English Descriptive (Paper 1)',
    maxMarks: 100,
    durationMinutes: 60,
    cutoffPercent: 30,
    weightageInPhase2: '1/3rd',
    breakdown: {
      essayMarks: 30,
      precisMarks: 30,
      comprehensionMarks: 40,
    },
    note: 'Official pattern: 100 marks typed online in 60 minutes (Essay ~30M, Précis ~30M at ~1/3rd passage length, Comprehension ~40M), 30% cutoff, 1/3rd Phase II weightage. Exact sub-allocations are configurable in practice.',
  },
};

/**
 * Automated Essay Evaluation practice framework (NOT an official SEBI marking scheme!).
 */
export const SEBI_ESSAY_RUBRIC = [
  { key: 'relevance', label: 'Relevance to topic', weight: 20 },
  { key: 'content', label: 'Content and factual accuracy', weight: 20 },
  { key: 'structure', label: 'Structure and organisation', weight: 15 },
  { key: 'analysis', label: 'Critical analysis', weight: 15 },
  { key: 'grammar', label: 'Grammar', weight: 10 },
  { key: 'vocabulary', label: 'Vocabulary', weight: 10 },
  { key: 'clarity', label: 'Clarity and coherence', weight: 10 },
] as const;

export const SEBI_PRECIS_RUBRIC = [
  { key: 'centralIdea', label: 'Coverage of central idea', weight: 25 },
  { key: 'conciseness', label: 'Conciseness', weight: 15 },
  { key: 'accuracy', label: 'Accuracy (no opinion/distortion)', weight: 20 },
  { key: 'grammar', label: 'Grammar', weight: 10 },
  { key: 'clarity', label: 'Clarity', weight: 10 },
  { key: 'structure', label: 'Logical structure & title', weight: 10 },
  { key: 'wordLimit', label: 'Word-limit compliance (~1/3rd)', weight: 10 },
] as const;

export const SEBI_ENGLISH_DOMAINS = [
  'Indian Economy',
  'Banking and Financial System',
  'Financial Markets',
  'SEBI and Capital Market Regulation',
  'Monetary and Fiscal Policy',
  'Inflation and Economic Growth',
  'Digital Banking and FinTech',
  'Artificial Intelligence',
  'Cybersecurity',
  'Data Privacy',
  'Technology in Financial Services',
  'Digital India',
  'Financial Inclusion',
  'Corporate Governance',
  'Sustainable Development',
  'Global Economic Developments',
  'Emerging Technology and its Economic Impact',
] as const;

export type SebiEnglishDomain = (typeof SEBI_ENGLISH_DOMAINS)[number];

export interface SebiItStudyTopic {
  slug: string;
  paperCode: 'SEBI_P1_P2' | 'SEBI_P2_P2';
  subjectCode: string;
  subjectName: string;
  topic: string;
  subtopics: string[];
  isOfficialSyllabus: boolean;
  definitionAndOverview: string;
  detailedExplanation: string[];
  internalWorking: string[];
  syntaxOrExamples: string[];
  keyDistinctions: { termA: string; termB: string; difference: string }[];
  diagram?: string;
  codeExample?: { lang: string; title: string; code: string; output: string };
  complexityTable?: { operation: string; time: string; space: string }[];
  numericalOrDryRun: { title: string; problem: string; steps: string[]; answer: string };
  commonTraps: string[];
  shortcuts?: string[];
  miniMcq: { question: string; options: string[]; correct: string; explanation: string };
}
