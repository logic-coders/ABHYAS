import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { Question } from '@/lib/models/Question';
import { PracticeHistory } from '@/lib/models/PracticeHistory';

export const dynamic = 'force-dynamic';

/**
 * POST /api/tre/practice/answer
 * Practice Mode answer submission: never affects official TRE daily streak.
 */
export async function POST(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'TRE');
    if (guard.response) return guard.response;
    const user = guard.user;

    const body = await request.json();
    const { questionId, selectedAnswer, source = 'practice_mode' } = body || {};

    if (!questionId || typeof questionId !== 'string') {
      return NextResponse.json({ error: 'questionId is required' }, { status: 400 });
    }

    const normalized = String(selectedAnswer || '').trim().toUpperCase().replace(/[^A-D]/g, '').slice(0, 1);
    if (!normalized) {
      return NextResponse.json({ error: 'Please select an option first.' }, { status: 400 });
    }

    await connectToDatabase();
    const question = (await Question.findOne({ id: questionId, examCode: 'TRE', isPublished: true }).lean()) as any;
    if (!question) {
      return NextResponse.json({ error: 'TRE question not found' }, { status: 404 });
    }

    const correctLetter = String(question.correctAnswer || '').trim().toUpperCase().slice(0, 1);
    const isCorrect = normalized === correctLetter;
    const allowedSource = ['practice_mode', 'incorrect_review', 'bookmark_review', 'daily_history'].includes(source)
      ? source
      : 'practice_mode';

    await PracticeHistory.create({
      id: uuidv4(),
      userId: user.id,
      examCode: 'TRE',
      questionId: question.id,
      subjectCode: question.subjectCode,
      difficulty: question.difficulty,
      questionType: 'MCQ',
      selectedAnswer: normalized,
      correctAnswer: correctLetter,
      isCorrect,
      source: allowedSource,
      practicedAt: new Date().toISOString(),
    });

    return NextResponse.json({
      questionId: question.id,
      selectedAnswer: normalized,
      correctAnswer: correctLetter,
      isCorrect,
      explanation: question.explanation,
      explanationHi: question.explanationHi || '',
      streakAffected: false,
    });
  } catch (err: any) {
    console.error('TRE practice answer POST error:', err);
    return NextResponse.json({ error: err.message || 'Failed to record practice answer' }, { status: 500 });
  }
}
