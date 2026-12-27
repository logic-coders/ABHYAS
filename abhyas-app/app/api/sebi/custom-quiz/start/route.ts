import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { Question } from '@/lib/models/Question';
import { QuizAnswer } from '@/lib/models/QuizAnswer';
import { PracticeHistory } from '@/lib/models/PracticeHistory';
import { QuizAttempt } from '@/lib/models/QuizAttempt';
import { isValidSebiPaperCode, SebiPaperCode } from '@/lib/types';
import { getTodayDateIST } from '@/lib/utils/date-utils';
import { generateSebiCustomQuestions, SebiCustomDifficulty } from '@/lib/services/sebi-custom-generator';

export const dynamic = 'force-dynamic';
export const maxDuration = 180;

/**
 * POST /api/sebi/custom-quiz/start
 * Launches a Phase I IT OR Phase II IT custom/topic/subtopic/mixed/difficulty/adaptive quiz.
 * STRICTLY isolates paperCode — NEVER pulls Phase I questions into Phase II or vice versa.
 */
export async function POST(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'SEBI');
    if (guard.response) return guard.response;
    const user = guard.user;

    const body = await request.json();
    const rawPaper = String(body?.paperCode || 'SEBI_P1_P2').toUpperCase();
    const paperCode: SebiPaperCode = isValidSebiPaperCode(rawPaper) ? rawPaper : 'SEBI_P1_P2';
    const subjectCode = String(body?.subjectCode || 'ALL').toUpperCase();
    const topic = String(body?.topic || '').trim();
    const difficultyRaw = String(body?.difficulty || 'mixed').toLowerCase();
    const difficulty: SebiCustomDifficulty | 'mixed' =
      ['easy', 'medium', 'hard', 'advanced'].includes(difficultyRaw)
        ? (difficultyRaw as SebiCustomDifficulty)
        : 'mixed';
    const count = Math.min(30, Math.max(5, Math.round(Number(body?.count) || 10)));
    const isUntimed = Boolean(body?.isUntimed);
    const adaptiveMode: 'normal' | 'weak_areas' | 'reintroduce_wrong' =
      body?.adaptiveMode === 'weak_areas' || body?.adaptiveMode === 'reintroduce_wrong'
        ? body.adaptiveMode
        : 'normal';
    const allowAiTopUp = body?.allowAiTopUp !== false;

    const defaultPos = paperCode === 'SEBI_P2_P2' ? 1 : 2;
    const defaultNeg = paperCode === 'SEBI_P2_P2' ? 0.25 : 0.5;
    const positiveMarks =
      typeof body?.positiveMarks === 'number' && body.positiveMarks > 0 && body.positiveMarks <= 5
        ? body.positiveMarks
        : defaultPos;
    const negativeMarkRate =
      typeof body?.negativeMarkRate === 'number' && body.negativeMarkRate >= 0 && body.negativeMarkRate <= 2
        ? body.negativeMarkRate
        : defaultNeg;

    await connectToDatabase();

    let questionIds: string[] = [];
    const baseQuery: Record<string, any> = {
      examCode: 'SEBI',
      paperCode,
      isPublished: true,
      questionType: 'MCQ',
    };

    if (adaptiveMode === 'reintroduce_wrong') {
      const [ans, prac] = await Promise.all([
        QuizAnswer.find({ userId: user.id, examCode: 'SEBI', paperCode, isAttempted: true })
          .select('questionId isCorrect')
          .lean() as any,
        PracticeHistory.find({ userId: user.id, examCode: 'SEBI', paperCode })
          .select('questionId isCorrect')
          .lean() as any,
      ]);
      const solved = new Set<string>([...ans, ...prac].filter((r) => r.isCorrect).map((r) => r.questionId));
      const wrong = Array.from(
        new Set<string>([...ans, ...prac].filter((r) => !r.isCorrect && !solved.has(r.questionId)).map((r) => r.questionId))
      );
      if (wrong.length === 0) {
        return NextResponse.json(
          { error: 'No unresolved wrong questions in this module yet! Try a topic or mixed drill.' },
          { status: 400 }
        );
      }
      const docs = (await Question.find({ ...baseQuery, id: { $in: wrong } })
        .limit(count)
        .select('id')
        .lean()) as any[];
      questionIds = docs.map((d) => d.id);
    } else {
      const qFilter: Record<string, any> = { ...baseQuery };
      if (adaptiveMode === 'weak_areas') {
        const [ans, prac] = await Promise.all([
          QuizAnswer.find({ userId: user.id, examCode: 'SEBI', paperCode, isAttempted: true })
            .select('subjectCode isCorrect')
            .lean() as any,
          PracticeHistory.find({ userId: user.id, examCode: 'SEBI', paperCode })
            .select('subjectCode isCorrect')
            .lean() as any,
        ]);
        const smap = new Map<string, { att: number; cor: number }>();
        for (const r of [...ans, ...prac]) {
          const e = smap.get(r.subjectCode) || { att: 0, cor: 0 };
          e.att++;
          if (r.isCorrect) e.cor++;
          smap.set(r.subjectCode, e);
        }
        const weakest = Array.from(smap.entries())
          .filter(([, v]) => v.att >= 1 && v.cor / v.att < 0.7)
          .sort((a, b) => a[1].cor / a[1].att - b[1].cor / b[1].att)
          .map(([k]) => k)
          .slice(0, 2);
        if (weakest.length > 0) qFilter.subjectCode = { $in: weakest };
      } else {
        if (subjectCode !== 'ALL' && subjectCode !== 'MIXED') qFilter.subjectCode = subjectCode;
        if (topic) qFilter.topic = { $regex: topic.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
      }

      if (difficulty !== 'mixed') {
        qFilter.difficulty = difficulty === 'advanced' ? 'hard' : difficulty;
      }

      const pool = (await Question.aggregate([
        { $match: qFilter },
        { $sample: { size: count } },
        { $project: { id: 1, _id: 0 } },
      ])) as any[];
      questionIds = pool.map((d) => d.id);

      // If strict topic/difficulty bank has fewer than requested, generate verified fresh MCQs!
      if (questionIds.length < count && allowAiTopUp) {
        const deficit = Math.min(10, count - questionIds.length);
        try {
          const gen = await generateSebiCustomQuestions({
            paperCode,
            subjectCode: subjectCode !== 'ALL' && subjectCode !== 'MIXED' ? subjectCode : undefined,
            topic: topic || undefined,
            difficulty,
            count: deficit,
          });
          questionIds = Array.from(new Set([...questionIds, ...gen.ids]));
        } catch (genErr) {
          console.warn('SEBI custom AI top-up warning:', genErr);
        }
      }

      // Relax topic regex if still empty
      if (questionIds.length === 0 && topic) {
        const fallbackFilter: Record<string, any> = { ...baseQuery };
        if (subjectCode !== 'ALL' && subjectCode !== 'MIXED') fallbackFilter.subjectCode = subjectCode;
        const fbPool = (await Question.aggregate([
          { $match: fallbackFilter },
          { $sample: { size: count } },
          { $project: { id: 1, _id: 0 } },
        ])) as any[];
        questionIds = fbPool.map((d) => d.id);
      }
    }

    if (questionIds.length === 0) {
      return NextResponse.json(
        { error: 'No matching questions found for this configuration. Try broadening filters.' },
        { status: 404 }
      );
    }

    const totalQ = questionIds.length;
    const durationMinutes = isUntimed
      ? 240
      : Math.max(5, Math.min(180, Number(body?.durationMinutes) || Math.round(totalQ * (paperCode === 'SEBI_P2_P2' ? 1.8 : 0.8))));
    const now = Date.now();
    const attemptId = uuidv4();
    const today = getTodayDateIST();
    const maxScore = Math.round(totalQ * positiveMarks * 100) / 100;

    const labelParts = [
      paperCode === 'SEBI_P2_P2' ? 'Phase II IT' : 'Phase I IT',
      adaptiveMode === 'reintroduce_wrong'
        ? 'Revision Queue'
        : adaptiveMode === 'weak_areas'
        ? 'Adaptive Weak-Area Drill'
        : topic || (subjectCode !== 'ALL' ? subjectCode : 'Mixed Practice'),
      `(${difficulty})`,
    ];

    await QuizAttempt.create({
      id: attemptId,
      userId: user.id,
      examCode: 'SEBI',
      paperCode,
      dailyQuizId: `sebi-custom-${attemptId}`,
      quizDate: today,
      quizTitle: labelParts.join(' · '),
      mode: 'retake',
      status: 'IN_PROGRESS',
      startedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + durationMinutes * 60 * 1000).toISOString(),
      durationMinutes,
      totalQuestions: totalQ,
      unansweredCount: totalQ,
      maxScore,
      isUntimed,
      negativeMarkRate,
      quizConfigMeta: {
        isCustomQuiz: true,
        isModelledPractice: true,
        questionIds,
        positiveMarks,
        negativeMarkRate,
        subjectCode,
        topic: topic || null,
        difficulty,
        adaptiveMode,
      },
      visitedQuestionNumbers: [1],
    });

    const redirectPath = paperCode === 'SEBI_P2_P2' ? `/sebi/phase2/${attemptId}` : `/sebi/phase1/${attemptId}`;
    return NextResponse.json({
      success: true,
      attemptId,
      paperCode,
      totalQuestions: totalQ,
      durationMinutes,
      isUntimed,
      redirectPath,
    });
  } catch (err: any) {
    console.error('SEBI custom quiz start error:', err);
    return NextResponse.json({ error: err.message || 'Failed to start custom quiz' }, { status: 500 });
  }
}
