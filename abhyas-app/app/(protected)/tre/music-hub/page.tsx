'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';

type TabKey = 'analytics' | 'syllabus' | 'history' | 'roadmap';

function TreMusicHubContent() {
  const sp = useSearchParams();
  const initTab = (sp.get('tab') || 'analytics') as TabKey;
  const [tab, setTab] = useState<TabKey>(['analytics', 'syllabus', 'history', 'roadmap'].includes(initTab) ? initTab : 'analytics');
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/tre/analytics', { cache: 'no-store' });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || 'Failed to load TRE Music analytics');
        setData(j);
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
        <div className="skeleton" style={{ height: '120px', borderRadius: '14px', marginBottom: '1rem' }} />
        <div className="skeleton" style={{ height: '240px', borderRadius: '14px' }} />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="container page-wrapper" style={{ textAlign: 'center' }}>
        <p style={{ color: 'var(--color-incorrect)' }}>⚠️ {error || 'Could not load Music Hub'}</p>
      </div>
    );
  }

  const {
    historicalReport: hr,
    roadmap,
    syllabusCoverageMatrix: matrix,
    gsUnitsMatrix = [],
    gsAnalysisNote,
    performance: perf,
    recommendations,
    musicTotalPublished,
  } = data;

  return (
    <div className="container page-wrapper hub-wrap">
      <div className="hub-head">
        <div>
          <span className="badge">🏫 BPSC TRE MERIT PAPER • 40 GS + 80 MUSIC (120 Qs)</span>
          <h1>Historical Analysis, Syllabus &amp; Analytics Hub</h1>
          <p className="sub">
            Daily 120-Q Merit Paper engine (Part II General Studies 40 Qs + Part III Music 80 Qs) — Stage {roadmap.currentStage.stage} ({roadmap.currentStage.name}) · Week {roadmap.weekNumber} · Day {roadmap.dayNumber}.
          </p>
        </div>
        <div className="head-btns">
          <Link href="/tre/quiz" className="btn-pri">Daily Quiz →</Link>
          <Link href="/tre/practice?subject=MUSIC" className="btn-sec">Practice Music</Link>
        </div>
      </div>

      <div className="tabs">
        {([
          ['analytics', '📊 Performance'],
          ['syllabus', '📚 Syllabus & Weightage'],
          ['history', '📜 TRE 1–4 Analysis'],
          ['roadmap', '🗺️ 4-Stage Roadmap'],
        ] as [TabKey, string][]).map(([k, lbl]) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`tbtn ${tab === k ? 'on' : ''}`}>
            {lbl}
          </button>
        ))}
      </div>

      {tab === 'analytics' && (
        <div className="stack">
          <div className="kpi-grid">
            <div className="glass-card kpi"><span>Attempted</span><strong>{perf.totalAttempted}</strong></div>
            <div className="glass-card kpi"><span>Correct</span><strong className="ok">{perf.totalCorrect}</strong></div>
            <div className="glass-card kpi"><span>Incorrect</span><strong className="bad">{perf.totalIncorrect}</strong></div>
            <div className="glass-card kpi"><span>Accuracy</span><strong className="acc">{perf.overallAccuracy}%</strong></div>
            <div className="glass-card kpi"><span>Music Bank</span><strong>{musicTotalPublished}</strong></div>
          </div>

          {recommendations.length > 0 && (
            <section className="glass-card card">
              <h2>Revision Recommendations</h2>
              <p className="muted">Based on your practice gaps — never alters the daily quiz&apos;s historical BPSC weightage.</p>
              <div className="rec-grid">
                {recommendations.map((r: any, i: number) => (
                  <Link key={i} href={r.href} className="rec-card">
                    <span className={`pri ${r.priority.toLowerCase()}`}>{r.priority}</span>
                    <strong>{r.title}</strong>
                    <small>{r.reason}</small>
                  </Link>
                ))}
              </div>
            </section>
          )}

          <div className="two-col">
            <section className="glass-card card">
              <h2>Difficulty-Wise Performance</h2>
              <div className="bar-list">
                {perf.difficultyPerformance.map((d: any) => (
                  <div key={d.key} className="brow">
                    <div className="btop">
                      <span><strong>{d.label}</strong> ({d.labelHi})</span>
                      <span>{d.attempted > 0 ? `${d.accuracy}% (${d.correct}/${d.attempted})` : 'No attempts'}</span>
                    </div>
                    <div className="track"><div className="fill" style={{ width: `${d.accuracy}%` }} /></div>
                  </div>
                ))}
              </div>
            </section>

            <section className="glass-card card">
              <h2>Question Type Performance</h2>
              <div className="bar-list">
                {perf.categoryPerformance.map((c: any) => (
                  <div key={c.key} className="brow">
                    <div className="btop">
                      <span><strong>{c.label}</strong></span>
                      <span>{c.attempted > 0 ? `${c.accuracy}% (${c.correct}/${c.attempted})` : 'No attempts'}</span>
                    </div>
                    <div className="track"><div className="fill p2" style={{ width: `${c.accuracy}%` }} /></div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="two-col">
            <section className="glass-card card">
              <h2>Weak Topics &amp; Frequently Missed</h2>
              {perf.weakTopics.length === 0 && perf.frequentlyIncorrect.length === 0 ? (
                <p className="muted">Attempt quizzes or practice questions to populate weak-concept diagnostics.</p>
              ) : (
                <div className="pill-list">
                  {perf.weakTopics.map((t: any) => (
                    <span key={t.topic} className="chip bad">{t.topic} · {t.accuracy}% ({t.correct}/{t.attempted})</span>
                  ))}
                  {perf.frequentlyIncorrect.map((t: any) => (
                    <span key={`fi-${t.topic}`} className="chip warn">Missed {t.wrongCount}× · {t.topic}</span>
                  ))}
                </div>
              )}
            </section>
            <section className="glass-card card">
              <h2>Strong Topics</h2>
              {perf.strongTopics.length === 0 ? (
                <p className="muted">Topics with ≥75% accuracy across 2+ attempts will appear here.</p>
              ) : (
                <div className="pill-list">
                  {perf.strongTopics.map((t: any) => (
                    <span key={t.topic} className="chip ok">{t.topic} · {t.accuracy}%</span>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {tab === 'syllabus' && (
        <div className="stack">
          {gsUnitsMatrix.length > 0 && (
            <>
              <div className="glass-card notice" style={{ borderLeftColor: '#f59e0b' }}>
                <strong>Part II: General Studies (40 Qs / Day — PYQ Review Matrix):</strong>{' '}
                {gsAnalysisNote}
              </div>
              <div className="unit-grid">
                {gsUnitsMatrix.map((g: any) => (
                  <section key={g.code} className="glass-card ucard">
                    <div className="uhead">
                      <span className="utag" style={{ color: '#fcd34d' }}>
                        GS UNIT {g.order} · {g.dailyQuota} Qs / DAY
                      </span>
                      <span className="uwt">{g.historicalWeightRange}</span>
                    </div>
                    <h3>{g.name}</h3>
                    <p className="uhi">{g.nameHi}</p>
                    <div className="ustats">
                      <span>New GS Bank: <strong>{g.publishedQuestions}</strong></span>
                      <span>Accuracy: <strong>{g.attempted > 0 ? `${g.accuracy}%` : '—'}</strong></span>
                    </div>
                    <div className="uinfo">
                      <strong>PYQ Hotspots:</strong> {g.pyqHotspots.join(' • ')}
                    </div>
                    <details className="udet">
                      <summary>Subtopics ({g.subtopics.length}) &amp; Sources</summary>
                      <ul>{g.subtopics.map((s: string, i: number) => <li key={i}>{s}</li>)}</ul>
                      <p className="terms"><strong>Refs:</strong> {g.academicReferences.join('; ')}</p>
                    </details>
                    <Link href={`/tre/practice?subject=${g.subjectCode}`} className="btn-sec ulink">
                      Practice {g.shortName} →
                    </Link>
                  </section>
                ))}
              </div>
            </>
          )}

          <div className="glass-card notice">
            <strong>Part III: Music Weightage Matrix (80 Qs / Day):</strong> High-yield units carry larger daily quotas based on aggregated TRE 2.0/3.0 review ranges while every official syllabus unit is covered systematically every cycle.
          </div>
          <div className="unit-grid">
            {matrix.map((u: any) => (
              <section key={u.code} className="glass-card ucard">
                <div className="uhead">
                  <span className="utag">UNIT {u.order} · {u.dailyQuota} Qs / DAY</span>
                  <span className="uwt">{u.historicalWeightRange}</span>
                </div>
                <h3>{u.name}</h3>
                <p className="uhi">{u.nameHi}</p>
                <div className="ustats">
                  <span>Bank: <strong>{u.publishedQuestions}</strong></span>
                  <span>Accuracy: <strong>{u.attempted > 0 ? `${u.accuracy}%` : '—'}</strong></span>
                  <span>Confidence: <em>{u.sourceConfidence}</em></span>
                </div>
                <div className="uinfo">
                  <strong>PYQ Hotspots:</strong> {u.pyqHotspots.join(' • ')}
                </div>
                <details className="udet">
                  <summary>Subtopics ({u.subtopics.length}) &amp; Terminology</summary>
                  <ul>{u.subtopics.map((s: string, i: number) => <li key={i}>{s}</li>)}</ul>
                  <p className="terms"><strong>Terms:</strong> {u.terminology.join(' · ')}</p>
                  <p className="terms"><strong>Refs:</strong> {u.academicReferences.join('; ')}</p>
                </details>
                <Link href={`/tre/practice?subject=MUSIC&unit=${u.code}`} className="btn-sec ulink">
                  Practice {u.shortName} →
                </Link>
              </section>
            ))}
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="stack">
          <div className="glass-card notice">
            <strong>Transparency Note:</strong> {hr.disclaimer}
          </div>
          <div className="glass-card card tbl-wrap">
            <h2>BPSC TRE 1.0 → 4.0 Pattern Comparison</h2>
            <table>
              <thead>
                <tr>
                  <th>Phase</th>
                  <th>Source Type</th>
                  <th>Structure</th>
                  <th>Options</th>
                  <th>Negative Marking</th>
                  <th>Observed Level</th>
                </tr>
              </thead>
              <tbody>
                {hr.exams.map((ex: any) => (
                  <tr key={ex.phase}>
                    <td><strong>{ex.phase}</strong></td>
                    <td>{ex.sourceType}</td>
                    <td>{ex.structure}</td>
                    <td>{ex.options}</td>
                    <td>{ex.negativeMarking}</td>
                    <td>{ex.difficultyObserved}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <section className="glass-card card">
            <h2>Key Examination Trends &amp; Preparation Strategy</h2>
            <ul className="clean-ul">
              {hr.trendsSummary.map((t: string, i: number) => <li key={i}>{t}</li>)}
            </ul>
            <div className="portals">
              {hr.officialPortals.map((p: any) => (
                <a key={p.url} href={p.url} target="_blank" rel="noopener noreferrer" className="btn-sec">
                  🔗 {p.label}
                </a>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === 'roadmap' && (
        <div className="stack">
          <div className="glass-card notice">
            <strong>Target Exam Date:</strong> {roadmap.targetExamDateNote}
            {roadmap.daysRemaining !== null ? ` (${roadmap.daysRemaining} days left)` : ''}
          </div>
          <div className="stage-grid">
            {roadmap.stages.map((st: any) => {
              const isCur = st.stage === roadmap.currentStage.stage;
              return (
                <section key={st.stage} className={`glass-card scard ${isCur ? 'cur' : ''}`}>
                  <div className="uhead">
                    <span className="utag">STAGE {st.stage} · {st.dayRange}</span>
                    {isCur && <span className="cur-pill">ACTIVE</span>}
                  </div>
                  <h3>{st.name}</h3>
                  <p className="uhi">{st.nameHi}</p>
                  <p className="muted">{st.goal}</p>
                  <div className="diff-mix">
                    <span>Easy: <strong>{Math.round(st.difficultyRatios.easy * 100)}%</strong></span>
                    <span>Moderate: <strong>{Math.round(st.difficultyRatios.medium * 100)}%</strong></span>
                    <span>Difficult: <strong>{Math.round(st.difficultyRatios.hard * 100)}%</strong></span>
                    <span>Advanced: <strong>{Math.round(st.difficultyRatios.advanced * 100)}%</strong></span>
                  </div>
                </section>
              );
            })}
          </div>
          {Array.isArray(roadmap.gsAllocations) && roadmap.gsAllocations.length > 0 && (
            <section className="glass-card card">
              <h2>Today&apos;s Part II General Studies Plan (40 Qs Total)</h2>
              <p className="muted">{gsAnalysisNote}</p>
              <div className="alloc-list">
                {roadmap.gsAllocations.map((g: any) => (
                  <div key={g.code} className="arow">
                    <div>
                      <strong>{g.shortName}</strong>
                      <small>{g.subtopicFocus}</small>
                    </div>
                    <span className="qbadge" style={{ color: '#fcd34d' }}>{g.dailyQuota} Qs</span>
                  </div>
                ))}
              </div>
            </section>
          )}
          <section className="glass-card card">
            <h2>Today&apos;s Part III Music Plan (80 Qs Total)</h2>
            <p className="muted">{roadmap.todayFocusSummary}</p>
            <div className="diff-mix" style={{ marginBottom: '0.85rem' }}>
              <span>Easy: <strong>{roadmap.todayDifficultyMix.easy}</strong></span>
              <span>Moderate: <strong>{roadmap.todayDifficultyMix.medium}</strong></span>
              <span>Difficult: <strong>{roadmap.todayDifficultyMix.hard}</strong></span>
              <span>Advanced: <strong>{roadmap.todayDifficultyMix.advanced}</strong></span>
            </div>
            <div className="alloc-list">
              {roadmap.todayUnitAllocations.map((a: any) => (
                <div key={a.code} className="arow">
                  <div>
                    <strong>{a.shortName}</strong>
                    <small>{a.subtopicFocus}</small>
                  </div>
                  <span className="qbadge">{a.dailyQuota} Qs</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      <style jsx>{`
        .hub-wrap { max-width: 1120px; display: flex; flex-direction: column; gap: 1rem; min-width: 0; }
        .hub-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 1rem; flex-wrap: wrap; }
        .badge { display: inline-block; font-size: 0.7rem; font-weight: 800; color: #a78bfa; background: rgba(139,92,246,0.16); padding: 0.22rem 0.6rem; border-radius: 999px; margin-bottom: 0.35rem; }
        h1 { margin: 0 0 0.25rem 0; font-size: clamp(1.4rem, 4vw, 1.85rem); }
        .sub { margin: 0; color: var(--text-secondary); font-size: 0.88rem; max-width: 720px; }
        .head-btns { display: flex; gap: 0.5rem; flex-wrap: wrap; }
        .btn-pri, .btn-sec { min-height: 42px; padding: 0.55rem 0.95rem; border-radius: 8px; text-decoration: none; font-weight: 700; font-size: 0.84rem; display: inline-flex; align-items: center; justify-content: center; }
        .btn-pri { background: linear-gradient(135deg, #8b5cf6, #6366f1); color: #fff; }
        .btn-sec { background: var(--bg-secondary); color: var(--text-primary); border: 1px solid var(--border-subtle); }
        .tabs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.45rem; }
        .tbtn { min-height: 42px; padding: 0.55rem 0.5rem; border-radius: 9px; border: 1px solid var(--border-subtle); background: var(--bg-card); color: var(--text-secondary); font-weight: 700; font-size: 0.82rem; cursor: pointer; }
        .tbtn.on { background: linear-gradient(135deg, #8b5cf6, #6366f1); color: #fff; border-color: transparent; }
        .stack { display: flex; flex-direction: column; gap: 1rem; min-width: 0; }
        .kpi-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 0.65rem; }
        .kpi { padding: 0.95rem 0.6rem; text-align: center; min-width: 0; }
        .kpi span { display: block; font-size: 0.68rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; }
        .kpi strong { font-size: 1.45rem; color: var(--text-primary); }
        .kpi .ok { color: #22c55e; } .kpi .bad { color: #ef4444; } .kpi .acc { color: #a78bfa; }
        .card, .ucard, .scard { padding: 1.15rem; min-width: 0; }
        .card h2 { margin: 0 0 0.5rem 0; font-size: 1.05rem; }
        .muted { color: var(--text-secondary); font-size: 0.84rem; margin: 0 0 0.7rem 0; line-height: 1.5; }
        .notice { padding: 0.85rem 1rem; font-size: 0.83rem; color: var(--text-secondary); border-left: 3px solid #8b5cf6; line-height: 1.5; }
        .rec-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.7rem; }
        .rec-card { padding: 0.85rem; border-radius: 9px; background: var(--bg-secondary); border: 1px solid var(--border-subtle); text-decoration: none; color: inherit; display: flex; flex-direction: column; gap: 0.25rem; min-width: 0; }
        .rec-card small { color: var(--text-secondary); font-size: 0.78rem; }
        .pri { font-size: 0.64rem; font-weight: 800; width: fit-content; padding: 0.1rem 0.45rem; border-radius: 4px; }
        .pri.high { background: rgba(239,68,68,0.16); color: #f87171; }
        .pri.medium { background: rgba(59,130,246,0.16); color: #60a5fa; }
        .two-col { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; }
        .bar-list { display: flex; flex-direction: column; gap: 0.65rem; }
        .btop { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 0.25rem 0.5rem; font-size: 0.82rem; margin-bottom: 0.25rem; }
        .track { height: 7px; border-radius: 99px; background: var(--bg-secondary); overflow: hidden; }
        .fill { height: 100%; background: linear-gradient(90deg, #8b5cf6, #22c55e); }
        .fill.p2 { background: linear-gradient(90deg, #3b82f6, #10b981); }
        .pill-list { display: flex; flex-wrap: wrap; gap: 0.45rem; }
        .chip { font-size: 0.75rem; font-weight: 700; padding: 0.28rem 0.6rem; border-radius: 999px; }
        .chip.bad { background: rgba(239,68,68,0.14); color: #f87171; }
        .chip.warn { background: rgba(245,158,11,0.14); color: #fbbf24; }
        .chip.ok { background: rgba(34,197,94,0.14); color: #4ade80; }
        .unit-grid, .stage-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.9rem; }
        .ucard, .scard { display: flex; flex-direction: column; gap: 0.55rem; }
        .scard.cur { border-color: #8b5cf6; box-shadow: 0 0 0 1px rgba(139,92,246,0.4); }
        .uhead { display: flex; justify-content: space-between; align-items: center; gap: 0.4rem; flex-wrap: wrap; }
        .utag { font-size: 0.68rem; font-weight: 800; color: #a78bfa; letter-spacing: 0.05em; }
        .uwt { font-size: 0.7rem; font-weight: 700; color: #10b981; background: rgba(16,185,129,0.14); padding: 0.14rem 0.45rem; border-radius: 6px; }
        .cur-pill { font-size: 0.66rem; font-weight: 800; color: #fff; background: #8b5cf6; padding: 0.14rem 0.5rem; border-radius: 999px; }
        .ucard h3, .scard h3 { margin: 0; font-size: 1.05rem; }
        .uhi { margin: 0; font-size: 0.82rem; color: var(--text-muted); }
        .ustats { display: flex; gap: 0.7rem; flex-wrap: wrap; font-size: 0.78rem; color: var(--text-secondary); }
        .uinfo { font-size: 0.8rem; color: var(--text-secondary); line-height: 1.45; }
        .udet { background: var(--bg-secondary); border-radius: 8px; padding: 0.55rem 0.7rem; font-size: 0.8rem; }
        .udet summary { cursor: pointer; font-weight: 700; color: var(--text-primary); }
        .udet ul { margin: 0.45rem 0; padding-left: 1.15rem; color: var(--text-secondary); display: flex; flex-direction: column; gap: 0.25rem; }
        .terms { margin: 0.35rem 0 0 0; font-size: 0.76rem; color: var(--text-muted); }
        .ulink { margin-top: auto; width: 100%; }
        .tbl-wrap { overflow-x: auto; -webkit-overflow-scrolling: touch; }
        table { width: 100%; border-collapse: collapse; font-size: 0.82rem; min-width: 680px; }
        th, td { text-align: left; padding: 0.65rem; border-bottom: 1px solid var(--border-subtle); vertical-align: top; }
        th { background: var(--bg-secondary); font-size: 0.72rem; text-transform: uppercase; color: var(--text-muted); }
        .clean-ul { margin: 0; padding-left: 1.2rem; display: flex; flex-direction: column; gap: 0.4rem; font-size: 0.86rem; color: var(--text-secondary); }
        .portals { display: flex; gap: 0.5rem; flex-wrap: wrap; margin-top: 0.85rem; }
        .diff-mix { display: flex; gap: 0.45rem; flex-wrap: wrap; font-size: 0.78rem; }
        .diff-mix > span { padding: 0.25rem 0.55rem; border-radius: 6px; background: var(--bg-secondary); border: 1px solid var(--border-subtle); }
        .alloc-list { display: flex; flex-direction: column; gap: 0.45rem; }
        .arow { display: flex; justify-content: space-between; align-items: center; gap: 0.65rem; padding: 0.6rem 0.75rem; border-radius: 8px; background: var(--bg-secondary); border: 1px solid var(--border-subtle); }
        .arow small { display: block; font-size: 0.76rem; color: var(--text-secondary); }
        .qbadge { font-size: 0.76rem; font-weight: 800; color: #a78bfa; white-space: nowrap; }
        @media (max-width: 820px) {
          .tabs { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .kpi-grid .kpi:last-child { grid-column: span 2; }
          .rec-grid, .two-col, .unit-grid, .stage-grid { grid-template-columns: minmax(0, 1fr); }
          .head-btns { width: 100%; display: grid; grid-template-columns: 1fr 1fr; }
          .card, .ucard, .scard { padding: 0.95rem; }
        }
      `}</style>
    </div>
  );
}

export default function TreMusicHubPage() {
  return (
    <Suspense fallback={<div className="container page-wrapper">Loading TRE Music Hub...</div>}>
      <TreMusicHubContent />
    </Suspense>
  );
}
