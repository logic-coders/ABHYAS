import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { Question } from '@/lib/models/Question';
import { PracticeHistory } from '@/lib/models/PracticeHistory';
import { SebiCodingLanguage, SebiCodingTier } from '@/lib/types';
import { gradeSebiCodingSubmission } from '@/lib/services/sebi-coding-grader';

export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/**
 * POST /api/sebi/practice/answer
 * Supports Phase I Paper 2 (5-option MCQ, +2.0/−0.5) & Phase II Paper 2 (5-option MCQ, +1.0/−0.25).
 * Never affects official daily streak!
 */
export async function POST(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'SEBI');
    if (guard.response) return guard.response;
    const user = guard.user;

    const body = await request.json();
    const { questionId, selectedAnswer, language = 'python', source = 'practice_mode' } = body || {};

    if (!questionId || typeof questionId !== 'string') {
      return NextResponse.json({ error: 'questionId is required' }, { status: 400 });
    }

    await connectToDatabase();
    const question = (await Question.findOne({ id: questionId, examCode: 'SEBI', isPublished: true }).lean()) as any;
    if (!question) {
      return NextResponse.json({ error: 'SEBI IT question not found' }, { status: 404 });
    }

    const paperCode = question.paperCode === 'SEBI_P2_P2' ? 'SEBI_P2_P2' : 'SEBI_P1_P2';
    const allowedSource = ['practice_mode', 'incorrect_review', 'bookmark_review', 'daily_history'].includes(source)
      ? source
      : 'practice_mode';

    if (question.questionType === 'CODING') {
      const code = String(selectedAnswer || '').trim();
      const lang: SebiCodingLanguage = language === 'java' || language === 'cpp' ? language : 'python';
      if (code.length < 15) {
        return NextResponse.json({ error: 'Please write your solution code first.' }, { status: 400 });
      }

      const evalRes = await gradeSebiCodingSubmission({
        title: question.topic || 'Coding Problem',
        statement: question.text,
        inputFormat: question.codingSpec?.inputFormat || '',
        outputFormat: question.codingSpec?.outputFormat || '',
        constraints: question.codingSpec?.constraints || '',
        tier: (question.codingSpec?.tier as SebiCodingTier) || 'SIMPLE',
        maxMarks: question.codingSpec?.maxMarks || 10,
        expectedTimeComplexity: question.codingSpec?.timeComplexity || 'O(n)',
        sampleCases: question.codingSpec?.sampleCases || [],
        hiddenCases: question.codingSpec?.hiddenCases || [],
        referenceCode: question.codingSpec?.referenceCode || {},
        language: lang,
        code,
      });

      const isSolved = evalRes.marksAwarded >= evalRes.maxMarks * 0.8;

      await PracticeHistory.create({
        id: uuidv4(),
        userId: user.id,
        examCode: 'SEBI',
        paperCode,
        questionId: question.id,
        subjectCode: question.subjectCode,
        difficulty: question.difficulty,
        questionType: 'CODING',
        selectedAnswer: code.slice(0, 12000),
        correctAnswer: 'CODING',
        isCorrect: isSolved,
        marksAwarded: evalRes.marksAwarded,
        maxMarks: evalRes.maxMarks,
        language: lang,
        evaluationJson: evalRes,
        source: allowedSource,
        practicedAt: new Date().toISOString(),
      });

      return NextResponse.json({
        questionId: question.id,
        questionType: 'CODING',
        isCorrect: isSolved,
        evaluation: evalRes,
        explanation: question.explanation,
        referenceCode: question.codingSpec?.referenceCode || {},
        streakAffected: false,
      });
    }

    // Objective 5-option MCQ: Phase I (+2.0 / −0.5) or Phase II (+1.0 / −0.25)
    const normalized = String(selectedAnswer || '').trim().toUpperCase().replace(/[^A-E]/g, '').slice(0, 1);
    if (!normalized) {
      return NextResponse.json({ error: 'Please select an option (A–E) first.' }, { status: 400 });
    }
    const correct = String(question.correctAnswer || '').trim().toUpperCase().slice(0, 1);
    const isCorrect = normalized === correct;
    const pos = paperCode === 'SEBI_P1_P2' ? 2 : 1;
    const neg = paperCode === 'SEBI_P1_P2' ? 0.5 : 0.25;
    const marksAwarded = isCorrect ? pos : -neg;

    await PracticeHistory.create({
      id: uuidv4(),
      userId: user.id,
      examCode: 'SEBI',
      paperCode,
      questionId: question.id,
      subjectCode: question.subjectCode,
      difficulty: question.difficulty,
      questionType: 'MCQ',
      selectedAnswer: normalized,
      correctAnswer: correct,
      isCorrect,
      marksAwarded,
      maxMarks: pos,
      source: allowedSource,
      practicedAt: new Date().toISOString(),
    });

    return NextResponse.json({
      questionId: question.id,
      questionType: 'MCQ',
      selectedAnswer: normalized,
      correctAnswer: correct,
      isCorrect,
      marksAwarded,
      maxMarks: pos,
      explanation: question.explanation,
      streakAffected: false,
    });
  } catch (err: any) {
    console.error('SEBI practice answer POST error:', err);
    return NextResponse.json({ error: err.message || 'Failed to record practice answer' }, { status: 500 });
  }
}
