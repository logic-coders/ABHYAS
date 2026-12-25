import { enforcePageExamAccess } from '@/lib/utils/exam-guard';
import Link from 'next/link';
import { getExamStreak } from '@/lib/db/streak-store';

export const dynamic = 'force-dynamic';

export default async function SebiDashboardPage() {
  const user = await enforcePageExamAccess('SEBI');
  const streak = await getExamStreak(user.id, 'SEBI');

  return (
    <div className="container page-wrapper" style={{ maxWidth: '960px', margin: '0 auto' }}>
      <div className="glass-card" style={{ padding: '2.5rem', textAlign: 'center' }}>
        <div style={{ display: 'inline-block', padding: '0.25rem 0.75rem', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 800, color: '#10b981', background: 'rgba(16,185,129,0.14)', border: '1px solid rgba(16,185,129,0.3)', marginBottom: '0.85rem' }}>
          📈 SEBI GRADE A WORKSPACE
        </div>
        <h1 style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '0.6rem' }}>Welcome, {user.name}</h1>
        <p style={{ color: 'var(--text-secondary)', maxWidth: '580px', margin: '0 auto 2rem auto', lineHeight: 1.6 }}>
          Your SEBI Grade A workspace is completely isolated from TRE, GATE, and RBI. Dedicated SEBI syllabus modules, daily quizzes, study materials, and practice banks will appear here once published.
        </p>

        <div style={{ display: 'flex', justifyContent: 'center', gap: '1.25rem', flexWrap: 'wrap', marginBottom: '2rem' }}>
          <div style={{ padding: '1rem 1.5rem', borderRadius: '0.75rem', background: 'var(--bg-glass)', border: '1px solid var(--border-subtle)', minWidth: '140px' }}>
            <div style={{ fontSize: '1.6rem', fontWeight: 800 }}>{streak.currentStreak}</div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>SEBI Streak</div>
          </div>
          <div style={{ padding: '1rem 1.5rem', borderRadius: '0.75rem', background: 'var(--bg-glass)', border: '1px solid var(--border-subtle)', minWidth: '140px' }}>
            <div style={{ fontSize: '1.6rem', fontWeight: 800 }}>{streak.longestStreak}</div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Longest Streak</div>
          </div>
          <div style={{ padding: '1rem 1.5rem', borderRadius: '0.75rem', background: 'var(--bg-glass)', border: '1px solid var(--border-subtle)', minWidth: '140px' }}>
            <div style={{ fontSize: '1.6rem', fontWeight: 800 }}>{streak.totalCompletedDays}</div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Completed Days</div>
          </div>
        </div>

        <div style={{ display: 'inline-flex', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          <span className="btn btn-secondary" style={{ cursor: 'default', opacity: 0.75 }}>🚧 Modules Rolling Out Soon</span>
          <Link href="/profile#exam-switch" className="btn btn-primary">
            Switch Examination in Profile →
          </Link>
        </div>
      </div>
    </div>
  );
}
