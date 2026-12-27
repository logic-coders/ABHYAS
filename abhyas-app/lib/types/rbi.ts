/* ─── RBI Grade A – General Stream Types, Pattern Distinctions & Syllabus Metadata ─── */

export type RbiSubjectCode = 'QA' | 'ENG' | 'REAS' | 'GA';
export type RbiDifficulty = 'easy' | 'medium' | 'hard';
export type RbiEssayLevel = 1 | 2 | 3;

export const RBI_SUBJECT_CODES: RbiSubjectCode[] = ['QA', 'ENG', 'REAS', 'GA'];

/**
 * Officially verified notification details (RBISB/DA/03/2026-27, released Dec 4, 2026 on rbi.org.in).
 * Always displayed distinctly from user-configurable practice settings.
 */
export const RBI_OFFICIAL_NOTIFICATION = {
  advtNo: 'RBISB/DA/03/2026-27',
  postTitle: "Officers in Grade 'A' (DR) – General (CSG Cadre), Panel Year 2026",
  notificationDate: '2026-12-04',
  phase1ExamDate: '2027-01-18',
  vacancies: 40,
  sourceLabel: 'Official RBI Recruitment Notice (rbi.org.in)',
  paper1: {
    totalQuestions: 170,
    maxMarks: 170,
    totalDurationMinutes: 135,
    negativeMarkFraction: 1 / 3,
    negativeMarkLabel: '1/3rd (≈ −0.33 per wrong answer)',
    sectionalDurationsMinutes: { REAS: 45, QA: 45, GA: 30, ENG: 15 } as Record<RbiSubjectCode, number>,
  },
  paper2: {
    maxMarks: 30,
    durationMinutes: 45,
    officialStructureNote:
      'Notification describes 30 marks typed English Descriptive (2 short essays × 10M + 1 précis × 10M in 45 mins). Always cross-check the latest RBI Information Handout before exam day.',
  },
};

/**
 * Requested working practice configuration (clearly distinguished from official notification defaults).
 * Preserves the exact 170-question Paper I distribution and two-essay 30-mark Paper II simulator.
 */
export const RBI_PRACTICE_CONFIG = {
  label: 'User-Configured Practice Mode',
  paper1: {
    totalQuestions: 170,
    distribution: {
      QA: 50,
      ENG: 20,
      REAS: 50,
      GA: 50,
    } as Record<RbiSubjectCode, number>,
    defaultDurationMinutes: 135,
    defaultNegativeMark: 0.3333, // 1/3rd matching RBISB/DA/03/2026-27
    allowedNegativeMarks: [
      { label: 'Official 1/3rd (−0.33)', value: 0.3333 },
      { label: 'Standard 1/4th (−0.25)', value: 0.25 },
      { label: 'Practice: No Penalty (0)', value: 0 },
    ],
  },
  paper2: {
    essayCount: 2,
    defaultTotalMarks: 30,
    defaultMarksPerEssay: 15,
    defaultDurationMinutes: 45,
    defaultMinWords: 200,
    defaultMaxWords: 450,
    note: 'Working practice simulator: 2 essays × 15 marks = 30 marks (configurable timer & word targets).',
  },
};

export const RBI_FULL_MOCK_COUNTS: { code: RbiSubjectCode; count: number }[] = [
  { code: 'QA', count: 50 },
  { code: 'ENG', count: 20 },
  { code: 'REAS', count: 50 },
  { code: 'GA', count: 50 },
];

export interface RbiSubjectMeta {
  code: RbiSubjectCode;
  name: string;
  shortName: string;
  icon: string;
  color: string;
  order: number;
  fullMockCount: number;
  officialMinutes: number;
  description: string;
  topics: string[];
}

export const RBI_SUBJECTS: RbiSubjectMeta[] = [
  {
    code: 'QA',
    name: 'Quantitative Aptitude',
    shortName: 'Quant',
    icon: '📐',
    color: '#f59e0b',
    order: 1,
    fullMockCount: 50,
    officialMinutes: 45,
    description: '21 core topics with formulas, step-by-step numericals, shortcuts & limitations, common calculation traps, and graded MCQs.',
    topics: [
      'Number System',
      'Simplification and Approximation',
      'Percentage',
      'Ratio and Proportion',
      'Average',
      'Profit and Loss',
      'Simple and Compound Interest',
      'Time and Work',
      'Pipes and Cisterns',
      'Time, Speed and Distance',
      'Boats and Streams',
      'Mixture and Alligation',
      'Partnership',
      'Ages',
      'Permutation and Combination',
      'Probability',
      'Sequence and Series',
      'Quadratic Equations',
      'Number Series',
      'Data Interpretation',
      'Data Sufficiency',
    ],
  },
  {
    code: 'ENG',
    name: 'English Language',
    shortName: 'English',
    icon: '📖',
    color: '#3b82f6',
    order: 2,
    fullMockCount: 20,
    officialMinutes: 15,
    description: '19 topics targeting contextual comprehension, grammar precision, vocabulary depth, and fast error spotting.',
    topics: [
      'Reading Comprehension',
      'Cloze Test',
      'Error Detection',
      'Sentence Improvement',
      'Sentence Rearrangement',
      'Para Jumbles',
      'Fill in the Blanks',
      'Vocabulary',
      'Synonyms and Antonyms',
      'Idioms and Phrases',
      'Phrase Replacement',
      'Grammar',
      'Subject-Verb Agreement',
      'Tenses',
      'Active and Passive Voice',
      'Direct and Indirect Speech',
      'Prepositions',
      'Articles',
      'Conditional Sentences',
    ],
  },
  {
    code: 'REAS',
    name: 'Reasoning Ability',
    shortName: 'Reasoning',
    icon: '🧩',
    color: '#8b5cf6',
    order: 3,
    fullMockCount: 50,
    officialMinutes: 45,
    description: '21 topics with seating/puzzle diagrams, logical arrangements, shortcut rules, and critical reasoning.',
    topics: [
      'Linear Seating Arrangement',
      'Circular Seating Arrangement',
      'Floor-based Puzzles',
      'Box-based Puzzles',
      'Scheduling Puzzles',
      'Blood Relations',
      'Direction and Distance',
      'Syllogism',
      'Inequality',
      'Coding-Decoding',
      'Alphanumeric Series',
      'Alphabetical Series',
      'Number Series',
      'Order and Ranking',
      'Input-Output',
      'Logical Reasoning',
      'Statement and Assumptions',
      'Statement and Conclusions',
      'Cause and Effect',
      'Data Sufficiency',
      'Critical Reasoning',
    ],
  },
  {
    code: 'GA',
    name: 'General Awareness',
    shortName: 'Gen. Awareness',
    icon: '🌐',
    color: '#10b981',
    order: 4,
    fullMockCount: 50,
    officialMinutes: 30,
    description: 'Current Affairs (dated & source-labelled), Banking & Financial Awareness, Indian Economy, and Static GA.',
    topics: [
      'Current Affairs - National & International',
      'Government Schemes & Initiatives',
      'Important Appointments, Awards & Summits',
      'Reports, Indices & Science-Tech Updates',
      'RBI Structure, Functions & Monetary Policy',
      'Banking System, NBFCs & Financial Institutions',
      'Money Market, Capital Market & Basel Norms',
      'Financial Inclusion & Digital Payments (UPI/NEFT/RTGS/IMPS)',
      'Indian Economy: GDP, Inflation & Unemployment',
      'Fiscal Policy, Union Budget, Economic Survey & BoP/Forex',
      'Static GA: Organisations, Headquarters & Days',
      'Static GA: Books, Geography, Polity & National Institutions',
    ],
  },
];

export const RBI_SUBJECT_BY_CODE: Record<RbiSubjectCode, RbiSubjectMeta> = Object.fromEntries(
  RBI_SUBJECTS.map((s) => [s.code, s])
) as Record<RbiSubjectCode, RbiSubjectMeta>;

export function isValidRbiSubjectCode(value: unknown): value is RbiSubjectCode {
  return value === 'QA' || value === 'ENG' || value === 'REAS' || value === 'GA';
}

export const RBI_ESSAY_DOMAINS = [
  'Indian Economy',
  'Banking and Financial System',
  'RBI and Monetary Policy',
  'Financial Inclusion',
  'Digital Payments',
  'FinTech',
  'Artificial Intelligence',
  'Cybersecurity',
  'Economic Growth',
  'Inflation',
  'Employment',
  'Education',
  'Climate Change',
  'Sustainable Development',
  'Social and Economic Issues',
  'Technology and Society',
  'Governance and Development',
] as const;

export type RbiEssayDomain = (typeof RBI_ESSAY_DOMAINS)[number];

export const RBI_ESSAY_RUBRIC = [
  { key: 'relevance', label: 'Relevance to topic', weight: 20 },
  { key: 'content', label: 'Content and knowledge', weight: 20 },
  { key: 'structure', label: 'Structure and organisation', weight: 15 },
  { key: 'analysis', label: 'Analytical depth', weight: 15 },
  { key: 'grammar', label: 'Grammar and sentence construction', weight: 10 },
  { key: 'vocabulary', label: 'Vocabulary', weight: 10 },
  { key: 'clarity', label: 'Clarity and coherence', weight: 10 },
] as const;

export type RbiEssayRubricKey = (typeof RBI_ESSAY_RUBRIC)[number]['key'];

export interface RbiStudyTopicGuide {
  slug: string;
  subjectCode: RbiSubjectCode;
  topic: string;
  category?: string;
  overview: string;
  conceptsAndFormulas: string[];
  solvedExamples: { title: string; problem: string; steps: string[]; answer: string }[];
  shortcuts: { technique: string; limitation: string }[];
  commonTraps: string[];
  gradedExercises: { level: RbiDifficulty; question: string; hint: string; answer: string }[];
  diagram?: string;
}
