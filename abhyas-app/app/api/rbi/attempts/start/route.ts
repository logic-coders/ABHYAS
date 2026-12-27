import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { DailyQuiz } from '@/lib/models/DailyQuiz';
import { DailyQuizQuestion } from '@/lib/models/DailyQuizQuestion';
import { Question } from '@/lib/models/Question';
import { QuizAttempt } from '@/lib/models/QuizAttempt';
import { getTodayDateIST } from '@/lib/utils/date-utils';
import { isValidRbiSubjectCode, RbiDifficulty, RbiSubjectCode } from '@/lib/types/rbi';
import { generateRbiCustomQuestions, RBI_FULL_PAPER_CODE } from '@/lib/services/rbi-mock-generator';
import { finalizeRbiAttempt } from '@/lib/services/rbi-attempt-service';

export const dynamic = 'force-dynamic';
export const maxDuration = 240;

/**
 * POST /api/rbi/attempts/start
 * Supports:
 * 1. modeType='full_170' -> exact 170-question Full-Length Mock (QA 50, ENG 20, REAS 50, GA 50)
 * 2. modeType='custom' -> Subject-wise, Topic-wise, Mixed, Difficulty-based, Timed or Untimed quiz!
 */
export async function POST(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'RBI');
    if (guard.response) return guard.response;
    const user = guard.user;

    const body = await request.json();
    const modeType = body?.modeType === 'custom' ? 'custom' : 'full_170';
    const isUntimed = Boolean(body?.isUntimed);
    const rawNeg = Number(body?.negativeMarkRate);
    const negativeMarkRate =
      Number.isFinite(rawNeg) && rawNeg >= 0 && rawNeg <= 1 ? rawNeg : modeType === 'full_170' ? 0.3333 : 0;

    await connectToDatabase();
    const today = getTodayDateIST();

    if (modeType === 'full_170') {
      const reqDate = typeof body?.quizDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.quizDate) ? body.quizDate : today;
      const quiz = (await DailyQuiz.findOne({
        examCode: 'RBI',
        paperCode: RBI_FULL_PAPER_CODE,
        quizDate: reqDate,
        status: 'PUBLISHED',
      }).lean()) as any;
      if (!quiz) {
        return NextResponse.json({ error: `No published 170-Q full mock found for ${reqDate}. Generate it first.` }, { status: 404 });
      }
      const qCount = await DailyQuizQuestion.countDocuments({ dailyQuizId: quiz.id, examCode: 'RBI' });
      if (qCount !== 170) {
        return NextResponse.json({ error: `Full mock integrity error: expected 170 questions, found ${qCount}.` }, { status: 500 });
      }

      const existing = (await QuizAttempt.findOne({
        userId: user.id,
        examCode: 'RBI',
        dailyQuizId: quiz.id,
        status: 'IN_PROGRESS',
      }).lean()) as any;
      if (existing) {
        if (existing.isUntimed || Date.now() < new Date(existing.expiresAt).getTime()) {
          return NextResponse.json({ attemptId: existing.id, resumed: true });
        }
        await finalizeRbiAttempt({ attemptId: existing.id, userId: user.id, autoSubmitted: true });
      }

      const priorCompleted = await QuizAttempt.countDocuments({
        userId: user.id,
        examCode: 'RBI',
        dailyQuizId: quiz.id,
        status: { $in: ['SUBMITTED', 'AUTO_SUBMITTED'] },
      });
      const durationMinutes = Math.max(30, Math.min(240, Number(body?.durationMinutes) || quiz.durationMinutes || 135));
      const now = Date.now();
      const attemptId = uuidv4();

      await QuizAttempt.create({
        id: attemptId,
        userId: user.id,
        examCode: 'RBI',
        paperCode: RBI_FULL_PAPER_CODE,
        dailyQuizId: quiz.id,
        quizDate: quiz.quizDate,
        quizTitle: quiz.title,
        mode: !isUntimed && reqDate === today && priorCompleted === 0 ? 'official' : 'retake',
        status: 'IN_PROGRESS',
        startedAt: new Date(now).toISOString(),
        expiresAt: isUntimed
          ? new Date(now + 24 * 60 * 60 * 1000).toISOString()
          : new Date(now + durationMinutes * 60 * 1000).toISOString(),
        durationMinutes,
        totalQuestions: 170,
        maxScore: 170,
        unansweredCount: 170,
        isUntimed,
        negativeMarkRate,
        draftAnswers: new Map(),
        timeSpentByQuestion: new Map(),
        markedQuestionNumbers: [],
        visitedQuestionNumbers: [1],
      });

      return NextResponse.json({ attemptId, resumed: false, totalQuestions: 170 }, { status: 201 });
    }

    // Custom / Subject-wise / Topic-wise / Difficulty / Mixed quiz
    const rawSubj = String(body?.subjectCode || 'ALL').toUpperCase();
    const subjectCode: RbiSubjectCode | 'ALL' = isValidRbiSubjectCode(rawSubj) ? rawSubj : 'ALL';
    const topic = typeof body?.topic === 'string' && body.topic !== 'ALL' ? body.topic.trim() : '';
    const rawDiff = String(body?.difficulty || '').toLowerCase();
    const difficulty: RbiDifficulty | undefined =
      rawDiff === 'easy' || rawDiff === 'medium' || rawDiff === 'hard'
        ? rawDiff
        : rawDiff === 'advanced'
        ? 'hard'
        : undefined;
    const count = Math.max(5, Math.min(50, Number(body?.count) || 15));
    const allowAiTopUp = body?.generateIfNeeded !== false;

    const filter: Record<string, any> = { examCode: 'RBI', isPublished: true };
    if (subjectCode !== 'ALL') filter.subjectCode = subjectCode;
    if (topic) filter.topic = { $regex: topic.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    if (difficulty) filter.difficulty = difficulty;

    let pool = (await Question.find(filter).select('id').lean()) as any[];
    // Shuffle pool
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    let selectedIds: string[] = pool.slice(0, count).map((p) => p.id);

    if (selectedIds.length < count && allowAiTopUp) {
      const missing = Math.min(20, count - selectedIds.length);
      const targetSubj: RbiSubjectCode =
        subjectCode !== 'ALL'
          ? subjectCode
          : (['QA', 'REAS', 'GA', 'ENG'][Math.floor(Math.random() * 4)] as RbiSubjectCode);
      const gen = await generateRbiCustomQuestions({
        subjectCode: targetSubj,
        topic: topic || undefined,
        difficulty,
        count: Math.max(5, missing),
      });
      for (const id of gen.questionIds) {
        if (!selectedIds.includes(id) && selectedIds.length < count) selectedIds.push(id);
      }
    }

    if (selectedIds.length === 0) {
      return NextResponse.json(
        { error: 'No matching RBI questions found yet. Try generating a Full Mock or choose a different filter.' },
        { status: 404 }
      );
    }

    const durationMinutes = Math.max(
      5,
      Math.min(180, Number(body?.durationMinutes) || Math.ceil(selectedIds.length * 0.8))
    );
    const now = Date.now();
    const attemptId = uuidv4();
    const labelParts = [
      subjectCode === 'ALL' ? 'Mixed RBI' : subjectCode,
      topic || 'All Topics',
      difficulty ? difficulty.toUpperCase() : '',
    ].filter(Boolean);

    await QuizAttempt.create({
      id: attemptId,
      userId: user.id,
      examCode: 'RBI',
      paperCode: 'RBI_CUSTOM',
      dailyQuizId: `custom-${attemptId}`,
      quizDate: today,
      quizTitle: `Practice Quiz • ${labelParts.join(' • ')} (${selectedIds.length} Qs)`,
      mode: 'retake',
      status: 'IN_PROGRESS',
      startedAt: new Date(now).toISOString(),
      expiresAt: isUntimed
        ? new Date(now + 24 * 60 * 60 * 1000).toISOString()
        : new Date(now + durationMinutes * 60 * 1000).toISOString(),
      durationMinutes,
      totalQuestions: selectedIds.length,
      maxScore: selectedIds.length,
      unansweredCount: selectedIds.length,
      isUntimed,
      negativeMarkRate,
      quizConfigMeta: { questionIds: selectedIds, subjectCode, topic, difficulty },
      draftAnswers: new Map(),
      timeSpentByQuestion: new Map(),
      markedQuestionNumbers: [],
      visitedQuestionNumbers: [1],
    });

    return NextResponse.json({ attemptId, resumed: false, totalQuestions: selectedIds.length }, { status: 201 });
  } catch (err: any) {
    console.error('RBI attempt start error:', err);
    return NextResponse.json({ error: err.message || 'Failed to start RBI quiz' }, { status: 500 });
  }
}
