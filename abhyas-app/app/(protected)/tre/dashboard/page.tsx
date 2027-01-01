import { enforcePageExamAccess } from '@/lib/utils/exam-guard';
import Link from 'next/link';
import { getExamStreak } from '@/lib/db/streak-store';
import connectToDatabase from '@/lib/db/mongoose';
import { QuizAttempt } from '@/lib/models/QuizAttempt';
import { QuizAnswer } from '@/lib/models/QuizAnswer';
import { PracticeHistory } from '@/lib/models/PracticeHistory';
import { Question } from '@/lib/models/Question';
import { Bookmark } from '@/lib/models/Bookmark';
import { getTreDayMode } from '@/lib/types';
import { getTreMusicCurriculumDay } from '@/lib/services/tre-curriculum';
import { getTodayDateIST } from '@/lib/utils/date-utils';

export const dynamic = 'force-dynamic';

export default async function TreDashboardPage() {
  const user = await enforcePageExamAccess('TRE');
  await connectToDatabase();

  const today = getTodayDateIST();
  const todayMode = getTreDayMode(today);
  const musicPlan =
    todayMode === 'FULL_MERIT' || todayMode === 'MUSIC' ? getTreMusicCurriculumDay(today) : null;

  const [
    streak,
    attemptsCount,
    quizAnswers,
    practiceAnswers,
    publishedQuestionsCount,
    bookmarksCount,
  ] = await Promise.all([
    getExamStreak(user.id, 'TRE'),
    QuizAttempt.countDocuments({
      userId: user.id,
      examCode: 'TRE',
      status: { $in: ['SUBMITTED', 'AUTO_SUBMITTED'] },
    }),
    QuizAnswer.find({ userId: user.id, examCode: 'TRE', isAttempted: true })
      .select('isCorrect questionId')
      .lean() as any,
    PracticeHistory.find({ userId: user.id, examCode: 'TRE' })
      .select('isCorrect questionId')
      .lean() as any,
    Question.countDocuments({ examCode: 'TRE', isPublished: true }),
    Bookmark.countDocuments({ userId: user.id, examCode: 'TRE' }),
  ]);

  const allResponses = [...quizAnswers, ...practiceAnswers];
  const correctCount = allResponses.filter((r: any) => r.isCorrect).length;
  const solvedIds = new Set<string>(allResponses.filter((r: any) => r.isCorrect).map((r: any) => r.questionId));
  const wrongIds = new Set<string>(allResponses.filter((r: any) => !r.isCorrect).map((r: any) => r.questionId));
  const incorrectCount = Array.from(wrongIds).filter((id) => !solvedIds.has(id)).length;
  const avgAccuracy =
    allResponses.length > 0 ? Math.round((correctCount / allResponses.length) * 100) : 0;

  return (
    <div className="container page-wrapper tre-dash-wrap" style={{ maxWidth: '1080px', margin: '0 auto' }}>
      <div style={{ marginBottom: '1.75rem' }}>
        <div
          style={{
            display: 'inline-block',
            padding: '0.22rem 0.7rem',
            borderRadius: '999px',
            fontSize: '0.72rem',
            fontWeight: 800,
            color: '#a78bfa',
            background: 'rgba(139,92,246,0.14)',
            border: '1px solid rgba(139,92,246,0.35)',
            marginBottom: '0.6rem',
          }}
        >
          🏫 BPSC TRE &amp; STET DASHBOARD
        </div>
        <h1 style={{ fontSize: 'clamp(1.5rem, 4vw, 2rem)', fontWeight: 800, letterSpacing: '-0.02em', marginBottom: '0.35rem' }}>
          Welcome back, {user.name}
        </h1>
        <p style={{ color: 'var(--text-secondary)', maxWidth: '640px', fontSize: '0.92rem' }}>
          Dedicated bilingual (Hindi + English) TRE workspace — strictly separated from GATE, SEBI, and RBI.
        </p>
      </div>

      {/* 4 KPI Cards — 2x2 on phones, 4-col on desktop */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '0.85rem',
          marginBottom: '1.75rem',
        }}
      >
        <div className="glass-card" style={{ padding: '1.1rem' }}>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
            Current Streak
          </div>
          <div style={{ fontSize: 'clamp(1.4rem, 4vw, 2rem)', fontWeight: 800, color: '#f59e0b', marginTop: '0.2rem' }}>
            {streak.currentStreak} days
          </div>
        </div>
        <div className="glass-card" style={{ padding: '1.1rem' }}>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
            Longest Streak
          </div>
          <div style={{ fontSize: 'clamp(1.4rem, 4vw, 2rem)', fontWeight: 800, marginTop: '0.2rem' }}>
            {streak.longestStreak} days
          </div>
        </div>
        <div className="glass-card" style={{ padding: '1.1rem' }}>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
            TRE Attempts
          </div>
          <div style={{ fontSize: 'clamp(1.4rem, 4vw, 2rem)', fontWeight: 800, marginTop: '0.2rem' }}>
            {attemptsCount}
          </div>
        </div>
        <div className="glass-card" style={{ padding: '1.1rem' }}>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
            Avg Accuracy
          </div>
          <div style={{ fontSize: 'clamp(1.4rem, 4vw, 2rem)', fontWeight: 800, color: '#22c55e', marginTop: '0.2rem' }}>
            {avgAccuracy}%
          </div>
        </div>
      </div>

      {/* 4 Navigation Cards — identical layout to GATE Dashboard (Prev Year removed!) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '0.9rem',
        }}
      >
        <Link href="/tre/practice" className="glass-card" style={{ padding: '1.5rem', textDecoration: 'none', color: 'inherit' }}>
          <div style={{ fontSize: '1.8rem', marginBottom: '0.5rem' }}>📝</div>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '0.25rem' }}>Practice &amp; History</h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            {publishedQuestionsCount} bilingual historical questions with date, subject &amp; difficulty filters.
          </p>
        </Link>
        <Link href="/tre/practice?mode=incorrect" className="glass-card" style={{ padding: '1.5rem', textDecoration: 'none', color: 'inherit' }}>
          <div style={{ fontSize: '1.8rem', marginBottom: '0.5rem' }}>❌</div>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '0.25rem' }}>Incorrect Questions</h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            {incorrectCount} unresolved wrong question{incorrectCount === 1 ? '' : 's'} ready for revision.
          </p>
        </Link>
        <Link href="/tre/quiz" className="glass-card" style={{ padding: '1.5rem', textDecoration: 'none', color: 'inherit' }}>
          <div style={{ fontSize: '1.8rem', marginBottom: '0.5rem' }}>🔥</div>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '0.25rem' }}>Daily Streak Quiz</h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            {streak.isTodayCompleted
              ? 'Completed today — retake anytime.'
              : todayMode === 'FULL_MERIT'
              ? 'Part A (40: Math, Hist, Geo, Sci, CA) + Part B (80: Music) • 120 mins.'
              : todayMode === 'MUSIC'
              ? 'Today: 80 Music Qs (Hindi + English) • 80 mins.'
              : 'Today: 80 General Qs (Hindi + English) • 80 mins.'}
          </p>
        </Link>
        <Link href="/tre/practice?mode=bookmarked" className="glass-card" style={{ padding: '1.5rem', textDecoration: 'none', color: 'inherit' }}>
          <div style={{ fontSize: '1.8rem', marginBottom: '0.5rem' }}>★</div>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '0.25rem' }}>Bookmarked Questions</h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            {bookmarksCount} saved question{bookmarksCount === 1 ? '' : 's'} for quick revision.
          </p>
        </Link>
        <Link href="/tre/music-hub" className="glass-card" style={{ padding: '1.5rem', textDecoration: 'none', color: 'inherit' }}>
          <div style={{ fontSize: '1.8rem', marginBottom: '0.5rem' }}>🎵</div>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '0.25rem' }}>Merit Syllabus &amp; Roadmap</h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            {musicPlan
              ? `Stage ${musicPlan.stage} (${musicPlan.stageName}) • Week ${musicPlan.weekNumber} • 40 GS + 80 Music matrix & TRE 1–4 report.`
              : 'TRE 1–4 historical weightage, 40-Q GS + 80-Q Music matrix, 4-stage roadmap & analytics.'}
          </p>
        </Link>
      </div>
    </div>
  );
}
