import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { Question } from '@/lib/models/Question';
import { QuizAnswer } from '@/lib/models/QuizAnswer';
import { QuizAttempt } from '@/lib/models/QuizAttempt';
import { PracticeHistory } from '@/lib/models/PracticeHistory';
import { getTodayDateIST } from '@/lib/utils/date-utils';
import {
  TRE_GS_ANALYSIS_NOTE,
  TRE_GS_TOTAL_DAILY_QUOTA,
  TRE_GS_UNITS,
  TRE_MUSIC_CATEGORIES,
  TRE_MUSIC_DIFFICULTY_LEVELS,
  TRE_MUSIC_HISTORICAL_REPORT,
  TRE_MUSIC_TOTAL_DAILY_QUOTA,
  TRE_MUSIC_UNITS,
} from '@/lib/data/tre-music-syllabus';
import { getTreMusicRoadmapOverview } from '@/lib/services/tre-curriculum';
import { TRE_SUBJECTS } from '@/lib/types';

export const dynamic = 'force-dynamic';

/**
 * GET /api/tre/analytics
 * Comprehensive BPSC TRE Music historical report, official syllabus coverage matrix,
 * 4-stage configurable roadmap, and candidate performance analytics.
 * Strictly isolated to examCode: 'TRE' and read-only (never alters daily quiz weightage).
 */
export async function GET(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'TRE', { allowAdminOverride: true });
    if (guard.response) return guard.response;
    const user = guard.user;

    await connectToDatabase();
    const today = getTodayDateIST();

    const [questions, quizAnswers, practiceRows, attempts] = await Promise.all([
      Question.find({ examCode: 'TRE', isPublished: true })
        .select('id subjectCode topic difficulty curriculumMeta metadata.syllabusUnit metadata.questionCategory metadata.layerVerifiedCount source generatedDate')
        .lean() as any,
      QuizAnswer.find({ userId: user.id, examCode: 'TRE', isAttempted: true })
        .select('questionId subjectCode difficulty isCorrect answeredAt')
        .lean() as any,
      PracticeHistory.find({ userId: user.id, examCode: 'TRE' })
        .select('questionId subjectCode isCorrect practicedAt')
        .lean() as any,
      QuizAttempt.find({ userId: user.id, examCode: 'TRE', status: { $in: ['SUBMITTED', 'AUTO_SUBMITTED'] } })
        .sort({ submittedAt: -1 })
        .limit(15)
        .select('id quizDate quizTitle score totalQuestions percentage weakTopics submittedAt')
        .lean() as any,
    ]);

    const qById = new Map<string, any>(questions.map((q: any) => [q.id, q]));

    // Published syllabus coverage counts per Music unit & GS unit
    const unitBankCounts = new Map<string, number>();
    const gsUnitBankCounts = new Map<string, number>();
    const musicTotalPublished = questions.filter((q: any) => q.subjectCode === 'MUSIC').length;
    for (const q of questions) {
      const unitCode = q.metadata?.syllabusUnit || q.curriculumMeta?.unit || '';
      if (q.subjectCode === 'MUSIC') {
        if (unitCode) unitBankCounts.set(unitCode, (unitBankCounts.get(unitCode) || 0) + 1);
      } else if (unitCode && unitCode.startsWith('GS_')) {
        gsUnitBankCounts.set(unitCode, (gsUnitBankCounts.get(unitCode) || 0) + 1);
      }
    }

    // Combined user response analytics (Quiz + Practice)
    const combined = [
      ...quizAnswers.map((a: any) => ({
        questionId: a.questionId,
        subjectCode: a.subjectCode,
        difficulty: a.difficulty || qById.get(a.questionId)?.difficulty || 'medium',
        isCorrect: Boolean(a.isCorrect),
      })),
      ...practiceRows.map((p: any) => ({
        questionId: p.questionId,
        subjectCode: p.subjectCode,
        difficulty: qById.get(p.questionId)?.difficulty || 'medium',
        isCorrect: Boolean(p.isCorrect),
      })),
    ];

    const totalAttempted = combined.length;
    const totalCorrect = combined.filter((r) => r.isCorrect).length;
    const totalIncorrect = totalAttempted - totalCorrect;
    const overallAccuracy = totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : 0;

    // Subject-wise performance
    const subjMap = new Map<string, { attempted: number; correct: number }>();
    const unitPerfMap = new Map<string, { attempted: number; correct: number }>();
    const diffPerfMap = new Map<string, { attempted: number; correct: number }>();
    const catPerfMap = new Map<string, { attempted: number; correct: number }>();
    const topicPerfMap = new Map<string, { subjectCode: string; unitCode: string; attempted: number; correct: number; wrongCount: number }>();

    for (const r of combined) {
      const sEntry = subjMap.get(r.subjectCode) || { attempted: 0, correct: 0 };
      sEntry.attempted++;
      if (r.isCorrect) sEntry.correct++;
      subjMap.set(r.subjectCode, sEntry);

      const dEntry = diffPerfMap.get(r.difficulty) || { attempted: 0, correct: 0 };
      dEntry.attempted++;
      if (r.isCorrect) dEntry.correct++;
      diffPerfMap.set(r.difficulty, dEntry);

      const qMeta = qById.get(r.questionId);
      if (qMeta) {
        const unitCode = qMeta.metadata?.syllabusUnit || qMeta.curriculumMeta?.unit || '';
        if (unitCode) {
          const uEntry = unitPerfMap.get(unitCode) || { attempted: 0, correct: 0 };
          uEntry.attempted++;
          if (r.isCorrect) uEntry.correct++;
          unitPerfMap.set(unitCode, uEntry);
        }

        const cat = qMeta.metadata?.questionCategory || 'conceptual';
        const cEntry = catPerfMap.get(cat) || { attempted: 0, correct: 0 };
        cEntry.attempted++;
        if (r.isCorrect) cEntry.correct++;
        catPerfMap.set(cat, cEntry);

        const tk = qMeta.topic || 'General';
        const tEntry = topicPerfMap.get(tk) || {
          subjectCode: qMeta.subjectCode,
          unitCode,
          attempted: 0,
          correct: 0,
          wrongCount: 0,
        };
        tEntry.attempted++;
        if (r.isCorrect) tEntry.correct++;
        else tEntry.wrongCount++;
        topicPerfMap.set(tk, tEntry);
      }
    }

    const syllabusCoverageMatrix = TRE_MUSIC_UNITS.map((u) => {
      const perf = unitPerfMap.get(u.code) || { attempted: 0, correct: 0 };
      const publishedQuestions = unitBankCounts.get(u.code) || 0;
      return {
        code: u.code,
        order: u.order,
        name: u.name,
        nameHi: u.nameHi,
        shortName: u.shortName,
        dailyQuota: u.dailyQuota,
        historicalWeightRange: u.historicalWeightRange,
        sourceConfidence: u.sourceConfidence,
        pyqHotspots: u.pyqHotspots,
        subtopics: u.subtopics,
        terminology: u.terminology,
        academicReferences: u.academicReferences,
        publishedQuestions,
        attempted: perf.attempted,
        correct: perf.correct,
        accuracy: perf.attempted > 0 ? Math.round((perf.correct / perf.attempted) * 100) : 0,
      };
    });

    const gsUnitsMatrix = TRE_GS_UNITS.map((u) => {
      const directPerf = unitPerfMap.get(u.code);
      const fallbackPerf = subjMap.get(u.subjectCode);
      const perf = directPerf || fallbackPerf || { attempted: 0, correct: 0 };
      return {
        code: u.code,
        order: u.order,
        subjectCode: u.subjectCode,
        name: u.name,
        nameHi: u.nameHi,
        shortName: u.shortName,
        dailyQuota: u.dailyQuota,
        historicalWeightRange: u.historicalWeightRange,
        subtopics: u.subtopics,
        pyqHotspots: u.pyqHotspots,
        academicReferences: u.academicReferences,
        publishedQuestions: gsUnitBankCounts.get(u.code) || 0,
        attempted: perf.attempted,
        correct: perf.correct,
        accuracy: perf.attempted > 0 ? Math.round((perf.correct / perf.attempted) * 100) : 0,
      };
    });

    const subjectPerformance = TRE_SUBJECTS.map((s) => {
      const st = subjMap.get(s.code) || { attempted: 0, correct: 0 };
      return {
        code: s.code,
        name: s.name,
        shortName: s.shortName,
        attempted: st.attempted,
        correct: st.correct,
        incorrect: st.attempted - st.correct,
        accuracy: st.attempted > 0 ? Math.round((st.correct / st.attempted) * 100) : 0,
      };
    });

    const difficultyPerformance = TRE_MUSIC_DIFFICULTY_LEVELS.map((d) => {
      const st = diffPerfMap.get(d.key) || { attempted: 0, correct: 0 };
      return {
        ...d,
        attempted: st.attempted,
        correct: st.correct,
        accuracy: st.attempted > 0 ? Math.round((st.correct / st.attempted) * 100) : 0,
      };
    });

    const categoryPerformance = TRE_MUSIC_CATEGORIES.map((c) => {
      const st = catPerfMap.get(c.key) || { attempted: 0, correct: 0 };
      return {
        ...c,
        attempted: st.attempted,
        correct: st.correct,
        accuracy: st.attempted > 0 ? Math.round((st.correct / st.attempted) * 100) : 0,
      };
    });

    const allTopics = Array.from(topicPerfMap.entries()).map(([topic, st]) => ({
      topic,
      subjectCode: st.subjectCode,
      unitCode: st.unitCode,
      attempted: st.attempted,
      correct: st.correct,
      wrongCount: st.wrongCount,
      accuracy: st.attempted > 0 ? Math.round((st.correct / st.attempted) * 100) : 0,
    }));

    const weakTopics = allTopics
      .filter((t) => t.attempted >= 2 && t.accuracy < 60)
      .sort((a, b) => a.accuracy - b.accuracy)
      .slice(0, 8);
    const strongTopics = allTopics
      .filter((t) => t.attempted >= 2 && t.accuracy >= 75)
      .sort((a, b) => b.accuracy - a.accuracy)
      .slice(0, 8);
    const frequentlyIncorrect = allTopics
      .filter((t) => t.wrongCount >= 2)
      .sort((a, b) => b.wrongCount - a.wrongCount)
      .slice(0, 8);

    // Revision recommendations based strictly on candidate practice gaps (never alters daily quiz generation)
    const recommendations: { title: string; reason: string; href: string; priority: 'HIGH' | 'MEDIUM' }[] = [];
    if (frequentlyIncorrect.length > 0) {
      recommendations.push({
        title: `Revise frequently missed concept: ${frequentlyIncorrect[0].topic}`,
        reason: `${frequentlyIncorrect[0].wrongCount} wrong attempt(s) logged (${frequentlyIncorrect[0].accuracy}% accuracy).`,
        href: '/tre/practice?mode=incorrect',
        priority: 'HIGH',
      });
    }
    const weakestUnit = [...syllabusCoverageMatrix]
      .filter((u) => u.attempted >= 2 && u.accuracy < 65)
      .sort((a, b) => a.accuracy - b.accuracy)[0];
    if (weakestUnit) {
      recommendations.push({
        title: `Strengthen ${weakestUnit.name} (${weakestUnit.dailyQuota} Qs/day)`,
        reason: `Currently at ${weakestUnit.accuracy}% accuracy across ${weakestUnit.attempted} question(s).`,
        href: `/tre/practice?subject=MUSIC&unit=${weakestUnit.code}`,
        priority: 'HIGH',
      });
    }
    if (totalAttempted === 0) {
      recommendations.push({
        title: 'Start your first 80-Q TRE Music Daily Quiz',
        reason: 'Follows historical 10-unit BPSC weightage with 4-layer bilingual verification.',
        href: '/tre/quiz',
        priority: 'HIGH',
      });
    } else if (recommendations.length < 2) {
      recommendations.push({
        title: 'Drill high-weightage Raga Vigyan & Tala Layakari',
        reason: 'Together these 2 units carry 26/80 daily questions (~30–33% review estimate).',
        href: '/tre/practice?subject=MUSIC&unit=RAGA_THAAT',
        priority: 'MEDIUM',
      });
    }

    return NextResponse.json({
      totalDailyQuota: TRE_MUSIC_TOTAL_DAILY_QUOTA,
      gsTotalDailyQuota: TRE_GS_TOTAL_DAILY_QUOTA,
      gsAnalysisNote: TRE_GS_ANALYSIS_NOTE,
      musicTotalPublished,
      historicalReport: TRE_MUSIC_HISTORICAL_REPORT,
      roadmap: getTreMusicRoadmapOverview(today),
      syllabusCoverageMatrix,
      gsUnitsMatrix,
      performance: {
        totalAttempted,
        totalCorrect,
        totalIncorrect,
        overallAccuracy,
        subjectPerformance,
        difficultyPerformance,
        categoryPerformance,
        topicPerformance: allTopics.sort((a, b) => b.attempted - a.attempted).slice(0, 20),
        weakTopics,
        strongTopics,
        frequentlyIncorrect,
        recentAttempts: attempts,
      },
      recommendations,
    });
  } catch (err: any) {
    console.error('TRE analytics GET error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load TRE analytics' }, { status: 500 });
  }
}
