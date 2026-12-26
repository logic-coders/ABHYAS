import { enforcePageExamAccess } from '@/lib/utils/exam-guard';
import Link from 'next/link';
import connectToDatabase from '@/lib/db/mongoose';
import { QuizAttempt } from '@/lib/models/QuizAttempt';
import { QuizAnswer } from '@/lib/models/QuizAnswer';
import { PracticeHistory } from '@/lib/models/PracticeHistory';
import { Question } from '@/lib/models/Question';
import { Bookmark } from '@/lib/models/Bookmark';
import { getTodayDateIST } from '@/lib/utils/date-utils';
import { getSebiRoadmapOverview } from '@/lib/services/sebi-curriculum';

export const dynamic = 'force-dynamic';

export default async function SebiDashboardPage() {
  const user = await enforcePageExamAccess('SEBI');
  await connectToDatabase();

  const today = getTodayDateIST();
  const roadmap = getSebiRoadmapOverview(today);

  const [
    p1Attempts,
    p2Attempts,
    p1QCount,
    p2QCount,
    p1Answers,
    p2Answers,
    p1Practice,
    p2Practice,
    bookmarksCount,
  ] = await Promise.all([
    QuizAttempt.countDocuments({ userId: user.id, examCode: 'SEBI', paperCode: 'SEBI_P1_P2', status: { $in: ['SUBMITTED', 'AUTO_SUBMITTED'] } }),
    QuizAttempt.countDocuments({ userId: user.id, examCode: 'SEBI', paperCode: 'SEBI_P2_P2', status: { $in: ['SUBMITTED', 'AUTO_SUBMITTED'] } }),
    Question.countDocuments({ examCode: 'SEBI', paperCode: 'SEBI_P1_P2', isPublished: true }),
    Question.countDocuments({ examCode: 'SEBI', paperCode: 'SEBI_P2_P2', isPublished: true }),
    QuizAnswer.find({ userId: user.id, examCode: 'SEBI', paperCode: 'SEBI_P1_P2', isAttempted: true }).select('isCorrect').lean() as any,
    QuizAnswer.find({ userId: user.id, examCode: 'SEBI', paperCode: 'SEBI_P2_P2', isAttempted: true }).select('isCorrect').lean() as any,
    PracticeHistory.find({ userId: user.id, examCode: 'SEBI', paperCode: 'SEBI_P1_P2' }).select('isCorrect').lean() as any,
    PracticeHistory.find({ userId: user.id, examCode: 'SEBI', paperCode: 'SEBI_P2_P2' }).select('isCorrect').lean() as any,
    Bookmark.countDocuments({ userId: user.id, examCode: 'SEBI' }),
  ]);

  const p1All = [...p1Answers, ...p1Practice];
  const p2All = [...p2Answers, ...p2Practice];
  const p1Acc = p1All.length > 0 ? Math.round((p1All.filter((r: any) => r.isCorrect).length / p1All.length) * 100) : 0;
  const p2Acc = p2All.length > 0 ? Math.round((p2All.filter((r: any) => r.isCorrect).length / p2All.length) * 100) : 0;
  const progressPct = Math.min(100, Math.round((roadmap.dayNumber / 84) * 100));

  return (
    <div className="container page-wrapper" style={{ maxWidth: '1080px', margin: '0 auto' }}>
      <div style={{ marginBottom: '1.5rem' }}>
        <div
          style={{
            display: 'inline-block',
            padding: '0.22rem 0.7rem',
            borderRadius: '999px',
            fontSize: '0.72rem',
            fontWeight: 800,
            color: '#10b981',
            background: 'rgba(16,185,129,0.14)',
            border: '1px solid rgba(16,185,129,0.35)',
            marginBottom: '0.55rem',
          }}
        >
          📈 SEBI GRADE A – IT • PAPER 2 ONLY
        </div>
        <h1 style={{ fontSize: 'clamp(1.5rem, 4vw, 2rem)', fontWeight: 800, letterSpacing: '-0.02em', marginBottom: '0.35rem' }}>
          Welcome back, {user.name}
        </h1>
        <p style={{ color: 'var(--text-secondary)', maxWidth: '720px', fontSize: '0.92rem' }}>
          Exclusive <strong>Information Technology (Paper 2)</strong> preparation engine for both <strong>Phase I (50 MCQs, A–E, 40m)</strong> and <strong>Phase II (100 Objective MCQs, A–E, 180m)</strong>. Zero non-IT papers (no GA, English, Quant, or Reasoning).
        </p>
      </div>

      {/* March 2027 Preparation Roadmap Card */}
      <div className="glass-card" style={{ padding: '1.35rem 1.5rem', marginBottom: '1.5rem', borderColor: 'rgba(16,185,129,0.3)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '0.65rem' }}>
          <div>
            <div style={{ fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.06em', color: '#10b981', textTransform: 'uppercase' }}>
              🎯 March 2027 Preparation Roadmap
            </div>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginTop: '0.15rem' }}>
              Week {roadmap.weekNumber} • Day {roadmap.dayNumber} — Stage {roadmap.currentStage.stage}: {roadmap.currentStage.name}
            </h2>
          </div>
          <span style={{ fontSize: '0.78rem', fontWeight: 800, padding: '0.25rem 0.7rem', borderRadius: '999px', background: 'rgba(245,158,11,0.15)', color: '#fbbf24' }}>
            {roadmap.daysRemaining} days to target
          </span>
        </div>
        <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: '0.8rem' }}>
          {roadmap.currentStage.goal}
        </p>
        <div style={{ height: '8px', background: 'var(--bg-glass-strong)', borderRadius: '999px', overflow: 'hidden', marginBottom: '0.75rem' }}>
          <div style={{ width: `${progressPct}%`, height: '100%', background: 'linear-gradient(90deg, #10b981, #3b82f6)', borderRadius: '999px' }} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.55rem', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
          <div style={{ padding: '0.55rem 0.75rem', borderRadius: '0.5rem', background: 'var(--bg-glass)', border: '1px solid var(--border-subtle)' }}>
            <strong style={{ color: '#60a5fa' }}>Phase I Today:</strong> {roadmap.todayFocus.phase1}
          </div>
          <div style={{ padding: '0.55rem 0.75rem', borderRadius: '0.5rem', background: 'var(--bg-glass)', border: '1px solid var(--border-subtle)' }}>
            <strong style={{ color: '#10b981' }}>Phase II Today:</strong> {roadmap.todayFocus.phase2}
          </div>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.85rem', marginBottom: '1.5rem' }}>
        <div className="glass-card" style={{ padding: '1.1rem' }}>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Phase I Attempts</div>
          <div style={{ fontSize: 'clamp(1.4rem, 4vw, 2rem)', fontWeight: 800, color: '#60a5fa', marginTop: '0.2rem' }}>{p1Attempts}</div>
        </div>
        <div className="glass-card" style={{ padding: '1.1rem' }}>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Phase I Accuracy</div>
          <div style={{ fontSize: 'clamp(1.4rem, 4vw, 2rem)', fontWeight: 800, color: '#22c55e', marginTop: '0.2rem' }}>{p1Acc}%</div>
        </div>
        <div className="glass-card" style={{ padding: '1.1rem' }}>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Phase II Attempts</div>
          <div style={{ fontSize: 'clamp(1.4rem, 4vw, 2rem)', fontWeight: 800, color: '#10b981', marginTop: '0.2rem' }}>{p2Attempts}</div>
        </div>
        <div className="glass-card" style={{ padding: '1.1rem' }}>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Phase II Accuracy</div>
          <div style={{ fontSize: 'clamp(1.4rem, 4vw, 2rem)', fontWeight: 800, color: '#f59e0b', marginTop: '0.2rem' }}>{p2Acc}%</div>
        </div>
      </div>

      {/* 4 Navigation Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.9rem' }}>
        <Link href="/sebi/quiz?paper=SEBI_P1_P2" className="glass-card" style={{ padding: '1.45rem', textDecoration: 'none', color: 'inherit' }}>
          <div style={{ fontSize: '1.75rem', marginBottom: '0.45rem' }}>🔥</div>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: '0.25rem' }}>Phase I – Paper 2 (IT)</h2>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>50 MCQs (A–E) • 40 mins • +2.0 / −0.5 • Official PYQ weightage.</p>
        </Link>
        <Link href="/sebi/quiz?paper=SEBI_P2_P2" className="glass-card" style={{ padding: '1.45rem', textDecoration: 'none', color: 'inherit' }}>
          <div style={{ fontSize: '1.75rem', marginBottom: '0.45rem' }}>🧠</div>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: '0.25rem' }}>Phase II – Paper 2 (IT MCQs)</h2>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>100 MCQs (A–E) • 180 mins • +1.0 / −0.25 • DSA, Java/C++ output, debugging &amp; OOP.</p>
        </Link>
        <Link href="/sebi/practice?paper=SEBI_P1_P2" className="glass-card" style={{ padding: '1.45rem', textDecoration: 'none', color: 'inherit' }}>
          <div style={{ fontSize: '1.75rem', marginBottom: '0.45rem' }}>📝</div>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: '0.25rem' }}>Practice &amp; Question Banks</h2>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>{p1QCount} Phase I MCQs • {p2QCount} Phase II MCQs (separate banks).</p>
        </Link>
        <Link href="/sebi/practice?mode=bookmarked" className="glass-card" style={{ padding: '1.45rem', textDecoration: 'none', color: 'inherit' }}>
          <div style={{ fontSize: '1.75rem', marginBottom: '0.45rem' }}>★</div>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: '0.25rem' }}>Bookmarked IT Questions</h2>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>{bookmarksCount} saved question{bookmarksCount === 1 ? '' : 's'} for rapid March revision.</p>
        </Link>
      </div>
    </div>
  );
}
