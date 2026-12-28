'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

export default function SebiDashboardPage() {
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/sebi/dashboard', { cache: 'no-store' });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to load SEBI dashboard');
        setData(json);
      } catch (e: any) {
        setError(e.message);
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  if (isLoading) {
    return (
      <div className="container page-wrapper" style={{ maxWidth: '980px' }}>
        <div className="skeleton" style={{ height: '120px', marginBottom: '1rem', borderRadius: '14px' }} />
        <div className="skeleton" style={{ height: '210px', borderRadius: '14px' }} />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="container page-wrapper" style={{ textAlign: 'center' }}>
        <p style={{ color: 'var(--color-incorrect)' }}>⚠️ {error || 'Could not load SEBI dashboard'}</p>
      </div>
    );
  }

  const { streak, overallProgressPct, phase1IT: p1, phase2IT: p2, phase2English: eng } = data;

  return (
    <div className="container page-wrapper dash">
      {/* Simple Header */}
      <div className="dash-top">
        <div>
          <span className="badge">SEBI GRADE A – IT</span>
          <h1>Dashboard</h1>
        </div>
        <div className="pill-row">
          <span className="stat-pill">🔥 <strong>{streak?.currentStreak || 0}</strong> day streak</span>
          <span className="stat-pill">📊 <strong>{overallProgressPct}%</strong> progress</span>
        </div>
      </div>

      {/* Primary Practice Strip */}
      <section className="glass-card hero-bar">
        <div className="hero-text">
          <h2>Question Practice</h2>
          <p>Jump straight into unsolved, solved, or wrong questions from Phase I &amp; Phase II banks.</p>
        </div>
        <div className="hero-btns">
          <Link href="/sebi/practice?paper=SEBI_P1_P2&mode=history" className="btn-pri">
            Unsolved Questions →
          </Link>
          <Link href="/sebi/practice?paper=SEBI_P1_P2&mode=solved" className="btn-sec">
            Solved Questions
          </Link>
          <Link href="/sebi/quiz" className="btn-sec">
            Daily Quiz
          </Link>
        </div>
      </section>

      {/* 3 Clean Module Cards */}
      <div className="mod-grid">
        <section className="glass-card card c1">
          <div className="card-head">
            <h3>Phase I – IT</h3>
            <span className="meta">50 MCQs · 40m</span>
          </div>
          <div className="kpis">
            <div><strong>{p1.bankCount}</strong><span>Bank</span></div>
            <div><strong>{p1.accuracy}%</strong><span>Accuracy</span></div>
            <div><strong>{p1.completedTopics}/{p1.totalTopics}</strong><span>Guides</span></div>
          </div>
          <div className="card-btns">
            <Link href="/sebi/practice?paper=SEBI_P1_P2" className="btn-pri">Practice</Link>
            <Link href="/sebi/phase1-learn" className="btn-sec">Learn P1</Link>
          </div>
        </section>

        <section className="glass-card card c2">
          <div className="card-head">
            <h3>Phase II – IT</h3>
            <span className="meta">100 MCQs · 180m</span>
          </div>
          <div className="kpis">
            <div><strong>{p2.bankCount}</strong><span>Bank</span></div>
            <div><strong>{p2.accuracy}%</strong><span>Accuracy</span></div>
            <div><strong>{p2.completedTopics}/{p2.totalTopics}</strong><span>Guides</span></div>
          </div>
          <div className="card-btns">
            <Link href="/sebi/practice?paper=SEBI_P2_P2" className="btn-pri">Practice</Link>
            <Link href="/sebi/phase2-learn" className="btn-sec">Learn P2</Link>
          </div>
        </section>

        <section className="glass-card card c3">
          <div className="card-head">
            <h3>Phase II – English</h3>
            <span className="meta">100M · 60m</span>
          </div>
          <div className="kpis">
            <div><strong>{eng.submissionsEvaluated}</strong><span>Done</span></div>
            <div><strong>{eng.avgEssayScore ?? '—'}</strong><span>Essay</span></div>
            <div><strong>{eng.avgGrammarOutOf10 ?? '—'}</strong><span>Grammar</span></div>
          </div>
          <div className="card-btns">
            <Link href="/sebi/english" className="btn-pri">Open English →</Link>
          </div>
        </section>
      </div>

      <p className="foot-note">
        Official pattern: P1 IT 50 MCQs (+2/−0.5, 40m) · P2 IT 100 MCQs (+1/−0.25, 180m) · P2 English 100M typed (60m).
      </p>

      <style jsx>{`
        .dash { max-width: 980px; display: flex; flex-direction: column; gap: 1.15rem; }
        .dash-top { display: flex; justify-content: space-between; align-items: flex-end; gap: 0.75rem; flex-wrap: wrap; }
        .badge { display: inline-block; font-size: 0.68rem; font-weight: 800; letter-spacing: 0.08em; color: #10b981; background: rgba(16,185,129,0.14); padding: 0.2rem 0.55rem; border-radius: 999px; margin-bottom: 0.35rem; }
        h1 { margin: 0; font-size: clamp(1.5rem, 4vw, 1.9rem); }
        .pill-row { display: flex; gap: 0.5rem; flex-wrap: wrap; }
        .stat-pill { font-size: 0.82rem; color: var(--text-secondary); background: var(--bg-card); border: 1px solid var(--border-subtle); padding: 0.42rem 0.75rem; border-radius: 999px; }
        .stat-pill strong { color: var(--text-primary); }

        .hero-bar { padding: 1.2rem 1.3rem; display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; border-left: 3px solid #6366f1; }
        .hero-text { min-width: 0; flex: 1 1 260px; }
        .hero-text h2 { margin: 0 0 0.2rem 0; font-size: 1.15rem; }
        .hero-text p { margin: 0; font-size: 0.86rem; color: var(--text-secondary); }
        .hero-btns { display: flex; gap: 0.55rem; flex-wrap: wrap; }

        .mod-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1rem; }
        .card { padding: 1.15rem; display: flex; flex-direction: column; gap: 0.9rem; border-top: 3px solid transparent; min-width: 0; }
        .card.c1 { border-top-color: #3b82f6; }
        .card.c2 { border-top-color: #8b5cf6; }
        .card.c3 { border-top-color: #10b981; }
        .card-head { display: flex; justify-content: space-between; align-items: baseline; gap: 0.4rem; flex-wrap: wrap; }
        .card-head h3 { margin: 0; font-size: 1.08rem; }
        .meta { font-size: 0.75rem; color: var(--text-muted); font-weight: 600; }

        .kpis { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.45rem; text-align: center; }
        .kpis > div { background: var(--bg-secondary); border-radius: 8px; padding: 0.55rem 0.25rem; min-width: 0; }
        .kpis strong { display: block; font-size: 1rem; color: var(--text-primary); }
        .kpis span { font-size: 0.68rem; color: var(--text-muted); }

        .card-btns { display: flex; gap: 0.5rem; margin-top: auto; }
        .btn-pri, .btn-sec {
          min-height: 42px; padding: 0.55rem 0.9rem; border-radius: 8px;
          font-size: 0.84rem; font-weight: 700; text-decoration: none;
          display: inline-flex; align-items: center; justify-content: center; text-align: center; white-space: nowrap;
        }
        .card-btns .btn-pri, .card-btns .btn-sec { flex: 1; }
        .btn-pri { background: linear-gradient(135deg, #6366f1, #4f46e5); color: #fff; }
        .btn-sec { background: var(--bg-secondary); color: var(--text-primary); border: 1px solid var(--border-subtle); }

        .foot-note { margin: 0.25rem 0 0 0; font-size: 0.76rem; color: var(--text-muted); text-align: center; }

        @media (max-width: 820px) {
          .mod-grid { grid-template-columns: minmax(0, 1fr); }
          .hero-bar { padding: 1rem; }
          .hero-btns { width: 100%; display: grid; grid-template-columns: 1fr 1fr; }
          .hero-btns :global(.btn-pri) { grid-column: span 2; }
        }
      `}</style>
    </div>
  );
}
