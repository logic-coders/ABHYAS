import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { QuizAttempt } from '@/lib/models/QuizAttempt';
import { QuizAnswer } from '@/lib/models/QuizAnswer';
import { PracticeHistory } from '@/lib/models/PracticeHistory';
import { Question } from '@/lib/models/Question';
import { Bookmark } from '@/lib/models/Bookmark';
import { SebiDescriptiveSubmission } from '@/lib/models/SebiDescriptiveSubmission';
import { SebiLearningProgress } from '@/lib/models/SebiLearningProgress';
import { getExamStreak } from '@/lib/db/streak-store';
import { SEBI_P1_SUBJECTS, SEBI_P2_SUBJECTS } from '@/lib/types';
import { SEBI_OFFICIAL_SPECS, SEBI_ESSAY_RUBRIC, SEBI_PRECIS_RUBRIC } from '@/lib/types/sebi';
import { SEBI_P1_TOPICS } from '@/lib/data/sebi-p1-content';
import { SEBI_P2_TOPICS } from '@/lib/data/sebi-p2-content';
import { SEBI_GUIDED_EXERCISES } from '@/lib/data/sebi-english-content';

export const dynamic = 'force-dynamic';

function computeModuleStats(params: {
  paperCode: 'SEBI_P1_P2' | 'SEBI_P2_P2';
  subjects: { code: string; name: string; shortName: string; weightPercent: number }[];
  attempts: any[];
  answers: any[];
  practiceRows: any[];
  bankCount: number;
  bookmarkCount: number;
  completedTopicSlugs: string[];
  totalTopics: number;
  topicPrefixList: { slug: string; subjectCode: string }[];
}) {
  const { paperCode, subjects, attempts, answers, practiceRows, bankCount, bookmarkCount, completedTopicSlugs, totalTopics, topicPrefixList } = params;
  const completedSet = new Set(completedTopicSlugs);

  const combined = [...answers, ...practiceRows];
  const correctTotal = combined.filter((r) => r.isCorrect).length;
  const accuracy = combined.length > 0 ? Math.round((correctTotal / combined.length) * 100) : 0;

  // Separate wrong-question revision queue for this module
  const solvedIds = new Set<string>(combined.filter((r) => r.isCorrect).map((r) => r.questionId));
  const unresolvedWrongIds = new Set<string>(
    combined.filter((r) => !r.isCorrect && !solvedIds.has(r.questionId)).map((r) => r.questionId)
  );

  // Average solve time per question
  let tSum = 0;
  let tCnt = 0;
  for (const a of answers) {
    const sec = Number(a.evaluationJson?.timeSpentSeconds || 0);
    if (sec > 0 && sec < 1800) {
      tSum += sec;
      tCnt++;
    }
  }

  // Per-subject accuracy
  const smap = new Map<string, { attempted: number; correct: number }>();
  for (const r of combined) {
    const e = smap.get(r.subjectCode) || { attempted: 0, correct: 0 };
    e.attempted++;
    if (r.isCorrect) e.correct++;
    smap.set(r.subjectCode, e);
  }

  const subjectStats = subjects.map((s) => {
    const st = smap.get(s.code) || { attempted: 0, correct: 0 };
    const subjTopics = topicPrefixList.filter((t) => t.subjectCode === s.code);
    const done = subjTopics.filter((t) => completedSet.has(t.slug)).length;
    return {
      code: s.code,
      name: s.name,
      shortName: s.shortName,
      weightPercent: s.weightPercent,
      attempted: st.attempted,
      correct: st.correct,
      accuracy: st.attempted > 0 ? Math.round((st.correct / st.attempted) * 100) : 0,
      completedTopics: done,
      totalTopics: subjTopics.length,
    };
  });

  // Weak topics & strong/weak subjects
  const wtCount = new Map<string, number>();
  for (const att of attempts) {
    for (const wt of att.weakTopics || []) {
      wtCount.set(wt, (wtCount.get(wt) || 0) + 1);
    }
  }
  const weakTopics = Array.from(wtCount.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([topic, occurrences]) => ({ topic, occurrences }));

  const strongAreas = subjectStats.filter((s) => s.attempted >= 3 && s.accuracy >= 70).map((s) => s.shortName);
  const weakAreas = subjectStats.filter((s) => s.attempted >= 3 && s.accuracy < 60).map((s) => s.shortName);

  const mockAttempts = attempts.filter((a) => !a.quizConfigMeta?.isCustomQuiz);
  const avgMockScore =
    mockAttempts.length > 0
      ? Math.round((mockAttempts.reduce((acc, a) => acc + (Number(a.score) || 0), 0) / mockAttempts.length) * 10) / 10
      : null;

  const progressPct = Math.min(
    100,
    Math.round(((completedSet.size / Math.max(1, totalTopics)) * 0.6 + (combined.length > 0 ? 0.4 * (accuracy / 100) : 0)) * 100)
  );

  return {
    paperCode,
    progressPct,
    completedTopics: completedSet.size,
    totalTopics,
    bankCount,
    bookmarkCount,
    questionsPractised: combined.length,
    accuracy,
    mocksCompleted: mockAttempts.length,
    totalQuizzesCompleted: attempts.length,
    avgMockScore,
    avgSolveSeconds: tCnt > 0 ? Math.round(tSum / tCnt) : 0,
    revisionQueueCount: unresolvedWrongIds.size,
    subjectStats,
    weakTopics,
    strongAreas,
    weakAreas,
    scoreTrend: attempts
      .slice(0, 10)
      .reverse()
      .map((a) => ({
        id: a.id,
        date: String(a.submittedAt || a.quizDate || '').slice(0, 10),
        score: a.score,
        maxScore: a.maxScore || 100,
        percentage: a.percentage,
        isCustom: Boolean(a.quizConfigMeta?.isCustomQuiz),
        title: a.quizTitle,
      })),
    recentAttempts: attempts.slice(0, 5).map((a) => ({
      id: a.id,
      quizTitle: a.quizTitle,
      score: a.score,
      maxScore: a.maxScore || 100,
      percentage: a.percentage,
      correctCount: a.correctCount,
      incorrectCount: a.incorrectCount,
      isCustom: Boolean(a.quizConfigMeta?.isCustomQuiz),
      submittedAt: a.submittedAt,
      resultUrl: paperCode === 'SEBI_P2_P2' ? `/sebi/phase2/${a.id}/result` : `/sebi/phase1/${a.id}/result`,
    })),
  };
}

/**
 * GET /api/sebi/dashboard
 * Returns 3 STRICTLY INDEPENDENT preparation modules:
 * 1) phase1IT (SEBI_P1_P2)
 * 2) phase2IT (SEBI_P2_P2)
 * 3) phase2English (SEBI_P2_P1_ENG)
 * Never mixes Phase I IT & Phase II IT stats or English Descriptive with objective MCQs.
 */
export async function GET(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'SEBI');
    if (guard.response) return guard.response;
    const user = guard.user;

    await connectToDatabase();

    const [
      streak,
      p1Attempts, p2Attempts,
      p1Answers, p2Answers,
      p1Practice, p2Practice,
      p1Bank, p2Bank,
      p1Bookmarks, p2Bookmarks,
      engSubmissions,
      progressDoc,
    ] = await Promise.all([
      getExamStreak(user.id, 'SEBI'),
      QuizAttempt.find({ userId: user.id, examCode: 'SEBI', paperCode: 'SEBI_P1_P2', status: { $in: ['SUBMITTED', 'AUTO_SUBMITTED'] } }).sort({ submittedAt: -1 }).limit(20).lean() as any,
      QuizAttempt.find({ userId: user.id, examCode: 'SEBI', paperCode: 'SEBI_P2_P2', status: { $in: ['SUBMITTED', 'AUTO_SUBMITTED'] } }).sort({ submittedAt: -1 }).limit(20).lean() as any,
      QuizAnswer.find({ userId: user.id, examCode: 'SEBI', paperCode: 'SEBI_P1_P2', isAttempted: true }).select('subjectCode questionId isCorrect evaluationJson').lean() as any,
      QuizAnswer.find({ userId: user.id, examCode: 'SEBI', paperCode: 'SEBI_P2_P2', isAttempted: true }).select('subjectCode questionId isCorrect evaluationJson').lean() as any,
      PracticeHistory.find({ userId: user.id, examCode: 'SEBI', paperCode: 'SEBI_P1_P2' }).select('subjectCode questionId isCorrect').lean() as any,
      PracticeHistory.find({ userId: user.id, examCode: 'SEBI', paperCode: 'SEBI_P2_P2' }).select('subjectCode questionId isCorrect').lean() as any,
      Question.countDocuments({ examCode: 'SEBI', paperCode: 'SEBI_P1_P2', isPublished: true }),
      Question.countDocuments({ examCode: 'SEBI', paperCode: 'SEBI_P2_P2', isPublished: true }),
      Bookmark.countDocuments({ userId: user.id, examCode: 'SEBI', paperCode: 'SEBI_P1_P2' }),
      Bookmark.countDocuments({ userId: user.id, examCode: 'SEBI', paperCode: 'SEBI_P2_P2' }),
      SebiDescriptiveSubmission.find({ userId: user.id, examCode: 'SEBI', status: 'EVALUATED' })
        .sort({ evaluatedAt: -1 })
        .limit(20)
        .select('id mode guidedStep totalScore totalMaxMarks percentage essayScore precisScore comprehensionScore grammarScoreOutOf10 recurringWeaknesses evaluatedAt')
        .lean() as any,
      SebiLearningProgress.findOne({ userId: user.id, examCode: 'SEBI' }).lean() as any,
    ]);

    const p1Done: string[] = progressDoc?.p1CompletedTopics || [];
    const p2Done: string[] = progressDoc?.p2CompletedTopics || [];
    const engDone: string[] = progressDoc?.engCompletedLessons || [];

    const phase1IT = computeModuleStats({
      paperCode: 'SEBI_P1_P2',
      subjects: SEBI_P1_SUBJECTS,
      attempts: p1Attempts,
      answers: p1Answers,
      practiceRows: p1Practice,
      bankCount: p1Bank,
      bookmarkCount: p1Bookmarks,
      completedTopicSlugs: p1Done,
      totalTopics: SEBI_P1_TOPICS.length,
      topicPrefixList: SEBI_P1_TOPICS.map((t) => ({ slug: t.slug, subjectCode: t.subjectCode })),
    });

    const phase2IT = computeModuleStats({
      paperCode: 'SEBI_P2_P2',
      subjects: SEBI_P2_SUBJECTS,
      attempts: p2Attempts,
      answers: p2Answers,
      practiceRows: p2Practice,
      bankCount: p2Bank,
      bookmarkCount: p2Bookmarks,
      completedTopicSlugs: p2Done,
      totalTopics: SEBI_P2_TOPICS.length,
      topicPrefixList: SEBI_P2_TOPICS.map((t) => ({ slug: t.slug, subjectCode: t.subjectCode })),
    });

    // Module 3: English Descriptive stats (strictly separate!)
    const essayVals = engSubmissions.filter((s: any) => typeof s.essayScore === 'number').map((s: any) => s.essayScore);
    const precisVals = engSubmissions.filter((s: any) => typeof s.precisScore === 'number').map((s: any) => s.precisScore);
    const compVals = engSubmissions.filter((s: any) => typeof s.comprehensionScore === 'number').map((s: any) => s.comprehensionScore);
    const grammarVals = engSubmissions.filter((s: any) => typeof s.grammarScoreOutOf10 === 'number').map((s: any) => s.grammarScoreOutOf10);

    const avgOf = (arr: number[]) => arr.length > 0 ? Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10 : null;

    const weaknessMap = new Map<string, number>();
    for (const s of engSubmissions) {
      for (const w of s.recurringWeaknesses || []) {
        weaknessMap.set(w, (weaknessMap.get(w) || 0) + 1);
      }
    }
    const recurringWeaknesses = Array.from(weaknessMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([tag, count]) => ({ tag, count }));

    const totalEngLessons = 4 + SEBI_GUIDED_EXERCISES.length; // 4 core guides + 7 guided exercises
    const phase2English = {
      paperCode: 'SEBI_P2_P1_ENG' as const,
      progressPct: Math.min(100, Math.round(((engDone.length / totalEngLessons) * 0.5 + (engSubmissions.length > 0 ? 0.5 : 0)) * 100)),
      completedLessons: engDone.length,
      totalLessons: totalEngLessons,
      submissionsEvaluated: engSubmissions.length,
      avgEssayScore: avgOf(essayVals),
      avgPrecisScore: avgOf(precisVals),
      avgCompScore: avgOf(compVals),
      avgGrammarOutOf10: avgOf(grammarVals),
      recurringWeaknesses,
      scoreTrend: engSubmissions
        .slice(0, 10)
        .reverse()
        .map((s: any) => ({
          id: s.id,
          date: String(s.evaluatedAt || '').slice(0, 10),
          score: s.totalScore,
          maxScore: s.totalMaxMarks,
          percentage: s.percentage,
          mode: s.mode,
          grammarOutOf10: s.grammarScoreOutOf10,
        })),
      recentSubmissions: engSubmissions.slice(0, 5).map((s: any) => ({
        id: s.id,
        mode: s.mode,
        guidedStep: s.guidedStep,
        score: s.totalScore,
        maxMarks: s.totalMaxMarks,
        percentage: s.percentage,
        evaluatedAt: s.evaluatedAt,
      })),
    };

    const overallProgressPct = Math.round((phase1IT.progressPct + phase2IT.progressPct + phase2English.progressPct) / 3);

    // Adaptive revision recommendations strictly labeled per module
    const recommendations: { module: 'Phase I IT' | 'Phase II IT' | 'Phase II English'; title: string; reason: string; href: string; priority: 'HIGH' | 'MEDIUM' }[] = [];

    if (phase1IT.revisionQueueCount > 0) {
      recommendations.push({
        module: 'Phase I IT',
        title: `Clear ${phase1IT.revisionQueueCount} unresolved wrong Phase I IT question(s)`,
        reason: 'Re-solving previously incorrect items locks in recall before taking another mock.',
        href: '/sebi/practice?paper=SEBI_P1_P2&mode=incorrect',
        priority: 'HIGH',
      });
    } else if (phase1IT.weakAreas.length > 0) {
      recommendations.push({
        module: 'Phase I IT',
        title: `Drill weak Phase I subject: ${phase1IT.weakAreas[0]}`,
        reason: 'Accuracy is below 60% in this subject.',
        href: '/sebi/quiz?paper=SEBI_P1_P2',
        priority: 'HIGH',
      });
    } else if (phase1IT.completedTopics < phase1IT.totalTopics) {
      recommendations.push({
        module: 'Phase I IT',
        title: `Study next Phase I IT topic (${phase1IT.completedTopics}/${phase1IT.totalTopics} done)`,
        reason: 'Complete all 9 official Phase I IT subject guides with code, SQL & networking traps.',
        href: '/sebi/phase1-learn',
        priority: 'MEDIUM',
      });
    }

    if (phase2IT.revisionQueueCount > 0) {
      recommendations.push({
        module: 'Phase II IT',
        title: `Revisit ${phase2IT.revisionQueueCount} missed Phase II DS/Algo/OOP/String item(s)`,
        reason: 'Separate Phase II adaptive queue keeps advanced problem-solving sharp.',
        href: '/sebi/practice?paper=SEBI_P2_P2&mode=incorrect',
        priority: 'HIGH',
      });
    } else if (phase2IT.completedTopics < phase2IT.totalTopics) {
      recommendations.push({
        module: 'Phase II IT',
        title: `Continue Phase II IT advanced track (${phase2IT.completedTopics}/${phase2IT.totalTopics} done)`,
        reason: 'Dry runs, Java/C++ output traps, and complexity trade-offs (2/3rd Phase II weightage).',
        href: '/sebi/phase2-learn',
        priority: 'HIGH',
      });
    }

    if (phase2English.recurringWeaknesses.length > 0) {
      recommendations.push({
        module: 'Phase II English',
        title: `Fix recurring weakness: ${phase2English.recurringWeaknesses[0].tag}`,
        reason: `Flagged in ${phase2English.recurringWeaknesses[0].count} evaluated descriptive submission(s).`,
        href: '/sebi/english',
        priority: 'HIGH',
      });
    } else if (phase2English.submissionsEvaluated === 0) {
      recommendations.push({
        module: 'Phase II English',
        title: 'Take your first Guided Essay or Full 100M/60m English Descriptive Mock',
        reason: 'Paper 1 carries 1/3rd of Phase II weightage (30% cutoff).',
        href: '/sebi/english',
        priority: 'MEDIUM',
      });
    }

    return NextResponse.json({
      officialSpecs: SEBI_OFFICIAL_SPECS,
      essayRubric: SEBI_ESSAY_RUBRIC,
      precisRubric: SEBI_PRECIS_RUBRIC,
      streak,
      overallProgressPct,
      phase1IT,
      phase2IT,
      phase2English,
      recommendations,
    });
  } catch (err: any) {
    console.error('SEBI dashboard GET error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load SEBI dashboard' }, { status: 500 });
  }
}
