import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { Question } from '@/lib/models/Question';
import { PracticeHistory } from '@/lib/models/PracticeHistory';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'RBI');
    if (guard.response) return guard.response;
    const user = guard.user;

    const body = await request.json();
    const { questionId, selectedAnswer } = body || {};
    if (!questionId || typeof questionId !== 'string') {
      return NextResponse.json({ error: 'questionId is required' }, { status: 400 });
    }

    await connectToDatabase();
    const question = (await Question.findOne({ id: questionId, examCode: 'RBI', isPublished: true }).lean()) as any;
    if (!question) return NextResponse.json({ error: 'RBI question not found' }, { status: 404 });

    const normalized = String(selectedAnswer || '').trim().toUpperCase().replace(/[^A-D]/g, '').slice(0, 1);
    if (!normalized) return NextResponse.json({ error: 'Select an option (A–D).' }, { status: 400 });

    const correct = String(question.correctAnswer || '').trim().toUpperCase().slice(0, 1);
    const isCorrect = normalized === correct;

    await PracticeHistory.create({
      id: uuidv4(),
      userId: user.id,
      examCode: 'RBI',
      paperCode: 'RBI_PRACTICE',
      questionId: question.id,
      subjectCode: question.subjectCode,
      difficulty: question.difficulty,
      questionType: 'MCQ',
      selectedAnswer: normalized,
      correctAnswer: correct,
      isCorrect,
      marksAwarded: isCorrect ? 1 : -0.33,
      maxMarks: 1,
      source: 'practice_mode',
      practicedAt: new Date().toISOString(),
    });

    return NextResponse.json({
      questionId: question.id,
      selectedAnswer: normalized,
      correctAnswer: correct,
      isCorrect,
      explanation: question.explanation,
      streakAffected: false,
    });
  } catch (err: any) {
    console.error('RBI practice answer error:', err);
    return NextResponse.json({ error: err.message || 'Failed to record answer' }, { status: 500 });
  }
}
