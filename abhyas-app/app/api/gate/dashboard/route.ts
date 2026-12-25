import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import { ensureExamsAndGateSubjectsSeeded } from '@/lib/db/exam-seed';
import { getExamStreak } from '@/lib/db/streak-store';
import connectToDatabase from '@/lib/db/mongoose';
import { ExamSubject } from '@/lib/models/ExamSubject';
import { DailyQuiz } from '@/lib/models/DailyQuiz';
import { QuizAttempt } from '@/lib/models/QuizAttempt';
import { QuizAnswer } from '@/lib/models/QuizAnswer';
import { PracticeHistory } from '@/lib/models/PracticeHistory';
import { Bookmark } from '@/lib/models/Bookmark';
import { Question } from '@/lib/models/Question';
import { getTodayDateIST } from '@/lib/utils/date-utils';

export const dynamic = 'force-dynamic';

/**
 * GET /api/gate/dashboard
 * Returns strictly GATE CS/IT dashboard metrics, streak, today's quiz status,
 * subject-wise mastery, and recent attempts.
 */
export async function GET(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'GATE');
    if (guard.response) return guard.response;
    const user = guard.user;

    await ensureExamsAndGateSubjectsSeeded();
    await connectToDatabase();

    const today = getTodayDateIST();

    const [
      streak,
      subjects,
      todayQuiz,
      recentAttempts,
      quizAnswers,
      practiceAnswers,
      bookmarksCount,
      totalPublishedQuestions,
      totalPublishedQuizzes,
    ] = await Promise.all([
      getExamStreak(user.id, 'GATE'),
      ExamSubject.find({ examCode: 'GATE' }).sort({ order: 1 }).lean(),
      DailyQuiz.findOne({ examCode: 'GATE', quizDate: today }).lean(),
      QuizAttempt.find({ userId: user.id, examCode: 'GATE' })
        .sort({ startedAt: -1 })
        .limit(6)
        .select('id quizDate quizTitle mode status score percentage correctCount incorrectCount unansweredCount totalQuestions startedAt submittedAt')
        .lean(),
      QuizAnswer.find({ userId: user.id, examCode: 'GATE', isAttempted: true })
        .select('subjectCode isCorrect questionId')
        .lean(),
      PracticeHistory.find({ userId: user.id, examCode: 'GATE' })
        .select('subjectCode isCorrect questionId')
        .lean(),
      Bookmark.countDocuments({ userId: user.id, examCode: 'GATE' }),
      Question.countDocuments({ examCode: 'GATE', isPublished: true }),
      DailyQuiz.countDocuments({ examCode: 'GATE', status: 'PUBLISHED' }),
    ]);

    // Aggregate combined GATE subject mastery (quiz answers + practice history)
    const subjStats = new Map<string, { attempted: number; correct: number }>();
    const uniquePractised = new Set<string>();
    let totalCorrect = 0;
    let totalAttempted = 0;

    for (const a of quizAnswers as any[]) {
      const s = subjStats.get(a.subjectCode) || { attempted: 0, correct: 0 };
      s.attempted++;
      totalAttempted++;
      if (a.isCorrect) {
        s.correct++;
        totalCorrect++;
      }
      subjStats.set(a.subjectCode, s);
      uniquePractised.add(a.questionId);
    }

    for (const p of practiceAnswers as any[]) {
      const s = subjStats.get(p.subjectCode) || { attempted: 0, correct: 0 };
      s.attempted++;
      totalAttempted++;
      if (p.isCorrect) {
        s.correct++;
        totalCorrect++;
      }
      subjStats.set(p.subjectCode, s);
      uniquePractised.add(p.questionId);
    }

    const activeAttempt = (recentAttempts as any[]).find(
      (a) => a.status === 'IN_PROGRESS' && a.quizDate === today
    ) || null;

    const subjectProgress = (subjects as any[]).map((s) => {
      const st = subjStats.get(s.code) || { attempted: 0, correct: 0 };
      return {
        code: s.code,
        name: s.name,
        shortName: s.shortName || s.name,
        slug: s.slug,
        icon: s.icon,
        color: s.color,
        targetDailyCount: s.targetDailyCount,
        topicCount: Array.isArray(s.syllabusTopics) ? s.syllabusTopics.length : 0,
        materialCount: Array.isArray(s.studyMaterials) ? s.studyMaterials.length : 0,
        attempted: st.attempted,
        correct: st.correct,
        accuracy: st.attempted > 0 ? Math.round((st.correct / st.attempted) * 100) : 0,
      };
    });

    return NextResponse.json({
      user: { name: user.name, email: user.email },
      todayDate: today,
      streak,
      todayQuiz: todayQuiz
        ? {
            id: (todayQuiz as any).id,
            title: (todayQuiz as any).title,
            quizDate: (todayQuiz as any).quizDate,
            status: (todayQuiz as any).status,
            totalQuestions: (todayQuiz as any).totalQuestions,
            durationMinutes: (todayQuiz as any).durationMinutes,
            progressValidated: (todayQuiz as any).progressValidated || 0,
            failureReason: (todayQuiz as any).failureReason || null,
          }
        : { status: 'NOT_GENERATED', quizDate: today, totalQuestions: 80, durationMinutes: 80 },
      activeAttemptId: activeAttempt?.id || null,
      overview: {
        totalAttempted,
        totalCorrect,
        overallAccuracy: totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : 0,
        uniqueQuestionsPractised: uniquePractised.size,
        bookmarksCount,
        totalPublishedQuestions,
        totalPublishedQuizzes,
      },
      subjectProgress,
      recentAttempts,
    });
  } catch (err: any) {
    console.error('GATE dashboard error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load GATE dashboard' }, { status: 500 });
  }
}
