import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { PracticeHistory } from '@/lib/models/PracticeHistory';
import { QuizAnswer } from '@/lib/models/QuizAnswer';
import { Bookmark } from '@/lib/models/Bookmark';
import { Question } from '@/lib/models/Question';
import { RBI_SUBJECTS } from '@/lib/types/rbi';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'RBI');
    if (guard.response) return guard.response;
    const user = guard.user;

    await connectToDatabase();
    const [practiceRows, quizAnswers, bookmarksCount, totalHistoricalQuestions] = await Promise.all([
      PracticeHistory.find({ userId: user.id, examCode: 'RBI' }).select('questionId subjectCode isCorrect').lean() as any,
      QuizAnswer.find({ userId: user.id, examCode: 'RBI', isAttempted: true }).select('questionId subjectCode isCorrect').lean() as any,
      Bookmark.countDocuments({ userId: user.id, examCode: 'RBI' }),
      Question.countDocuments({ examCode: 'RBI', isPublished: true }),
    ]);

    const solvedSet = new Set<string>();
    const wrongSet = new Set<string>();
    const combined = [...practiceRows, ...quizAnswers];
    const subjMap = new Map<string, { attempted: number; correct: number }>();

    for (const r of combined) {
      const e = subjMap.get(r.subjectCode) || { attempted: 0, correct: 0 };
      e.attempted++;
      if (r.isCorrect) { e.correct++; solvedSet.add(r.questionId); }
      else wrongSet.add(r.questionId);
      subjMap.set(r.subjectCode, e);
    }

    const correctCount = combined.filter((r) => r.isCorrect).length;
    return NextResponse.json({
      totalHistoricalQuestions,
      solvedCount: solvedSet.size,
      unsolvedCount: Math.max(0, totalHistoricalQuestions - solvedSet.size),
      incorrectCount: Array.from(wrongSet).filter((id) => !solvedSet.has(id)).length,
      bookmarksCount,
      accuracy: combined.length > 0 ? Math.round((correctCount / combined.length) * 100) : 0,
      subjectPerformance: RBI_SUBJECTS.map((s) => {
        const st = subjMap.get(s.code) || { attempted: 0, correct: 0 };
        return {
          code: s.code,
          name: s.name,
          attempted: st.attempted,
          correct: st.correct,
          accuracy: st.attempted > 0 ? Math.round((st.correct / st.attempted) * 100) : 0,
        };
      }),
    });
  } catch (err: any) {
    console.error('RBI practice stats error:', err);
    return NextResponse.json({ error: err.message || 'Stats error' }, { status: 500 });
  }
}
