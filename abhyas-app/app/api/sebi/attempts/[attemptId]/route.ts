import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { QuizAttempt } from '@/lib/models/QuizAttempt';
import { DailyQuizQuestion } from '@/lib/models/DailyQuizQuestion';
import { Question } from '@/lib/models/Question';
import { finalizeSebiAttempt } from '@/lib/services/sebi-attempt-service';

export const dynamic = 'force-dynamic';

/**
 * GET /api/sebi/attempts/[attemptId]
 * NEVER leaks correctAnswer, explanation, hiddenCases, or referenceCode during active exam!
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
    if (!attempt) return NextResponse.json({ error: 'Quiz attempt not found' }, { status: 404 });

    const paperCode = attempt.paperCode === 'SEBI_P2_P2' ? 'SEBI_P2_P2' : 'SEBI_P1_P2';
    const resultPath = paperCode === 'SEBI_P2_P2' ? `/sebi/phase2/${attempt.id}/result` : `/sebi/phase1/${attempt.id}/result`;

    if (attempt.status !== 'IN_PROGRESS') {
      return NextResponse.json({ attemptId: attempt.id, status: attempt.status, redirectToResult: resultPath });
    }

    const nowMs = Date.now();
    if (!attempt.isUntimed && nowMs >= new Date(attempt.expiresAt).getTime()) {
      await finalizeSebiAttempt({ attemptId: attempt.id, userId: user.id, autoSubmitted: true });
      return NextResponse.json({ attemptId: attempt.id, status: 'AUTO_SUBMITTED', autoSubmitted: true, redirectToResult: resultPath });
    }

    let links = (await DailyQuizQuestion.find({ dailyQuizId: attempt.dailyQuizId, examCode: 'SEBI' })
      .sort({ order: 1 })
      .lean()) as any[];
    if (links.length === 0 && Array.isArray(attempt.quizConfigMeta?.questionIds)) {
      links = attempt.quizConfigMeta.questionIds.map((qid: string, idx: number) => ({
        order: idx + 1,
        questionId: qid,
      }));
    }
    const qIds = links.map((l) => l.questionId);
    const questions = (await Question.find({ id: { $in: qIds }, examCode: 'SEBI', paperCode })
      .select(
        'id subjectCode subjectName topic questionType difficulty text options metadata.marks codingSpec.tier codingSpec.maxMarks codingSpec.inputFormat codingSpec.outputFormat codingSpec.constraints codingSpec.sampleCases codingSpec.starterCode codingSpec.timeComplexity codingSpec.spaceComplexity'
      )
      .lean()) as any[];
    const qById = new Map<string, any>(questions.map((q) => [q.id, q]));

    const ordered = links
      .map((l) => {
        const q = qById.get(l.questionId);
        if (!q) return null;
        return {
          number: l.order,
          id: q.id,
          subjectCode: q.subjectCode,
          subjectName: q.subjectName,
          topic: q.topic,
          questionType: q.questionType,
          difficulty: q.difficulty,
          text: q.text,
          options: q.options || [],
          marks: q.codingSpec?.maxMarks || q.metadata?.marks || (paperCode === 'SEBI_P2_P2' ? 1 : 2),
          codingSpec: q.questionType === 'CODING' ? q.codingSpec : null,
        };
      })
      .filter(Boolean);

    if (ordered.length === 0) {
      return NextResponse.json(
        { error: 'This attempt references an older replaced quiz. Please start a fresh attempt.' },
        { status: 410 }
      );
    }

    const draftAnswers: Record<string, string> =
      attempt.draftAnswers instanceof Map
        ? Object.fromEntries(attempt.draftAnswers)
        : attempt.draftAnswers && typeof attempt.draftAnswers === 'object'
        ? attempt.draftAnswers
        : {};
    const codingLanguages: Record<string, string> =
      attempt.codingLanguages instanceof Map
        ? Object.fromEntries(attempt.codingLanguages)
        : attempt.codingLanguages && typeof attempt.codingLanguages === 'object'
        ? attempt.codingLanguages
        : {};

    const timeSpentByQuestion: Record<string, number> =
      attempt.timeSpentByQuestion instanceof Map
        ? Object.fromEntries(attempt.timeSpentByQuestion)
        : attempt.timeSpentByQuestion && typeof attempt.timeSpentByQuestion === 'object'
        ? attempt.timeSpentByQuestion
        : {};

    return NextResponse.json({
      attemptId: attempt.id,
      paperCode,
      quizTitle: attempt.quizTitle,
      quizDate: attempt.quizDate,
      mode: attempt.mode,
      status: attempt.status,
      isUntimed: Boolean(attempt.isUntimed),
      isCustomQuiz: Boolean(attempt.quizConfigMeta?.isCustomQuiz),
      startedAt: attempt.startedAt,
      expiresAt: attempt.expiresAt,
      serverNow: new Date(nowMs).toISOString(),
      durationMinutes: attempt.durationMinutes,
      totalQuestions: ordered.length,
      maxScore: attempt.maxScore || 100,
      draftAnswers,
      timeSpentByQuestion,
      codingLanguages,
      markedQuestionNumbers: attempt.markedQuestionNumbers || [],
      visitedQuestionNumbers: attempt.visitedQuestionNumbers || [1],
      questions: ordered,
    });
  } catch (err: any) {
    console.error('SEBI attempt GET error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load SEBI attempt' }, { status: 500 });
  }
}
