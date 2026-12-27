'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

export default function RbiDashboardPage() {
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/rbi/dashboard', { cache: 'no-store' });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to load RBI dashboard');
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
      <div className="container page-wrapper" style={{ maxWidth: '1120px' }}>
        <div className="skeleton" style={{ height: '160px', marginBottom: '1rem', borderRadius: '14px' }} />
        <div className="skeleton" style={{ height: '240px', borderRadius: '14px' }} />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="container page-wrapper" style={{ textAlign: 'center' }}>
        <p style={{ color: 'var(--color-incorrect)' }}>⚠️ {error || 'Could not load dashboard'}</p>
      </div>
    );
  }

  const { officialNotification: off, kpis, subjectStats, weakTopics, recommendations, mockHistory, essayTrend, writingProgress } = data;

  return (
    <div className="container page-wrapper rbi-dash">
      <div className="dash-head">
        <div>
          <span className="rbi-badge">🏦 RBI GRADE A – GENERAL STREAM</span>
          <h1>Preparation Repository &amp; Analytics</h1>
          <p className="sub">
            Self-contained learning, 170-question objective mocks, verified banking &amp; current affairs, and Paper II descriptive essay evaluation — strictly isolated from SEBI, GATE &amp; TRE.
          </p>
        </div>
      </div>

      {/* Official vs User-Configured Practice Settings Distinction */}
      <div className="glass-card notice-card">
        <div className="nc-col">
          <strong>📜 Official Notification ({off.advtNo})</strong>
          <p>
            Phase I exam: <strong>{off.phase1ExamDate}</strong> • {off.vacancies} vacancies. Paper I: <strong>170 Qs / 170M / 135 mins</strong> (REAS 50, QA 50, GA 50, ENG 20; <strong>1/3rd negative</strong>). {off.paper2.officialStructureNote}
          </p>
        </div>
        <div className="nc-col prac">
          <strong>⚙️ Working Practice Configuration</strong>
          <p>
            Preserves exact <strong>170-Q distribution</strong> (QA 50 • ENG 20 • REAS 50 • GA 50) with configurable timer &amp; penalty. Paper II simulator offers <strong>2 essays totaling 30 marks</strong> (configurable timer &amp; marks).
          </p>
        </div>
      </div>

      {/* Quick Navigation */}
      <div className="quick-grid">
        <Link href="/rbi/learn" className="qcard">
          <span>📚</span>
          <strong>Learn Syllabus</strong>
          <small>61 topics + formulas &amp; examples</small>
        </Link>
        <Link href="/rbi/quiz" className="qcard">
          <span>🎯</span>
          <strong>170-Q Mock Arena</strong>
          <small>Full, subject, topic &amp; untimed</small>
        </Link>
        <Link href="/rbi/practice" className="qcard">
          <span>📝</span>
          <strong>Practice Bank</strong>
          <small>{kpis.questionBankCount} verified MCQs</small>
        </Link>
        <Link href="/rbi/ga" className="qcard">
          <span>🌐</span>
          <strong>GA &amp; Current Affairs</strong>
          <small>Dated Dec 2026 RBI updates</small>
        </Link>
        <Link href="/rbi/essays" className="qcard">
          <span>✍️</span>
          <strong>Paper II Essays (30M)</strong>
          <small>2-essay mock + 7-param AI eval</small>
        </Link>
      </div>

      {/* KPIs */}
      <div className="kpi-grid">
        <div className="glass-card kpi"><span>Overall Progress</span><strong>{kpis.overallProgressPct}%</strong></div>
        <div className="glass-card kpi"><span>Mocks Done</span><strong>{kpis.mocksCompleted}</strong></div>
        <div className="glass-card kpi"><span>Accuracy</span><strong>{kpis.overallAccuracy}%</strong></div>
        <div className="glass-card kpi"><span>Avg Solve Time</span><strong>{kpis.avgSolveSeconds ? `${kpis.avgSolveSeconds}s` : '—'}</strong></div>
        <div className="glass-card kpi"><span>Essays Evaluated</span><strong>{kpis.essaysEvaluated}</strong></div>
        <div className="glass-card kpi"><span>GA Revisions</span><strong>{kpis.gaRevisionsDone}</strong></div>
      </div>

      <div className="two-col">
        {/* Subject Mastery */}
        <section className="glass-card panel">
          <h2>Paper I Subject-Wise Mastery (170 Qs)</h2>
          <div className="subj-list">
            {subjectStats.map((s: any) => (
              <div key={s.code} className="sr">
                <div className="sr-top">
                  <strong>{s.icon} {s.name} <small>({s.fullMockCount} Qs)</small></strong>
                  <span>{s.accuracy}% acc • {s.completedTopics}/{s.totalTopics} topics</span>
                </div>
                <div className="bar"><div className="fill" style={{ width: `${s.accuracy}%`, background: s.color }} /></div>
              </div>
            ))}
          </div>
        </section>

        {/* Personalised Recommendations */}
        <section className="glass-card panel">
          <h2>Next Recommended Revisions</h2>
          <div className="rec-list">
            {recommendations.map((r: any, idx: number) => (
              <Link key={idx} href={r.href} className="rec-item">
                <div>
                  <span className={`prio ${r.priority.toLowerCase()}`}>{r.priority}</span>
                  <strong>{r.title}</strong>
                  <p>{r.reason}</p>
                </div>
                <span>→</span>
              </Link>
            ))}
          </div>
          {weakTopics.length > 0 && (
            <div className="weak-box">
              <strong>Weak Topics Flagged:</strong>
              <div className="chips">
                {weakTopics.map((w: any) => (
                  <span key={w.topic} className="wchip">{w.topic} ({w.occurrences}×)</span>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      <div className="two-col">
        {/* Essay & Grammar Trend */}
        <section className="glass-card panel">
          <div className="p-head">
            <h2>Paper II Writing &amp; Grammar Trend</h2>
            <Link href="/rbi/essays" className="plink">Open Simulator →</Link>
          </div>
          <p className="meta-line">
            Levels completed: <strong>{writingProgress.completedLevels.length}/3</strong> • 7-Day Routine: <strong>{writingProgress.completedRoutineDays.length}/7</strong>
          </p>
          {essayTrend.length === 0 ? (
            <p className="empty-txt">No evaluated essays yet. Start a Day 1 exercise or a 2-essay 30-mark mock.</p>
          ) : (
            <div className="hist-list">
              {essayTrend.map((e: any) => (
                <Link key={e.id} href={`/rbi/essays/${e.id}`} className="hrow">
                  <span>{e.date} • {e.mode === 'timed_mock_2_essay' ? '2-Essay Mock' : 'Practice'}</span>
                  <strong>{e.score}/{e.maxMarks} ({e.percentage}%) • Grammar {e.grammarOutOf10}/10</strong>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Recent Mock History */}
        <section className="glass-card panel">
          <div className="p-head">
            <h2>Recent Objective Mock History</h2>
            <Link href="/rbi/quiz" className="plink">Start New Mock →</Link>
          </div>
          {mockHistory.length === 0 ? (
            <p className="empty-txt">No completed objective attempts yet.</p>
          ) : (
            <div className="hist-list">
              {mockHistory.slice(0, 6).map((m: any) => (
                <Link key={m.id} href={`/rbi/quiz/${m.id}/result`} className="hrow">
                  <span className="ht">{m.quizTitle}</span>
                  <strong>{m.score}/{m.maxScore} ({m.percentage}%)</strong>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      <style jsx>{`
        .rbi-dash { max-width: 1120px; margin: 0 auto; display: flex; flex-direction: column; gap: 1.25rem; }
        .rbi-badge { display: inline-block; font-size: 0.7rem; font-weight: 800; letter-spacing: 0.07em; color: #f59e0b; background: rgba(245, 158, 11, 0.14); border: 1px solid rgba(245, 158, 11, 0.35); padding: 0.2rem 0.65rem; border-radius: 999px; margin-bottom: 0.45rem; }
        h1 { font-size: clamp(1.45rem, 4vw, 2rem); font-weight: 800; margin-bottom: 0.3rem; }
        .sub { color: var(--text-secondary); font-size: 0.9rem; max-width: 780px; line-height: 1.5; }
        .notice-card { padding: 1rem 1.2rem; display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; border-color: rgba(245, 158, 11, 0.28); }
        .notice-card:hover, .panel:hover, .kpi:hover { transform: none; }
        .nc-col strong { display: block; font-size: 0.82rem; color: #fbbf24; margin-bottom: 0.2rem; }
        .nc-col.prac strong { color: #60a5fa; }
        .nc-col p { margin: 0; font-size: 0.8rem; color: var(--text-secondary); line-height: 1.48; }

        .quick-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 0.7rem; }
        .qcard { background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: 10px; padding: 0.95rem 0.85rem; text-decoration: none; color: inherit; display: flex; flex-direction: column; gap: 0.22rem; transition: border-color 0.15s ease; }
        .qcard:hover { border-color: #f59e0b; }
        .qcard span { font-size: 1.35rem; }
        .qcard strong { font-size: 0.9rem; }
        .qcard small { font-size: 0.72rem; color: var(--text-muted); }

        .kpi-grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 0.65rem; }
        .kpi { padding: 0.95rem 0.75rem; text-align: center; }
        .kpi span { display: block; font-size: 0.64rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; }
        .kpi strong { font-size: 1.4rem; color: #f59e0b; }

        .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
        .panel { padding: 1.25rem; }
        .panel h2 { font-size: 1.02rem; font-weight: 800; margin-bottom: 0.8rem; }
        .p-head { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; margin-bottom: 0.6rem; }
        .p-head h2 { margin: 0; }
        .plink { font-size: 0.78rem; color: #60a5fa; font-weight: 700; text-decoration: none; }
        .subj-list { display: flex; flex-direction: column; gap: 0.75rem; }
        .sr-top { display: flex; justify-content: space-between; gap: 0.5rem; font-size: 0.82rem; margin-bottom: 0.3rem; flex-wrap: wrap; }
        .sr-top small { color: var(--text-muted); font-weight: 600; }
        .bar { height: 7px; border-radius: 999px; background: var(--bg-glass-strong); overflow: hidden; }
        .fill { height: 100%; border-radius: 999px; }

        .rec-list { display: flex; flex-direction: column; gap: 0.55rem; }
        .rec-item { display: flex; justify-content: space-between; align-items: center; gap: 0.6rem; padding: 0.7rem 0.85rem; border-radius: 8px; background: var(--bg-glass); border: 1px solid var(--border-subtle); text-decoration: none; color: inherit; }
        .rec-item:hover { border-color: #f59e0b; }
        .rec-item strong { display: block; font-size: 0.86rem; margin-top: 0.12rem; }
        .rec-item p { margin: 0.15rem 0 0; font-size: 0.76rem; color: var(--text-secondary); }
        .prio { font-size: 0.6rem; font-weight: 800; padding: 0.1rem 0.4rem; border-radius: 4px; background: rgba(239, 68, 68, 0.18); color: #f87171; }
        .prio.medium { background: rgba(59, 130, 246, 0.18); color: #60a5fa; }
        .weak-box { margin-top: 0.85rem; padding-top: 0.75rem; border-top: 1px solid var(--border-subtle); font-size: 0.78rem; }
        .chips { display: flex; flex-wrap: wrap; gap: 0.35rem; margin-top: 0.35rem; }
        .wchip { padding: 0.18rem 0.5rem; border-radius: 999px; background: rgba(239, 68, 68, 0.14); color: #fca5a5; font-size: 0.72rem; font-weight: 700; }

        .meta-line { font-size: 0.8rem; color: var(--text-secondary); margin-bottom: 0.75rem; }
        .empty-txt { font-size: 0.84rem; color: var(--text-muted); }
        .hist-list { display: flex; flex-direction: column; gap: 0.45rem; }
        .hrow { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; padding: 0.6rem 0.75rem; border-radius: 7px; background: var(--bg-glass); border: 1px solid var(--border-subtle); font-size: 0.8rem; text-decoration: none; color: inherit; }
        .ht { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }

        @media (max-width: 960px) {
          .quick-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .kpi-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
          .notice-card, .two-col { grid-template-columns: minmax(0, 1fr); }
          .qcard, .panel, .kpi, .hrow, .rec-item { min-width: 0; }
        }
        @media (max-width: 600px) {
          .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .panel { padding: 1rem; }
          .hrow { flex-direction: column; align-items: flex-start; }
          .ht { white-space: normal; overflow-wrap: anywhere; }
          .p-head { flex-wrap: wrap; }
        }
      `}</style>
    </div>
  );
}
