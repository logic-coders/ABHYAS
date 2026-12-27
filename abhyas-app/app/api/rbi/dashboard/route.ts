import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { QuizAttempt } from '@/lib/models/QuizAttempt';
import { QuizAnswer } from '@/lib/models/QuizAnswer';
import { PracticeHistory } from '@/lib/models/PracticeHistory';
import { Question } from '@/lib/models/Question';
import { Bookmark } from '@/lib/models/Bookmark';
import { RbiEssaySubmission } from '@/lib/models/RbiEssaySubmission';
import { RbiLearningProgress } from '@/lib/models/RbiLearningProgress';
import { getExamStreak } from '@/lib/db/streak-store';
import { RBI_OFFICIAL_NOTIFICATION, RBI_PRACTICE_CONFIG, RBI_SUBJECTS } from '@/lib/types/rbi';
import { RBI_QA_GUIDES } from '@/lib/data/rbi-qa-content';
import { RBI_ENG_GUIDES, RBI_REAS_GUIDES } from '@/lib/data/rbi-eng-reas-content';
import { RBI_GA_NOTES } from '@/lib/data/rbi-ga-content';

export const dynamic = 'force-dynamic';

/**
 * GET /api/rbi/dashboard
 * Full isolated analytics, topic mastery, essay & grammar trend, GA status, and personalised next-topic recommendations.
 */
export async function GET(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'RBI');
    if (guard.response) return guard.response;
    const user = guard.user;

    await connectToDatabase();

    const [
      streak,
      attempts,
      answers,
      practiceRows,
      bankCount,
      bookmarksCount,
      essays,
      progressDoc,
    ] = await Promise.all([
      getExamStreak(user.id, 'RBI'),
      QuizAttempt.find({ userId: user.id, examCode: 'RBI', status: { $in: ['SUBMITTED', 'AUTO_SUBMITTED'] } })
        .sort({ submittedAt: -1 })
        .limit(15)
        .lean() as any,
      QuizAnswer.find({ userId: user.id, examCode: 'RBI', isAttempted: true })
        .select('subjectCode questionId isCorrect evaluationJson')
        .lean() as any,
      PracticeHistory.find({ userId: user.id, examCode: 'RBI' })
        .select('subjectCode questionId isCorrect')
        .lean() as any,
      Question.countDocuments({ examCode: 'RBI', isPublished: true }),
      Bookmark.countDocuments({ userId: user.id, examCode: 'RBI' }),
      RbiEssaySubmission.find({ userId: user.id, examCode: 'RBI', status: 'EVALUATED' })
        .sort({ evaluatedAt: -1 })
        .limit(12)
        .select('id mode totalScore totalMaxMarks percentage avgGrammarScore evaluatedAt tasks.domain tasks.title')
        .lean() as any,
      RbiLearningProgress.findOne({ userId: user.id, examCode: 'RBI' }).lean() as any,
    ]);

    const completedTopics = new Set<string>(progressDoc?.completedTopicSlugs || []);
    const completedGa = new Set<string>(progressDoc?.completedGaRevisions || []);
    const completedLevels: number[] = progressDoc?.completedEssayLevels || [];
    const completedRoutineDays: number[] = progressDoc?.completedRoutineDays || [];

    const totalStudyTopics =
      RBI_QA_GUIDES.length + RBI_ENG_GUIDES.length + RBI_REAS_GUIDES.length + RBI_GA_NOTES.length;

    const allAttemptedRows = [...answers, ...practiceRows];
    const totalCorrect = allAttemptedRows.filter((r: any) => r.isCorrect).length;
    const overallAccuracy =
      allAttemptedRows.length > 0 ? Math.round((totalCorrect / allAttemptedRows.length) * 100) : 0;

    // Average solving time per question from quiz answers
    let timeSum = 0;
    let timeCount = 0;
    for (const a of answers) {
      const sec = Number(a.evaluationJson?.timeSpentSeconds || 0);
      if (sec > 0 && sec < 1200) {
        timeSum += sec;
        timeCount++;
      }
    }
    const avgSolveSeconds = timeCount > 0 ? Math.round(timeSum / timeCount) : 0;

    // Subject mastery & weak/strong topics
    const subjMap = new Map<string, { attempted: number; correct: number }>();
    for (const r of allAttemptedRows) {
      const e = subjMap.get(r.subjectCode) || { attempted: 0, correct: 0 };
      e.attempted++;
      if (r.isCorrect) e.correct++;
      subjMap.set(r.subjectCode, e);
    }

    const totalBySubj: Record<string, number> = {
      QA: RBI_QA_GUIDES.length,
      ENG: RBI_ENG_GUIDES.length,
      REAS: RBI_REAS_GUIDES.length,
      GA: RBI_GA_NOTES.length,
    };

    const subjectStats = RBI_SUBJECTS.map((s) => {
      const st = subjMap.get(s.code) || { attempted: 0, correct: 0 };
      const prefix = s.code === 'GA' ? ['banking:', 'economy:', 'static:'] : [`${s.code.toLowerCase()}:`];
      const completedCount =
        s.code === 'GA'
          ? Array.from(completedGa).filter((k) => prefix.some((p) => k.startsWith(p))).length
          : Array.from(completedTopics).filter((k) => prefix.some((p) => k.startsWith(p))).length;
      return {
        code: s.code,
        name: s.name,
        shortName: s.shortName,
        icon: s.icon,
        color: s.color,
        fullMockCount: s.fullMockCount,
        attempted: st.attempted,
        correct: st.correct,
        accuracy: st.attempted > 0 ? Math.round((st.correct / st.attempted) * 100) : 0,
        completedTopics: Math.min(completedCount, totalBySubj[s.code]),
        totalTopics: totalBySubj[s.code],
      };
    });

    const weakTopicsAgg = new Map<string, number>();
    for (const att of attempts) {
      for (const wt of att.weakTopics || []) {
        weakTopicsAgg.set(wt, (weakTopicsAgg.get(wt) || 0) + 1);
      }
    }
    const weakTopics = Array.from(weakTopicsAgg.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([topic, count]) => ({ topic, occurrences: count }));

    const strongSubjects = subjectStats.filter((s) => s.attempted >= 3 && s.accuracy >= 70).map((s) => s.name);
    const weakSubjects = subjectStats.filter((s) => s.attempted >= 3 && s.accuracy < 60).map((s) => s.name);

    // Personalised next-topic recommendations
    const recommendations: { title: string; reason: string; href: string; priority: 'HIGH' | 'MEDIUM' }[] = [];
    if (weakTopics.length > 0) {
      recommendations.push({
        title: `Revise weak area: ${weakTopics[0].topic}`,
        reason: `Flagged in ${weakTopics[0].occurrences} recent mock(s) with <60% accuracy.`,
        href: '/rbi/learn',
        priority: 'HIGH',
      });
    }
    const lowestSubj = [...subjectStats].sort((a, b) => (a.attempted === 0 ? -1 : a.accuracy - b.accuracy))[0];
    if (lowestSubj) {
      recommendations.push({
        title: `Target ${lowestSubj.name} (${lowestSubj.fullMockCount} Qs in full mock)`,
        reason: lowestSubj.attempted === 0
          ? 'No attempts recorded yet — start with a 15-Q subject drill.'
          : `Current accuracy is ${lowestSubj.accuracy}% across ${lowestSubj.attempted} questions.`,
        href: `/rbi/quiz?subject=${lowestSubj.code}`,
        priority: 'HIGH',
      });
    }
    if (essays.length === 0 || completedRoutineDays.length < 7) {
      recommendations.push({
        title: `Paper II Descriptive: Day ${Math.min(7, completedRoutineDays.length + 1)} Writing Routine`,
        reason: essays.length === 0
          ? 'No essays evaluated yet. Write Day 1 Intro & Conclusion or take a 2-essay 30M mock.'
          : `Latest grammar score: ${essays[0]?.avgGrammarScore ?? 0}/10. Keep climbing!`,
        href: '/rbi/essays',
        priority: 'MEDIUM',
      });
    }
    if (completedGa.size < 4) {
      recommendations.push({
        title: 'Revise Dec 2026 RBI MPC & Banking Awareness Notes',
        reason: 'GA contributes 50/170 questions — high ROI in minimal exam time (30 mins).',
        href: '/rbi/ga',
        priority: 'MEDIUM',
      });
    }

    const overallProgressPct = Math.min(
      100,
      Math.round(
        ((completedTopics.size + completedGa.size + completedLevels.length + completedRoutineDays.length) /
          Math.max(1, totalStudyTopics + 10)) *
          100
      )
    );

    return NextResponse.json({
      officialNotification: RBI_OFFICIAL_NOTIFICATION,
      practiceConfig: RBI_PRACTICE_CONFIG,
      streak,
      kpis: {
        overallProgressPct,
        mocksCompleted: attempts.length,
        totalQuestionsPractised: allAttemptedRows.length,
        overallAccuracy,
        avgSolveSeconds,
        questionBankCount: bankCount,
        bookmarksCount,
        essaysEvaluated: essays.length,
        gaRevisionsDone: completedGa.size,
      },
      subjectStats,
      weakTopics,
      strongSubjects,
      weakSubjects,
      recommendations,
      mockHistory: attempts.map((a: any) => ({
        id: a.id,
        quizTitle: a.quizTitle,
        paperCode: a.paperCode,
        score: a.score,
        maxScore: a.maxScore || a.totalQuestions,
        percentage: a.percentage,
        totalQuestions: a.totalQuestions,
        correctCount: a.correctCount,
        incorrectCount: a.incorrectCount,
        submittedAt: a.submittedAt,
      })),
      essayTrend: essays
        .slice()
        .reverse()
        .map((e: any) => ({
          id: e.id,
          date: String(e.evaluatedAt || '').slice(0, 10),
          score: e.totalScore,
          maxMarks: e.totalMaxMarks,
          percentage: e.percentage,
          grammarOutOf10: e.avgGrammarScore,
          mode: e.mode,
        })),
      writingProgress: {
        completedLevels: completedLevels,
        completedRoutineDays,
      },
    });
  } catch (err: any) {
    console.error('RBI dashboard GET error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load RBI dashboard' }, { status: 500 });
  }
}
