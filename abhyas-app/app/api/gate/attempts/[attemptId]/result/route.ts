import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { QuizAttempt } from '@/lib/models/QuizAttempt';
import { QuizAnswer } from '@/lib/models/QuizAnswer';
import { Question } from '@/lib/models/Question';
import { Bookmark } from '@/lib/models/Bookmark';
import { getExamStreak } from '@/lib/db/streak-store';

export const dynamic = 'force-dynamic';

/**
 * GET /api/gate/attempts/[attemptId]/result
 * Returns complete scored GATE result breakdown, subject-wise performance,
 * MCQ vs NAT stats, detailed explanations, and bookmark flags.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ attemptId: string }> }
) {
  try {
    const guard = await requireExamApiAccess(request, 'GATE');
    if (guard.response) return guard.response;
    const user = guard.user;

    const { attemptId } = await params;
    await connectToDatabase();

    const attempt = await QuizAttempt.findOne({ id: attemptId, userId: user.id, examCode: 'GATE' }).lean() as any;
    if (!attempt) {
      return NextResponse.json({ error: 'Result not found' }, { status: 404 });
    }
    if (attempt.status === 'IN_PROGRESS') {
      return NextResponse.json({ error: 'Quiz attempt is still in progress', status: 'IN_PROGRESS' }, { status: 409 });
    }

    const [answers, bookmarks, streak] = await Promise.all([
      QuizAnswer.find({ attemptId: attempt.id, userId: user.id, examCode: 'GATE' })
        .sort({ questionNumber: 1 })
        .lean() as any,
      Bookmark.find({ userId: user.id, examCode: 'GATE' }).select('questionId').lean() as any,
      getExamStreak(user.id, 'GATE'),
    ]);

    const qIds = answers.map((a: any) => a.questionId);
    const questions = await Question.find({ id: { $in: qIds }, examCode: 'GATE' })
      .select('id subjectCode subjectName topic questionType difficulty text options correctAnswer natRange explanation metadata.treMusicRelevant')
      .lean() as any[];
    const qById = new Map<string, any>(questions.map((q) => [q.id, q]));
    const bookmarkedSet = new Set<string>(bookmarks.map((b: any) => b.questionId));

    const typeStats = {
      MCQ: { total: 0, attempted: 0, correct: 0 },
      NAT: { total: 0, attempted: 0, correct: 0 },
    };

    const breakdown = answers.map((a: any) => {
      const q = qById.get(a.questionId);
      const t = (a.questionType === 'NAT' ? 'NAT' : 'MCQ') as 'MCQ' | 'NAT';
      typeStats[t].total++;
      if (a.isAttempted) typeStats[t].attempted++;
      if (a.isCorrect) typeStats[t].correct++;

      return {
        questionId: a.questionId,
        questionNumber: a.questionNumber,
        subjectCode: a.subjectCode,
        subjectName: q?.subjectName || a.subjectCode,
        topic: q?.topic || '',
        questionType: a.questionType,
        difficulty: a.difficulty,
        text: q?.text || '',
        options: q?.options || [],
        selectedAnswer: a.selectedAnswer || '',
        correctAnswer: a.correctAnswer,
        natRange: q?.natRange || null,
        isAttempted: Boolean(a.isAttempted),
        isCorrect: Boolean(a.isCorrect),
        isMarkedForReview: Boolean(a.isMarkedForReview),
        isBookmarked: bookmarkedSet.has(a.questionId),
        explanation: q?.explanation || '',
        treMusicRelevant: Boolean(q?.metadata?.treMusicRelevant),
      };
    });

    return NextResponse.json({
      attempt: {
        id: attempt.id,
        quizTitle: attempt.quizTitle,
        quizDate: attempt.quizDate,
        mode: attempt.mode,
        status: attempt.status,
        startedAt: attempt.startedAt,
        submittedAt: attempt.submittedAt,
        durationMinutes: attempt.durationMinutes,
        totalQuestions: attempt.totalQuestions,
        attemptedCount: attempt.attemptedCount,
        correctCount: attempt.correctCount,
        incorrectCount: attempt.incorrectCount,
        unansweredCount: attempt.unansweredCount,
        markedForReviewCount: attempt.markedForReviewCount,
        score: attempt.score,
        percentage: attempt.percentage,
        streakUpdated: Boolean(attempt.streakUpdated),
        subjectBreakdown: attempt.subjectBreakdown || [],
      },
      typeStats,
      streak,
      breakdown,
    });
  } catch (err: any) {
    console.error('GATE result GET error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load result' }, { status: 500 });
  }
}
