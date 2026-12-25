import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { PracticeHistory } from '@/lib/models/PracticeHistory';
import { QuizAnswer } from '@/lib/models/QuizAnswer';
import { Bookmark } from '@/lib/models/Bookmark';
import { Question } from '@/lib/models/Question';
import { GATE_CS_SUBJECTS } from '@/lib/types';

export const dynamic = 'force-dynamic';

/**
 * GET /api/gate/practice/stats
 * Returns Practice performance tracking including Solved vs Unsolved counts.
 */
export async function GET(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'GATE');
    if (guard.response) return guard.response;
    const user = guard.user;

    await connectToDatabase();

    const [practiceRows, quizAnswers, bookmarksCount, totalHistoricalQuestions] = await Promise.all([
      PracticeHistory.find({ userId: user.id, examCode: 'GATE' })
        .select('questionId subjectCode isCorrect')
        .lean() as any,
      QuizAnswer.find({ userId: user.id, examCode: 'GATE', isAttempted: true })
        .select('questionId subjectCode isCorrect')
        .lean() as any,
      Bookmark.countDocuments({ userId: user.id, examCode: 'GATE' }),
      Question.countDocuments({ examCode: 'GATE', isPublished: true }),
    ]);

    const practiceTotal = practiceRows.length;
    const practiceCorrect = practiceRows.filter((p: any) => p.isCorrect).length;

    const subjMap = new Map<string, { attempted: number; correct: number; incorrect: number; solvedIds: Set<string> }>();
    const solvedSet = new Set<string>();
    const wrongEverSet = new Set<string>();
    const uniquePractised = new Set<string>();

    for (const row of [...practiceRows, ...quizAnswers]) {
      const entry = subjMap.get(row.subjectCode) || {
        attempted: 0,
        correct: 0,
        incorrect: 0,
        solvedIds: new Set<string>(),
      };
      entry.attempted++;
      if (row.isCorrect) {
        entry.correct++;
        entry.solvedIds.add(row.questionId);
        solvedSet.add(row.questionId);
      } else {
        entry.incorrect++;
        wrongEverSet.add(row.questionId);
      }
      subjMap.set(row.subjectCode, entry);
      uniquePractised.add(row.questionId);
    }

    const unresolvedIncorrectCount = Array.from(wrongEverSet).filter((id) => !solvedSet.has(id)).length;
    const solvedCount = solvedSet.size;
    const unsolvedCount = Math.max(0, totalHistoricalQuestions - solvedCount);

    const totalCombined = practiceRows.length + quizAnswers.length;
    const correctCombined = practiceCorrect + quizAnswers.filter((a: any) => a.isCorrect).length;
    const incorrectCombined = totalCombined - correctCombined;

    const subjectPerformance = GATE_CS_SUBJECTS.map((s) => {
      const st = subjMap.get(s.code) || { attempted: 0, correct: 0, incorrect: 0, solvedIds: new Set<string>() };
      return {
        code: s.code,
        name: s.name,
        shortName: s.shortName,
        icon: s.icon,
        color: s.color,
        attempted: st.attempted,
        correct: st.correct,
        incorrect: st.incorrect,
        solvedCount: st.solvedIds.size,
        accuracy: st.attempted > 0 ? Math.round((st.correct / st.attempted) * 100) : 0,
      };
    });

    return NextResponse.json({
      totalPractised: totalCombined,
      uniqueQuestionsPractised: uniquePractised.size,
      practiceModeAttempts: practiceTotal,
      solvedCount,
      unsolvedCount,
      correct: correctCombined,
      incorrect: incorrectCombined,
      accuracy: totalCombined > 0 ? Math.round((correctCombined / totalCombined) * 100) : 0,
      incorrectCount: unresolvedIncorrectCount,
      bookmarksCount,
      totalHistoricalQuestions,
      subjectPerformance,
    });
  } catch (err: any) {
    console.error('GATE practice stats GET error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load practice stats' }, { status: 500 });
  }
}
