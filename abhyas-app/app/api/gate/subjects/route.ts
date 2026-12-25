import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import { ensureExamsAndGateSubjectsSeeded } from '@/lib/db/exam-seed';
import connectToDatabase from '@/lib/db/mongoose';
import { ExamSubject } from '@/lib/models/ExamSubject';
import { Question } from '@/lib/models/Question';
import { QuizAnswer } from '@/lib/models/QuizAnswer';
import { PracticeHistory } from '@/lib/models/PracticeHistory';

export const dynamic = 'force-dynamic';

/**
 * GET /api/gate/subjects
 * Returns all 11 official GATE CS/IT subjects with syllabus, study materials,
 * question bank counts, and candidate's per-subject accuracy.
 */
export async function GET(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'GATE');
    if (guard.response) return guard.response;
    const user = guard.user;

    await ensureExamsAndGateSubjectsSeeded();
    await connectToDatabase();

    const [subjects, bankCounts, quizAnswers, practiceAnswers] = await Promise.all([
      ExamSubject.find({ examCode: 'GATE' }).sort({ order: 1 }).lean(),
      Question.aggregate([
        { $match: { examCode: 'GATE', isPublished: true } },
        { $group: { _id: '$subjectCode', count: { $sum: 1 } } },
      ]),
      QuizAnswer.find({ userId: user.id, examCode: 'GATE', isAttempted: true })
        .select('subjectCode isCorrect')
        .lean(),
      PracticeHistory.find({ userId: user.id, examCode: 'GATE' })
        .select('subjectCode isCorrect')
        .lean(),
    ]);

    const countMap = new Map<string, number>(bankCounts.map((b: any) => [b._id, b.count]));
    const statsMap = new Map<string, { attempted: number; correct: number }>();

    for (const row of [...(quizAnswers as any[]), ...(practiceAnswers as any[])]) {
      const s = statsMap.get(row.subjectCode) || { attempted: 0, correct: 0 };
      s.attempted++;
      if (row.isCorrect) s.correct++;
      statsMap.set(row.subjectCode, s);
    }

    const enriched = (subjects as any[]).map((s) => {
      const st = statsMap.get(s.code) || { attempted: 0, correct: 0 };
      return {
        ...s,
        availableQuestions: countMap.get(s.code) || 0,
        attempted: st.attempted,
        correct: st.correct,
        accuracy: st.attempted > 0 ? Math.round((st.correct / st.attempted) * 100) : 0,
      };
    });

    return NextResponse.json({ subjects: enriched });
  } catch (err: any) {
    console.error('GATE subjects error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load subjects' }, { status: 500 });
  }
}
