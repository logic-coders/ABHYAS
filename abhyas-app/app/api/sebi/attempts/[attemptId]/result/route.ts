import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { QuizAttempt } from '@/lib/models/QuizAttempt';
import { QuizAnswer } from '@/lib/models/QuizAnswer';
import { Question } from '@/lib/models/Question';
import { Bookmark } from '@/lib/models/Bookmark';

export const dynamic = 'force-dynamic';

/**
 * GET /api/sebi/attempts/[attemptId]/result
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { attemptId: string } }
) {
  try {
    const guard = await requireExamApiAccess(request, 'SEBI');
    if (guard.response) return guard.response;
    const user = guard.user;
    const { attemptId } = params;

    await connectToDatabase();
    const attempt = (await QuizAttempt.findOne({ id: attemptId, userId: user.id, examCode: 'SEBI' }).lean()) as any;
    if (!attempt) return NextResponse.json({ error: 'Result not found' }, { status: 404 });
    if (attempt.status === 'IN_PROGRESS') {
      return NextResponse.json({ error: 'Attempt is still in progress', status: 'IN_PROGRESS' }, { status: 409 });
    }

    const paperCode = attempt.paperCode === 'SEBI_P2_P2' ? 'SEBI_P2_P2' : 'SEBI_P1_P2';

    const [answers, bookmarks] = await Promise.all([
      QuizAnswer.find({ attemptId: attempt.id, userId: user.id, examCode: 'SEBI', paperCode })
        .sort({ questionNumber: 1 })
        .lean() as any,
      Bookmark.find({ userId: user.id, examCode: 'SEBI', paperCode }).select('questionId').lean() as any,
    ]);

    const qIds = answers.map((a: any) => a.questionId);
    const questions = (await Question.find({ id: { $in: qIds }, examCode: 'SEBI', paperCode })
      .select('id subjectCode subjectName topic questionType difficulty text options correctAnswer explanation codingSpec')
      .lean()) as any[];
    const qById = new Map<string, any>(questions.map((q) => [q.id, q]));
    const bookmarkedSet = new Set<string>(bookmarks.map((b: any) => b.questionId));

    const breakdown = answers.map((a: any) => {
      const q = qById.get(a.questionId);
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
        isAttempted: Boolean(a.isAttempted),
        isCorrect: Boolean(a.isCorrect),
        isMarkedForReview: Boolean(a.isMarkedForReview),
        isBookmarked: bookmarkedSet.has(a.questionId),
        marksAwarded: a.marksAwarded ?? 0,
        maxMarks: a.maxMarks ?? 1,
        language: a.language || '',
        countedInTier: a.countedInTier !== false,
        evaluation: a.evaluationJson || null,
        codingSpec: q?.questionType === 'CODING' ? q.codingSpec : null,
        explanation: q?.explanation || '',
      };
    });

    return NextResponse.json({
      attempt: {
        id: attempt.id,
        paperCode,
        quizTitle: attempt.quizTitle,
        quizDate: attempt.quizDate,
        mode: attempt.mode,
        status: attempt.status,
        durationMinutes: attempt.durationMinutes,
        totalQuestions: attempt.totalQuestions,
        attemptedCount: attempt.attemptedCount,
        correctCount: attempt.correctCount,
        incorrectCount: attempt.incorrectCount,
        unansweredCount: attempt.unansweredCount,
        score: attempt.score,
        maxScore: attempt.maxScore || 100,
        negativeMarks: attempt.negativeMarks || 0,
        percentage: attempt.percentage,
        streakUpdated: Boolean(attempt.streakUpdated),
        isCustomQuiz: Boolean(attempt.quizConfigMeta?.isCustomQuiz),
        isUntimed: Boolean(attempt.isUntimed),
        weakTopics: attempt.weakTopics || [],
        subjectBreakdown: attempt.subjectBreakdown || [],
      },
      breakdown,
    });
  } catch (err: any) {
    console.error('SEBI result GET error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load result' }, { status: 500 });
  }
}
