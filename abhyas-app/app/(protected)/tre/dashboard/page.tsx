import { enforcePageExamAccess } from '@/lib/utils/exam-guard';
import Link from 'next/link';
import { getExamStreak } from '@/lib/db/streak-store';
import { getResultsByUserId } from '@/lib/db/result-store';
import { getTestSeriesMetadata } from '@/lib/db/metadata-store';

export const dynamic = 'force-dynamic';

export default async function TreDashboardPage() {
  const user = await enforcePageExamAccess('TRE');
  const [streak, results, series] = await Promise.all([
    getExamStreak(user.id, 'TRE'),
    getResultsByUserId(user.id, 'TRE'),
    getTestSeriesMetadata('TRE'),
  ]);

  const practiceCount = series.filter((s) => !s.isQuiz && s.format !== 'quiz' && s.isRandom).length;
  const prevYearCount = series.filter((s) => !s.isQuiz && s.format !== 'quiz' && !s.isRandom).length;
  const avgScore =
    results.length > 0
      ? Math.round(results.reduce((acc, r) => acc + (r.percentage || 0), 0) / results.length)
      : 0;

  return (
    <div className="container page-wrapper" style={{ maxWidth: '1080px', margin: '0 auto' }}>
      <div style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'inline-block', padding: '0.22rem 0.7rem', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 800, color: '#a78bfa', background: 'rgba(139,92,246,0.14)', border: '1px solid rgba(139,92,246,0.35)', marginBottom: '0.6rem' }}>
          🏫 BPSC TRE &amp; STET DASHBOARD
        </div>
        <h1 style={{ fontSize: '2rem', fontWeight: 800, letterSpacing: '-0.02em', marginBottom: '0.35rem' }}>
          Welcome back, {user.name}
        </h1>
        <p style={{ color: 'var(--text-secondary)', maxWidth: '640px' }}>
          Dedicated TRE workspace — strictly separated from GATE, SEBI, and RBI.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
        <div className="glass-card" style={{ padding: '1.25rem' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Current TRE Streak</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#f59e0b' }}>{streak.currentStreak} days</div>
        </div>
        <div className="glass-card" style={{ padding: '1.25rem' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Longest Streak</div>
          <div style={{ fontSize: '2rem', fontWeight: 800 }}>{streak.longestStreak} days</div>
        </div>
        <div className="glass-card" style={{ padding: '1.25rem' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>TRE Attempts</div>
          <div style={{ fontSize: '2rem', fontWeight: 800 }}>{results.length}</div>
        </div>
        <div className="glass-card" style={{ padding: '1.25rem' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Average Score</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#22c55e' }}>{avgScore}%</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
        <Link href="/tests" className="glass-card" style={{ padding: '1.5rem', textDecoration: 'none', color: 'inherit' }}>
          <div style={{ fontSize: '1.8rem', marginBottom: '0.5rem' }}>📝</div>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '0.25rem' }}>Practice Tests</h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>{practiceCount} bilingual TRE practice series available.</p>
        </Link>
        <Link href="/prev-year" className="glass-card" style={{ padding: '1.5rem', textDecoration: 'none', color: 'inherit' }}>
          <div style={{ fontSize: '1.8rem', marginBottom: '0.5rem' }}>📜</div>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '0.25rem' }}>Previous Year Papers</h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>{prevYearCount} authentic full-length TRE papers.</p>
        </Link>
        <Link href="/quiz" className="glass-card" style={{ padding: '1.5rem', textDecoration: 'none', color: 'inherit' }}>
          <div style={{ fontSize: '1.8rem', marginBottom: '0.5rem' }}>🔥</div>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '0.25rem' }}>Daily Streak Quiz</h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            {streak.isTodayCompleted ? 'Completed today — retake anytime.' : '20-question TRE daily challenge.'}
          </p>
        </Link>
        <Link href="/test-history" className="glass-card" style={{ padding: '1.5rem', textDecoration: 'none', color: 'inherit' }}>
          <div style={{ fontSize: '1.8rem', marginBottom: '0.5rem' }}>📊</div>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '0.25rem' }}>Test History</h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>Review all past TRE scores and detailed solutions.</p>
        </Link>
      </div>
    </div>
  );
}
