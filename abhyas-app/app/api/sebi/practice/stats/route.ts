import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { PracticeHistory } from '@/lib/models/PracticeHistory';
import { QuizAnswer } from '@/lib/models/QuizAnswer';
import { Bookmark } from '@/lib/models/Bookmark';
import { Question } from '@/lib/models/Question';
import { isValidSebiPaperCode, SEBI_P1_SUBJECTS, SEBI_P2_SUBJECTS, SebiPaperCode } from '@/lib/types';

export const dynamic = 'force-dynamic';

/**
 * GET /api/sebi/practice/stats?paper=SEBI_P1_P2|SEBI_P2_P2
 * Separate performance analytics for Phase I Paper 2 and Phase II Paper 2!
 */
export async function GET(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'SEBI');
    if (guard.response) return guard.response;
    const user = guard.user;

    const { searchParams } = new URL(request.url);
    const rawPaper = (searchParams.get('paper') || 'SEBI_P1_P2').toUpperCase();
    const paperCode: SebiPaperCode = isValidSebiPaperCode(rawPaper) ? rawPaper : 'SEBI_P1_P2';
    const subjectsDef = paperCode === 'SEBI_P2_P2' ? SEBI_P2_SUBJECTS : SEBI_P1_SUBJECTS;

    await connectToDatabase();
    const [practiceRows, quizAnswers, bookmarksCount, totalHistoricalQuestions] = await Promise.all([
      PracticeHistory.find({ userId: user.id, examCode: 'SEBI', paperCode })
        .select('questionId subjectCode isCorrect')
        .lean() as any,
      QuizAnswer.find({ userId: user.id, examCode: 'SEBI', paperCode, isAttempted: true })
        .select('questionId subjectCode isCorrect')
        .lean() as any,
      Bookmark.countDocuments({ userId: user.id, examCode: 'SEBI', paperCode }),
      Question.countDocuments({ examCode: 'SEBI', paperCode, isPublished: true }),
    ]);

    const subjMap = new Map<string, { attempted: number; correct: number; incorrect: number; solvedIds: Set<string> }>();
    const solvedSet = new Set<string>();
    const wrongSet = new Set<string>();
    const uniqueSet = new Set<string>();

    for (const r of [...practiceRows, ...quizAnswers]) {
      const e = subjMap.get(r.subjectCode) || { attempted: 0, correct: 0, incorrect: 0, solvedIds: new Set<string>() };
      e.attempted++;
      if (r.isCorrect) {
        e.correct++;
        e.solvedIds.add(r.questionId);
        solvedSet.add(r.questionId);
      } else {
        e.incorrect++;
        wrongSet.add(r.questionId);
      }
      subjMap.set(r.subjectCode, e);
      uniqueSet.add(r.questionId);
    }

    const unresolvedIncorrect = Array.from(wrongSet).filter((id) => !solvedSet.has(id)).length;
    const totalCombined = practiceRows.length + quizAnswers.length;
    const correctCombined = [...practiceRows, ...quizAnswers].filter((r) => r.isCorrect).length;

    return NextResponse.json({
      paperCode,
      totalPractised: totalCombined,
      uniqueQuestionsPractised: uniqueSet.size,
      solvedCount: solvedSet.size,
      unsolvedCount: Math.max(0, totalHistoricalQuestions - solvedSet.size),
      correct: correctCombined,
      incorrect: totalCombined - correctCombined,
      accuracy: totalCombined > 0 ? Math.round((correctCombined / totalCombined) * 100) : 0,
      incorrectCount: unresolvedIncorrect,
      bookmarksCount,
      totalHistoricalQuestions,
      subjectPerformance: subjectsDef.map((s) => {
        const st = subjMap.get(s.code) || { attempted: 0, correct: 0, incorrect: 0, solvedIds: new Set<string>() };
        return {
          code: s.code,
          name: s.name,
          shortName: s.shortName,
          icon: s.icon,
          color: s.color,
          weightPercent: s.weightPercent,
          attempted: st.attempted,
          correct: st.correct,
          incorrect: st.incorrect,
          solvedCount: st.solvedIds.size,
          accuracy: st.attempted > 0 ? Math.round((st.correct / st.attempted) * 100) : 0,
        };
      }),
    });
  } catch (err: any) {
    console.error('SEBI practice stats GET error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load practice stats' }, { status: 500 });
  }
}
