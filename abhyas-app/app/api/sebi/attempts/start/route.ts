import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { DailyQuiz } from '@/lib/models/DailyQuiz';
import { DailyQuizQuestion } from '@/lib/models/DailyQuizQuestion';
import { QuizAttempt } from '@/lib/models/QuizAttempt';
import { getTodayDateIST } from '@/lib/utils/date-utils';
import { isValidSebiPaperCode, SEBI_PAPER_META, SebiPaperCode } from '@/lib/types';
import { finalizeSebiAttempt } from '@/lib/services/sebi-attempt-service';

export const dynamic = 'force-dynamic';

/**
 * POST /api/sebi/attempts/start
 * Body: { paperCode: 'SEBI_P1_P2' | 'SEBI_P2_P2', quizDate?: 'YYYY-MM-DD' }
 */
export async function POST(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'SEBI');
    if (guard.response) return guard.response;
    const user = guard.user;

    let body: any = {};
    try { body = await request.json(); } catch { body = {}; }

    const rawPaper = String(body?.paperCode || 'SEBI_P1_P2').toUpperCase();
    const paperCode: SebiPaperCode = isValidSebiPaperCode(rawPaper) ? rawPaper : 'SEBI_P1_P2';
    const meta = SEBI_PAPER_META[paperCode];

    const today = getTodayDateIST();
    const rawDate = typeof body?.quizDate === 'string' ? body.quizDate.trim() : '';
    const quizDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : today;
    if (quizDate > today) {
      return NextResponse.json({ error: 'Cannot start a future SEBI quiz.' }, { status: 400 });
    }

    await connectToDatabase();
    const quiz = (await DailyQuiz.findOne({ examCode: 'SEBI', paperCode, quizDate, status: 'PUBLISHED' }).lean()) as any;
    if (!quiz) {
      return NextResponse.json({ error: `No published ${meta.shortLabel} quiz found for ${quizDate}.` }, { status: 404 });
    }

    const qCount = await DailyQuizQuestion.countDocuments({ dailyQuizId: quiz.id, examCode: 'SEBI' });
    if (qCount !== quiz.totalQuestions) {
      return NextResponse.json({ error: 'Quiz integrity check failed.' }, { status: 500 });
    }

    const existingInProgress = (await QuizAttempt.findOne({
      userId: user.id,
      examCode: 'SEBI',
      paperCode,
      dailyQuizId: quiz.id,
      status: 'IN_PROGRESS',
    }).lean()) as any;

    if (existingInProgress) {
      if (Date.now() < new Date(existingInProgress.expiresAt).getTime()) {
        return NextResponse.json({
          attemptId: existingInProgress.id,
          paperCode,
          resumed: true,
          mode: existingInProgress.mode,
          expiresAt: existingInProgress.expiresAt,
        });
      }
      await finalizeSebiAttempt({
        attemptId: existingInProgress.id,
        userId: user.id,
        autoSubmitted: true,
      });
    }

    const priorCompleted = await QuizAttempt.countDocuments({
      userId: user.id,
      examCode: 'SEBI',
      paperCode,
      dailyQuizId: quiz.id,
      status: { $in: ['SUBMITTED', 'AUTO_SUBMITTED'] },
    });
    const mode: 'official' | 'retake' = quizDate === today && priorCompleted === 0 ? 'official' : 'retake';

    const now = Date.now();
    const durationMinutes = quiz.durationMinutes || meta.durationMinutes;
    const expiresAt = new Date(now + durationMinutes * 60 * 1000).toISOString();
    const attemptId = uuidv4();

    await QuizAttempt.create({
      id: attemptId,
      userId: user.id,
      examCode: 'SEBI',
      paperCode,
      dailyQuizId: quiz.id,
      quizDate: quiz.quizDate,
      quizTitle: quiz.title,
      mode,
      status: 'IN_PROGRESS',
      startedAt: new Date(now).toISOString(),
      expiresAt,
      durationMinutes,
      totalQuestions: quiz.totalQuestions,
      maxScore: meta.maxMarks,
      unansweredCount: quiz.totalQuestions,
      draftAnswers: new Map(),
      codingLanguages: new Map(),
      markedQuestionNumbers: [],
      visitedQuestionNumbers: [1],
    });

    return NextResponse.json(
      { attemptId, paperCode, resumed: false, mode, expiresAt, durationMinutes, totalQuestions: quiz.totalQuestions },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('SEBI attempt start error:', err);
    return NextResponse.json({ error: err.message || 'Failed to start SEBI attempt' }, { status: 500 });
  }
}
