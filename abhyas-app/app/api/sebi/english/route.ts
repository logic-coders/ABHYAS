import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { SebiDescriptiveSubmission } from '@/lib/models/SebiDescriptiveSubmission';
import { SebiLearningProgress } from '@/lib/models/SebiLearningProgress';
import { SEBI_OFFICIAL_SPECS, SEBI_ESSAY_RUBRIC, SEBI_PRECIS_RUBRIC, SEBI_ENGLISH_DOMAINS } from '@/lib/types/sebi';
import {
  SEBI_ESSAY_BRIEFS,
  SEBI_ESSAY_FUNDAMENTALS,
  SEBI_ESSAY_FRAMEWORK,
  SEBI_GUIDED_EXERCISES,
  SEBI_PRECIS_GUIDE,
  SEBI_PRECIS_PASSAGES,
  SEBI_COMP_GUIDE,
  SEBI_COMP_PASSAGES,
} from '@/lib/data/sebi-english-content';

export const dynamic = 'force-dynamic';

/**
 * GET /api/sebi/english
 * Returns Module 3 hub data: guides, 17 essay briefs, precis passages (WITHOUT model answers exposed until attempted!),
 * comprehension passages (WITHOUT answers), submission history, and recurring writing weaknesses.
 */
export async function GET(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'SEBI');
    if (guard.response) return guard.response;
    const user = guard.user;

    await connectToDatabase();
    const [submissions, progressDoc] = await Promise.all([
      SebiDescriptiveSubmission.find({ userId: user.id, examCode: 'SEBI' })
        .sort({ startedAt: -1 })
        .limit(30)
        .select('id mode guidedStep status durationMinutes totalMaxMarks totalScore percentage essayScore precisScore comprehensionScore grammarScoreOutOf10 recurringWeaknesses startedAt evaluatedAt tasks.taskType tasks.title tasks.domain')
        .lean() as any,
      SebiLearningProgress.findOne({ userId: user.id, examCode: 'SEBI' }).lean() as any,
    ]);

    const weaknessMap = new Map<string, number>();
    for (const s of submissions) {
      if (s.status !== 'EVALUATED') continue;
      for (const w of s.recurringWeaknesses || []) {
        weaknessMap.set(w, (weaknessMap.get(w) || 0) + 1);
      }
    }

    return NextResponse.json({
      officialSpec: SEBI_OFFICIAL_SPECS.phase2English,
      essayRubric: SEBI_ESSAY_RUBRIC,
      precisRubric: SEBI_PRECIS_RUBRIC,
      domains: SEBI_ENGLISH_DOMAINS,
      completedLessons: progressDoc?.engCompletedLessons || [],
      essayFundamentals: SEBI_ESSAY_FUNDAMENTALS,
      essayFramework: SEBI_ESSAY_FRAMEWORK,
      guidedExercises: SEBI_GUIDED_EXERCISES,
      essayBriefs: SEBI_ESSAY_BRIEFS,
      precisGuide: SEBI_PRECIS_GUIDE,
      // Do NOT expose model precis or answers before the student attempts them!
      precisPassages: SEBI_PRECIS_PASSAGES.map((p) => ({
        id: p.id,
        title: p.title,
        topicArea: p.topicArea,
        originalWordCount: p.originalWordCount,
        targetMinWords: p.targetMinWords,
        targetMaxWords: p.targetMaxWords,
        preview: `${p.passageText.slice(0, 140)}...`,
      })),
      compGuide: SEBI_COMP_GUIDE,
      compPassages: SEBI_COMP_PASSAGES.map((c) => ({
        id: c.id,
        title: c.title,
        topicArea: c.topicArea,
        mcqCount: c.mcqs.length,
        descriptiveCount: c.descriptiveQuestions.length,
        preview: `${c.passageText.slice(0, 140)}...`,
      })),
      recurringWeaknesses: Array.from(weaknessMap.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([tag, count]) => ({ tag, count })),
      history: submissions,
    });
  } catch (err: any) {
    console.error('SEBI english GET error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load English Descriptive hub' }, { status: 500 });
  }
}
