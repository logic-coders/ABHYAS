import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { Question } from '@/lib/models/Question';
import { PracticeHistory } from '@/lib/models/PracticeHistory';
import { evaluateGateAnswer } from '@/lib/services/gate-scoring';

export const dynamic = 'force-dynamic';

/**
 * POST /api/gate/practice/answer
 * Practice Mode answer submission:
 * Records answer in PracticeHistory WITHOUT modifying daily streak or official quiz attempts!
 */
export async function POST(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'GATE');
    if (guard.response) return guard.response;
    const user = guard.user;

    const body = await request.json();
    const { questionId, selectedAnswer, source = 'practice_mode' } = body || {};

    if (!questionId || typeof questionId !== 'string') {
      return NextResponse.json({ error: 'questionId is required' }, { status: 400 });
    }

    await connectToDatabase();
    const question = await Question.findOne({ id: questionId, examCode: 'GATE', isPublished: true }).lean() as any;
    if (!question) {
      return NextResponse.json({ error: 'GATE question not found' }, { status: 404 });
    }

    const evaluation = evaluateGateAnswer({
      questionType: question.questionType,
      selectedAnswer,
      correctAnswer: question.correctAnswer,
      natRange: question.natRange,
    });

    if (!evaluation.isAttempted) {
      return NextResponse.json({ error: 'Please select or enter an answer first.' }, { status: 400 });
    }

    const allowedSource = ['practice_mode', 'incorrect_review', 'bookmark_review', 'daily_history'].includes(source)
      ? source
      : 'practice_mode';

    await PracticeHistory.create({
      id: uuidv4(),
      userId: user.id,
      examCode: 'GATE',
      questionId: question.id,
      subjectCode: question.subjectCode,
      difficulty: question.difficulty,
      questionType: question.questionType,
      selectedAnswer: evaluation.normalizedSelected,
      correctAnswer: question.correctAnswer,
      isCorrect: evaluation.isCorrect,
      source: allowedSource,
      practicedAt: new Date().toISOString(),
    });

    return NextResponse.json({
      questionId: question.id,
      selectedAnswer: evaluation.normalizedSelected,
      correctAnswer: question.correctAnswer,
      natRange: question.natRange || null,
      isCorrect: evaluation.isCorrect,
      explanation: question.explanation,
      streakAffected: false,
    });
  } catch (err: any) {
    console.error('GATE practice answer POST error:', err);
    return NextResponse.json({ error: err.message || 'Failed to record practice answer' }, { status: 500 });
  }
}
