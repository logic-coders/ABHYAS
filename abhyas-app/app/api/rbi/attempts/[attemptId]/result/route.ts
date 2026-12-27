import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { QuizAttempt } from '@/lib/models/QuizAttempt';
import { QuizAnswer } from '@/lib/models/QuizAnswer';
import { Question } from '@/lib/models/Question';
import { Bookmark } from '@/lib/models/Bookmark';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: { attemptId: string } }
) {
  try {
    const guard = await requireExamApiAccess(request, 'RBI');
    if (guard.response) return guard.response;
    const user = guard.user;
    const { attemptId } = params;

    await connectToDatabase();
    const attempt = (await QuizAttempt.findOne({ id: attemptId, userId: user.id, examCode: 'RBI' }).lean()) as any;
    if (!attempt) return NextResponse.json({ error: 'Result not found' }, { status: 404 });
    if (attempt.status === 'IN_PROGRESS') {
      return NextResponse.json({ error: 'Attempt still in progress', status: 'IN_PROGRESS' }, { status: 409 });
    }

    const [answers, bookmarks] = await Promise.all([
      QuizAnswer.find({ attemptId: attempt.id, userId: user.id, examCode: 'RBI' }).sort({ questionNumber: 1 }).lean() as any,
      Bookmark.find({ userId: user.id, examCode: 'RBI' }).select('questionId').lean() as any,
    ]);

    const qIds = answers.map((a: any) => a.questionId);
    const questions = (await Question.find({ id: { $in: qIds }, examCode: 'RBI' })
      .select('id subjectCode subjectName topic difficulty text options correctAnswer explanation')
      .lean()) as any[];
    const qById = new Map<string, any>(questions.map((q) => [q.id, q]));
    const bmSet = new Set<string>(bookmarks.map((b: any) => b.questionId));

    let totalTime = 0;
    let timeEntries = 0;
    const breakdown = answers.map((a: any) => {
      const q = qById.get(a.questionId);
      const sec = Number(a.evaluationJson?.timeSpentSeconds || 0);
      if (sec > 0) {
        totalTime += sec;
        timeEntries++;
      }
      return {
        questionId: a.questionId,
        questionNumber: a.questionNumber,
        subjectCode: a.subjectCode,
        subjectName: q?.subjectName || a.subjectCode,
        topic: q?.topic || '',
        difficulty: a.difficulty,
        text: q?.text || '',
        options: q?.options || [],
        selectedAnswer: a.selectedAnswer || '',
        correctAnswer: a.correctAnswer,
        isAttempted: Boolean(a.isAttempted),
        isCorrect: Boolean(a.isCorrect),
        isBookmarked: bmSet.has(a.questionId),
        marksAwarded: a.marksAwarded ?? 0,
        timeSpentSeconds: sec,
        explanation: q?.explanation || '',
      };
    });

    return NextResponse.json({
      attempt: {
        id: attempt.id,
        paperCode: attempt.paperCode,
        quizTitle: attempt.quizTitle,
        quizDate: attempt.quizDate,
        mode: attempt.mode,
        status: attempt.status,
        durationMinutes: attempt.durationMinutes,
        isUntimed: Boolean(attempt.isUntimed),
        negativeMarkRate: typeof attempt.negativeMarkRate === 'number' ? attempt.negativeMarkRate : 0.3333,
        totalQuestions: attempt.totalQuestions,
        attemptedCount: attempt.attemptedCount,
        correctCount: attempt.correctCount,
        incorrectCount: attempt.incorrectCount,
        unansweredCount: attempt.unansweredCount,
        score: attempt.score,
        maxScore: attempt.maxScore || attempt.totalQuestions,
        negativeMarks: attempt.negativeMarks || 0,
        percentage: attempt.percentage,
        avgTimeSeconds: timeEntries > 0 ? Math.round(totalTime / timeEntries) : 0,
        subjectBreakdown: attempt.subjectBreakdown || [],
        weakTopics: attempt.weakTopics || [],
      },
      breakdown,
    });
  } catch (err: any) {
    console.error('RBI result GET error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load result' }, { status: 500 });
  }
}
