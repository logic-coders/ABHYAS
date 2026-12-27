'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

function SparkBars({ items, color }: { items: { date: string; percentage: number; score: number; maxScore: number }[]; color: string }) {
  if (!items || items.length === 0) {
    return <p className="empty-mini">No evaluated history yet — take a test to track trends.</p>;
  }
  return (
    <div className="spark-row">
      {items.map((it, idx) => (
        <div key={idx} className="spark-col" title={`${it.date}: ${it.score}/${it.maxScore} (${it.percentage}%)`}>
          <div className="spark-track">
            <div className="spark-fill" style={{ height: `${Math.max(8, it.percentage)}%`, background: color }} />
          </div>
          <span className="spark-lbl">{it.percentage}%</span>
        </div>
      ))}
    </div>
  );
}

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
      <div className="container page-wrapper" style={{ maxWidth: '1160px' }}>
        <div className="skeleton" style={{ height: '150px', marginBottom: '1rem', borderRadius: '14px' }} />
        <div className="skeleton" style={{ height: '280px', borderRadius: '14px' }} />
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

  const { officialSpecs, streak, overallProgressPct, phase1IT: p1, phase2IT: p2, phase2English: eng, recommendations } = data;

  return (
    <div className="container page-wrapper sebi-dash">
      <div className="dash-head">
        <div>
          <span className="sebi-badge">📈 SEBI GRADE A – IT OFFICER</span>
          <h1>3-Module Unified Preparation Dashboard</h1>
          <p className="sub">
            Exclusively covers <strong>Phase I IT</strong>, <strong>Phase II IT</strong>, and <strong>Phase II English Descriptive</strong> — completely independent tracking, zero GA/Quant/Reasoning clutter.
          </p>
        </div>
        <div className="head-kpi glass-card">
          <div>
            <strong>{overallProgressPct}%</strong>
            <span>Overall Progress</span>
          </div>
          <div>
            <strong>{streak?.currentStreak || 0}d</strong>
            <span>Daily Streak</span>
          </div>
        </div>
      </div>

      {/* Official Specs vs Practice Config Banner */}
      <div className="glass-card notice-grid">
        <div>
          <strong>📜 Official Pattern ({officialSpecs.sourceLabel})</strong>
          <p>
            Phase I IT: <strong>50 MCQs (A–E) / 100M / 40m</strong> (+2/−0.5, 40% cutoff) • Phase II IT (2025): <strong>100 MCQs (A–E) / 100M / 180m</strong> (+1/−0.25, 2/3rd wt) • Phase II English: <strong>100M / 60m typed</strong> (30% cutoff, 1/3rd wt).
          </p>
        </div>
        <div className="prac-note">
          <strong>⚙️ Practice Configuration</strong>
          <p>
            Modelled questions are labelled as <em>practice</em> (not claimed PYQs). Custom drills allow topic, difficulty, timed/untimed, and negative-marking controls. Descriptive 7-criterion rubrics are practice frameworks, not official SEBI marking schemes.
          </p>
        </div>
      </div>

      {/* 3 STRICTLY INDEPENDENT MODULE CARDS */}
      <div className="mod-grid">
        {/* Module 1: Phase I IT */}
        <section className="glass-card mod-card m1">
          <div className="mod-head">
            <span className="m-tag">MODULE 1</span>
            <span className="m-pct">{p1.progressPct}%</span>
          </div>
          <h2>Phase I – IT Paper</h2>
          <p className="m-meta">9 Official Subjects • 50 MCQs (A–E) • 40m • {p1.bankCount} Qs in bank</p>
          <div className="m-bar"><div style={{ width: `${p1.progressPct}%` }} /></div>
          <div className="kpi-mini">
            <div><strong>{p1.completedTopics}/{p1.totalTopics}</strong><span>Topics</span></div>
            <div><strong>{p1.accuracy}%</strong><span>Accuracy</span></div>
            <div><strong>{p1.avgMockScore ?? '—'}</strong><span>Avg Mock</span></div>
            <div><strong>{p1.revisionQueueCount}</strong><span>Rev Queue</span></div>
          </div>
          <div className="area-row">
            {p1.strongAreas.length > 0 && <span className="pill ok">Strong: {p1.strongAreas.join(', ')}</span>}
            {p1.weakAreas.length > 0 && <span className="pill bad">Weak: {p1.weakAreas.join(', ')}</span>}
          </div>
          <SparkBars items={p1.scoreTrend} color="#3b82f6" />
          <div className="mod-actions">
            <Link href="/sebi/phase1-learn" className="btn-pri">📚 Learn P1 IT</Link>
            <Link href="/sebi/quiz?paper=SEBI_P1_P2" className="btn-sec">🎯 Mock / Quiz</Link>
            <Link href="/sebi/practice?paper=SEBI_P1_P2" className="btn-sec">🔁 Practice</Link>
          </div>
        </section>

        {/* Module 2: Phase II IT */}
        <section className="glass-card mod-card m2">
          <div className="mod-head">
            <span className="m-tag">MODULE 2</span>
            <span className="m-pct">{p2.progressPct}%</span>
          </div>
          <h2>Phase II – IT Paper</h2>
          <p className="m-meta">DS • Algo • OOP • Strings • 100 MCQs (A–E) • 180m • {p2.bankCount} Qs</p>
          <div className="m-bar"><div style={{ width: `${p2.progressPct}%` }} /></div>
          <div className="kpi-mini">
            <div><strong>{p2.completedTopics}/{p2.totalTopics}</strong><span>Topics</span></div>
            <div><strong>{p2.accuracy}%</strong><span>Accuracy</span></div>
            <div><strong>{p2.avgMockScore ?? '—'}</strong><span>Avg Mock</span></div>
            <div><strong>{p2.revisionQueueCount}</strong><span>Rev Queue</span></div>
          </div>
          <div className="area-row">
            {p2.strongAreas.length > 0 && <span className="pill ok">Strong: {p2.strongAreas.join(', ')}</span>}
            {p2.weakAreas.length > 0 && <span className="pill bad">Weak: {p2.weakAreas.join(', ')}</span>}
          </div>
          <SparkBars items={p2.scoreTrend} color="#8b5cf6" />
          <div className="mod-actions">
            <Link href="/sebi/phase2-learn" className="btn-pri">💻 Learn P2 IT</Link>
            <Link href="/sebi/quiz?paper=SEBI_P2_P2" className="btn-sec">🎯 Mock / Quiz</Link>
            <Link href="/sebi/practice?paper=SEBI_P2_P2" className="btn-sec">🔁 Practice</Link>
          </div>
        </section>

        {/* Module 3: Phase II English Descriptive */}
        <section className="glass-card mod-card m3">
          <div className="mod-head">
            <span className="m-tag">MODULE 3</span>
            <span className="m-pct">{eng.progressPct}%</span>
          </div>
          <h2>Phase II – English Descriptive</h2>
          <p className="m-meta">Essay • Précis • Comprehension • 100M / 60m Typed Online</p>
          <div className="m-bar"><div style={{ width: `${eng.progressPct}%` }} /></div>
          <div className="kpi-mini">
            <div><strong>{eng.avgEssayScore ?? '—'}</strong><span>Essay Avg</span></div>
            <div><strong>{eng.avgPrecisScore ?? '—'}</strong><span>Précis Avg</span></div>
            <div><strong>{eng.avgCompScore ?? '—'}</strong><span>Comp Avg</span></div>
            <div><strong>{eng.avgGrammarOutOf10 ?? '—'}</strong><span>Grammar/10</span></div>
          </div>
          <div className="area-row">
            {eng.recurringWeaknesses.slice(0, 3).map((w: any) => (
              <span key={w.tag} className="pill warn">{w.tag} ({w.count})</span>
            ))}
          </div>
          <SparkBars items={eng.scoreTrend} color="#10b981" />
          <div className="mod-actions">
            <Link href="/sebi/english" className="btn-pri">✍️ English Hub</Link>
            <Link href="/sebi/english?tab=mock" className="btn-sec">🕒 Full 100M Mock</Link>
          </div>
        </section>
      </div>

      {/* Adaptive Revision Recommendations */}
      <section className="glass-card rec-card">
        <h3>Adaptive Next-Step Recommendations</h3>
        <div className="rec-grid">
          {recommendations.map((r: any, idx: number) => (
            <Link key={idx} href={r.href} className="rec-item">
              <div className="rec-top">
                <span className="rec-mod">{r.module}</span>
                <span className={`rec-pri ${r.priority.toLowerCase()}`}>{r.priority}</span>
              </div>
              <strong>{r.title}</strong>
              <p>{r.reason}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Independent Subject Accuracy Breakdown */}
      <div className="split-grid">
        <section className="glass-card sub-card">
          <h3>Phase I IT Subject Mastery (Independent)</h3>
          <div className="sub-list">
            {p1.subjectStats.map((s: any) => (
              <div key={s.code} className="sub-row">
                <div className="sr-top">
                  <span><strong>{s.code}</strong> · {s.shortName} ({s.weightPercent}%)</span>
                  <span>{s.completedTopics}/{s.totalTopics} guide • {s.attempted > 0 ? `${s.accuracy}% (${s.correct}/${s.attempted})` : 'No quiz yet'}</span>
                </div>
                <div className="sr-bar"><div style={{ width: `${s.accuracy}%`, background: s.accuracy >= 70 ? '#10b981' : s.attempted > 0 ? '#f59e0b' : 'transparent' }} /></div>
              </div>
            ))}
          </div>
        </section>

        <section className="glass-card sub-card">
          <h3>Phase II IT Subject Mastery (Independent)</h3>
          <div className="sub-list">
            {p2.subjectStats.map((s: any) => (
              <div key={s.code} className="sub-row">
                <div className="sr-top">
                  <span><strong>{s.code}</strong> · {s.shortName} ({s.weightPercent}%)</span>
                  <span>{s.completedTopics}/{s.totalTopics} guide • {s.attempted > 0 ? `${s.accuracy}% (${s.correct}/${s.attempted})` : 'No quiz yet'}</span>
                </div>
                <div className="sr-bar"><div style={{ width: `${s.accuracy}%`, background: s.accuracy >= 70 ? '#8b5cf6' : s.attempted > 0 ? '#f59e0b' : 'transparent' }} /></div>
              </div>
            ))}
          </div>
          <h4 className="rec-h4">Recently Attempted Activity</h4>
          <div className="recent-list">
            {[...p1.recentAttempts.slice(0, 2), ...p2.recentAttempts.slice(0, 2)].map((a: any) => (
              <Link key={a.id} href={a.resultUrl} className="recent-row">
                <span>{a.quizTitle}</span>
                <strong>{a.score}/{a.maxScore} ({a.percentage}%)</strong>
              </Link>
            ))}
            {eng.recentSubmissions.slice(0, 2).map((s: any) => (
              <Link key={s.id} href={`/sebi/english/${s.id}`} className="recent-row">
                <span>English · {s.mode.replace(/_/g, ' ')}</span>
                <strong>{s.score}/{s.maxMarks} ({s.percentage}%)</strong>
              </Link>
            ))}
            {p1.recentAttempts.length === 0 && p2.recentAttempts.length === 0 && eng.recentSubmissions.length === 0 && (
              <p className="empty-mini">Start any module above to populate your attempt history.</p>
            )}
          </div>
        </section>
      </div>

      <style jsx>{`
        .sebi-dash { max-width: 1180px; }
        .dash-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap; margin-bottom: 1rem; }
        .sebi-badge { display: inline-block; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.06em; padding: 0.25rem 0.65rem; border-radius: 999px; background: rgba(16,185,129,0.16); color: #10b981; margin-bottom: 0.45rem; }
        h1 { margin: 0 0 0.3rem 0; font-size: 1.75rem; }
        .sub { color: var(--text-secondary); margin: 0; max-width: 680px; font-size: 0.92rem; line-height: 1.5; }
        .head-kpi { display: flex; gap: 1.25rem; padding: 0.9rem 1.2rem; }
        .head-kpi > div { display: flex; flex-direction: column; align-items: center; }
        .head-kpi strong { font-size: 1.35rem; color: var(--text-primary); }
        .head-kpi span { font-size: 0.72rem; color: var(--text-muted); text-transform: uppercase; }
        .notice-grid { display: grid; grid-template-columns: 1.2fr 1fr; gap: 1rem; padding: 1rem 1.15rem; margin-bottom: 1.25rem; font-size: 0.83rem; color: var(--text-secondary); }
        .notice-grid p { margin: 0.25rem 0 0 0; line-height: 1.48; }
        .prac-note { border-left: 2px solid var(--border-subtle); padding-left: 1rem; }
        .mod-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; margin-bottom: 1.25rem; }
        .mod-card { padding: 1.15rem; display: flex; flex-direction: column; gap: 0.65rem; border-top: 3px solid transparent; min-width: 0; }
        .mod-card.m1 { border-top-color: #3b82f6; }
        .mod-card.m2 { border-top-color: #8b5cf6; }
        .mod-card.m3 { border-top-color: #10b981; }
        .mod-head { display: flex; justify-content: space-between; align-items: center; }
        .m-tag { font-size: 0.68rem; font-weight: 800; letter-spacing: 0.08em; color: var(--text-muted); }
        .m-pct { font-size: 0.92rem; font-weight: 800; color: var(--text-primary); }
        .mod-card h2 { margin: 0; font-size: 1.15rem; }
        .m-meta { margin: 0; font-size: 0.79rem; color: var(--text-secondary); }
        .m-bar { height: 7px; background: var(--bg-secondary); border-radius: 99px; overflow: hidden; }
        .m1 .m-bar > div { height: 100%; background: #3b82f6; }
        .m2 .m-bar > div { height: 100%; background: #8b5cf6; }
        .m3 .m-bar > div { height: 100%; background: #10b981; }
        .kpi-mini { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.4rem; text-align: center; }
        .kpi-mini > div { background: var(--bg-secondary); padding: 0.45rem 0.25rem; border-radius: 8px; min-width: 0; }
        .kpi-mini strong { display: block; font-size: 0.9rem; }
        .kpi-mini span { font-size: 0.66rem; color: var(--text-muted); }
        .area-row { display: flex; gap: 0.35rem; flex-wrap: wrap; min-height: 22px; }
        .pill { font-size: 0.69rem; font-weight: 600; padding: 0.16rem 0.45rem; border-radius: 6px; max-width: 100%; }
        .pill.ok { background: rgba(16,185,129,0.14); color: #10b981; }
        .pill.bad { background: rgba(239,68,68,0.14); color: #ef4444; }
        .pill.warn { background: rgba(245,158,11,0.14); color: #f59e0b; }
        .spark-row { display: flex; gap: 0.35rem; align-items: flex-end; height: 52px; padding: 0.2rem 0; }
        .spark-col { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 0.15rem; height: 100%; min-width: 0; }
        .spark-track { flex: 1; width: 100%; background: var(--bg-secondary); border-radius: 4px; display: flex; align-items: flex-end; overflow: hidden; }
        .spark-fill { width: 100%; border-radius: 4px; }
        .spark-lbl { font-size: 0.6rem; color: var(--text-muted); }
        .empty-mini { font-size: 0.78rem; color: var(--text-muted); margin: 0.25rem 0; }
        .mod-actions { display: flex; gap: 0.4rem; flex-wrap: wrap; margin-top: auto; padding-top: 0.35rem; }
        .btn-pri, .btn-sec { font-size: 0.78rem; font-weight: 600; padding: 0.52rem 0.72rem; border-radius: 8px; text-decoration: none; text-align: center; flex: 1 1 100px; min-height: 40px; display: inline-flex; align-items: center; justify-content: center; }
        .btn-pri { background: linear-gradient(135deg, #6366f1, #4f46e5); color: #fff; }
        .btn-sec { background: var(--bg-secondary); color: var(--text-primary); border: 1px solid var(--border-subtle); }
        .rec-card { padding: 1.15rem; margin-bottom: 1.25rem; min-width: 0; }
        .rec-card h3 { margin: 0 0 0.75rem 0; font-size: 1.02rem; }
        .rec-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.75rem; }
        .rec-item { display: flex; flex-direction: column; gap: 0.3rem; padding: 0.85rem; border-radius: 10px; background: var(--bg-secondary); border: 1px solid var(--border-subtle); text-decoration: none; color: var(--text-primary); min-width: 0; }
        .rec-item p { margin: 0; font-size: 0.78rem; color: var(--text-secondary); }
        .rec-top { display: flex; justify-content: space-between; font-size: 0.68rem; font-weight: 700; gap: 0.5rem; }
        .rec-mod { color: #818cf8; }
        .rec-pri.high { color: #ef4444; }
        .rec-pri.medium { color: #f59e0b; }
        .split-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 1rem; }
        .sub-card { padding: 1.15rem; min-width: 0; }
        .sub-card h3 { margin: 0 0 0.75rem 0; font-size: 1rem; }
        .sub-list { display: flex; flex-direction: column; gap: 0.6rem; }
        .sr-top { display: flex; justify-content: space-between; flex-wrap: wrap; font-size: 0.79rem; gap: 0.25rem 0.5rem; margin-bottom: 0.25rem; }
        .sr-bar { height: 6px; background: var(--bg-secondary); border-radius: 99px; overflow: hidden; }
        .sr-bar > div { height: 100%; border-radius: 99px; }
        .rec-h4 { margin: 1.1rem 0 0.5rem 0; font-size: 0.9rem; color: var(--text-secondary); }
        .recent-list { display: flex; flex-direction: column; gap: 0.45rem; }
        .recent-row { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 0.25rem 0.6rem; padding: 0.6rem 0.75rem; border-radius: 8px; background: var(--bg-secondary); text-decoration: none; color: var(--text-primary); font-size: 0.8rem; min-width: 0; }
        .recent-row span { min-width: 0; overflow-wrap: anywhere; }
        @media (max-width: 980px) {
          .mod-grid, .rec-grid, .split-grid, .notice-grid { grid-template-columns: 1fr; }
          .prac-note { border-left: none; border-top: 1px solid var(--border-subtle); padding-left: 0; padding-top: 0.75rem; }
        }
        @media (max-width: 640px) {
          h1 { font-size: 1.4rem; }
          .head-kpi { width: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; }
          .kpi-mini { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .mod-card, .sub-card, .rec-card, .notice-grid { padding: 0.95rem; }
        }
      `}</style>
    </div>
  );
}
