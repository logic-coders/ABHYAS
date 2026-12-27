import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { RbiEssaySubmission } from '@/lib/models/RbiEssaySubmission';
import { RbiLearningProgress } from '@/lib/models/RbiLearningProgress';
import {
  RBI_DAILY_WRITING_PROGRAMME,
  RBI_ESSAY_LEVELS,
  RBI_ESSAY_PROMPTS,
} from '@/lib/data/rbi-essay-content';
import {
  RBI_ESSAY_DOMAINS,
  RBI_ESSAY_RUBRIC,
  RBI_OFFICIAL_NOTIFICATION,
  RBI_PRACTICE_CONFIG,
} from '@/lib/types/rbi';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'RBI');
    if (guard.response) return guard.response;
    const user = guard.user;

    await connectToDatabase();
    const [submissions, progress] = await Promise.all([
      RbiEssaySubmission.find({ userId: user.id, examCode: 'RBI' })
        .sort({ startedAt: -1 })
        .limit(30)
        .select('id mode routineDay status durationMinutes totalMaxMarks totalScore percentage avgGrammarScore startedAt submittedAt evaluatedAt tasks.promptId tasks.domain tasks.title tasks.wordCount tasks.evaluation.score tasks.evaluation.maxMarks')
        .lean() as any,
      RbiLearningProgress.findOne({ userId: user.id, examCode: 'RBI' }).lean() as any,
    ]);

    return NextResponse.json({
      officialPaper2: RBI_OFFICIAL_NOTIFICATION.paper2,
      practiceConfig: RBI_PRACTICE_CONFIG.paper2,
      rubric: RBI_ESSAY_RUBRIC,
      domains: RBI_ESSAY_DOMAINS,
      prompts: RBI_ESSAY_PROMPTS,
      levels: RBI_ESSAY_LEVELS,
      dailyProgramme: RBI_DAILY_WRITING_PROGRAMME,
      completedEssayLevels: progress?.completedEssayLevels || [],
      completedRoutineDays: progress?.completedRoutineDays || [],
      submissions,
    });
  } catch (err: any) {
    console.error('RBI essays GET error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load essays' }, { status: 500 });
  }
}
