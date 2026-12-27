'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

type EssayTab = 'mock' | 'learn' | 'routine' | 'topics';

export default function RbiEssaysHubPage() {
  const router = useRouter();
  const [tab, setTab] = useState<EssayTab>('mock');
  const [data, setData] = useState<any>(null);
  const [domainFilter, setDomainFilter] = useState('ALL');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [totalMaxMarks, setTotalMaxMarks] = useState(30);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    const res = await fetch('/api/rbi/essays', { cache: 'no-store' });
    if (res.ok) setData(await res.json());
  };

  useEffect(() => { load(); }, []);

  const startSession = async (payload: any) => {
    setIsStarting(true);
    setError('');
    try {
      const res = await fetch('/api/rbi/essays/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'Failed to launch writing session');
      router.push(`/rbi/essays/${j.submissionId}`);
    } catch (e: any) {
      setError(e.message);
      setIsStarting(false);
    }
  };

  const toggleProgress = async (type: 'essayLevel' | 'routineDay', value: number) => {
    const res = await fetch('/api/rbi/learn/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, value }),
    });
    if (res.ok) load();
  };

  if (!data) return <div className="container page-wrapper"><div className="skeleton" style={{ height: '240px' }} /></div>;

  const visiblePrompts = domainFilter === 'ALL' ? data.prompts : data.prompts.filter((p: any) => p.domain === domainFilter);

  return (
    <div className="container page-wrapper wrap">
      <div className="head">
        <span className="badge">✍️ PAPER II – DESCRIPTIVE ENGLISH WRITING (30 MARKS)</span>
        <h1>Essay Training, 2-Essay Timed Mock &amp; 7-Parameter Evaluation</h1>
        <p className="sub">Progressive writing mastery from fundamentals to analytical officer-grade prose, with detailed feedback explaining what was weak, why, and how to fix it.</p>
      </div>

      <div className="note">
        <strong>Official Note vs Practice Config:</strong> {data.officialPaper2.officialStructureNote} Here you can configure <strong>timer &amp; per-essay marks</strong> (default working simulator: 2 essays × 15 marks = 30 marks).
      </div>

      <div className="tabs">
        {([
          ['mock', '⏱ 2-Essay Mock (30M)'],
          ['learn', '🎓 Learn (3 Levels)'],
          ['routine', '📅 7-Day Programme'],
          ['topics', '🗂 Topics & History'],
        ] as [EssayTab, string][]).map(([k, lbl]) => (
          <button key={k} type="button" className={`tbtn ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>{lbl}</button>
        ))}
      </div>

      {error && <div className="err">⚠️ {error}</div>}

      {tab === 'mock' && (
        <div className="glass-card panel">
          <h2>Two-Essay Timed Mock Simulator</h2>
          <p className="pdesc">Automatically picks <strong>2 distinct, non-repeating topics</strong> across our 17-domain RBI bank, with live word count, autosave, configurable countdown timer, and individual + combined evaluation across all 7 weighted parameters.</p>

          <div className="cfg">
            <label>Total Duration (Minutes)
              <input type="number" className="form-input" min={15} max={120} value={durationMinutes} onChange={(e) => setDurationMinutes(Number(e.target.value) || 45)} />
            </label>
            <label>Total Marks (split across 2 essays)
              <input type="number" className="form-input" min={10} max={100} value={totalMaxMarks} onChange={(e) => setTotalMaxMarks(Number(e.target.value) || 30)} />
            </label>
          </div>

          <div className="rubric-grid">
            {data.rubric.map((r: any) => (
              <div key={r.key} className="rc"><span>{r.label}</span><strong>{r.weight}%</strong></div>
            ))}
          </div>

          <div className="macts">
            <button type="button" className="btn btn-primary" disabled={isStarting} onClick={() => startSession({ mode: 'timed_mock_2_essay', durationMinutes, totalMaxMarks })}>
              {isStarting ? 'Preparing Two Topics...' : `Start 2-Essay Mock (${totalMaxMarks} Marks • ${durationMinutes}m) →`}
            </button>
            <button type="button" className="btn btn-secondary" disabled={isStarting} onClick={() => startSession({ mode: 'single_practice', durationMinutes: 25, totalMaxMarks: 15 })}>
              Write 1 Practice Essay (15M)
            </button>
          </div>
        </div>
      )}

      {tab === 'learn' && (
        <div className="stack">
          {data.levels.map((lv: any) => {
            const done = (data.completedEssayLevels || []).includes(lv.level);
            return (
              <div key={lv.level} className="glass-card panel">
                <div className="ptop">
                  <div>
                    <span className="lpill">LEVEL {lv.level}</span>
                    <h2>{lv.title}</h2>
                  </div>
                  <button type="button" className={`dbtn ${done ? 'y' : ''}`} onClick={() => toggleProgress('essayLevel', lv.level)}>
                    {done ? '✓ Mastered' : 'Mark Complete'}
                  </button>
                </div>
                <p className="pdesc">{lv.goal}</p>
                <ul className="ul">{lv.modules.map((m: string, i: number) => <li key={i}>{m}</li>)}</ul>
                <div className="bp"><strong>Blueprint:</strong> {lv.sampleBlueprint}</div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'routine' && (
        <div className="stack">
          {data.dailyProgramme.map((d: any) => {
            const done = (data.completedRoutineDays || []).includes(d.day);
            return (
              <div key={d.day} className="glass-card drow">
                <div>
                  <span className="lpill">DAY {d.day}</span>
                  <h3>{d.title}</h3>
                  <p className="pdesc">{d.task}</p>
                  <small className="foc">Focus: {d.focus}</small>
                </div>
                <div className="dacts">
                  <button type="button" className={`dbtn ${done ? 'y' : ''}`} onClick={() => toggleProgress('routineDay', d.day)}>
                    {done ? '✓ Done' : 'Mark Done'}
                  </button>
                  <button type="button" className="btn btn-primary btn-sm" disabled={isStarting} onClick={() => startSession({ mode: d.suggestedMode === 'timed_mock_2_essay' ? 'timed_mock_2_essay' : 'daily_routine', routineDay: d.day, durationMinutes: d.defaultMinutes, totalMaxMarks: d.suggestedMode === 'timed_mock_2_essay' ? 30 : 15 })}>
                    Start Day {d.day} →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'topics' && (
        <div className="stack">
          <div className="glass-card panel">
            <div className="ptop">
              <h2>17-Domain Topic Bank ({visiblePrompts.length} topics)</h2>
              <select className="form-select dom-sel" value={domainFilter} onChange={(e) => setDomainFilter(e.target.value)}>
                <option value="ALL">All 17 Domains</option>
                {data.domains.map((dom: string) => <option key={dom} value={dom}>{dom}</option>)}
              </select>
            </div>
            <div className="tgrid">
              {visiblePrompts.map((p: any) => (
                <div key={p.id} className="tc">
                  <span className="dom">{p.domain}</span>
                  <strong>{p.title}</strong>
                  <p>{p.promptText}</p>
                  <button type="button" className="btn btn-secondary btn-sm" disabled={isStarting} onClick={() => startSession({ mode: 'single_practice', promptId: p.id, durationMinutes: 25, totalMaxMarks: 15 })}>
                    Write This Essay →
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-card panel">
            <h2>Submission History &amp; Score Progression</h2>
            {(data.submissions || []).length === 0 ? (
              <p className="pdesc">No essay submissions yet.</p>
            ) : (
              <div className="hlist">
                {data.submissions.map((s: any) => (
                  <div key={s.id} className="hrow">
                    <div>
                      <strong>{s.mode === 'timed_mock_2_essay' ? '2-Essay Mock (30M)' : s.routineDay ? `Day ${s.routineDay} Routine` : 'Single Practice'}</strong>
                      <small>{String(s.startedAt).slice(0, 10)} • {(s.tasks || []).map((t: any) => t.title).join(' | ')}</small>
                    </div>
                    <div className="hr-right">
                      <span className="st">{s.status === 'EVALUATED' ? `${s.totalScore}/${s.totalMaxMarks} (${s.percentage}%) • G:${s.avgGrammarScore}` : s.status}</span>
                      <Link href={`/rbi/essays/${s.id}`} className="btn btn-secondary btn-sm">{s.status === 'IN_PROGRESS' ? 'Resume' : 'View Report'}</Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <style jsx>{`
        .wrap { max-width: 1080px; margin: 0 auto; display: flex; flex-direction: column; gap: 1rem; }
        .badge { display: inline-block; font-size: 0.7rem; font-weight: 800; color: #f59e0b; background: rgba(245, 158, 11, 0.14); border: 1px solid rgba(245, 158, 11, 0.35); padding: 0.18rem 0.6rem; border-radius: 999px; margin-bottom: 0.45rem; }
        h1 { font-size: clamp(1.4rem, 4vw, 1.9rem); font-weight: 800; margin-bottom: 0.25rem; }
        .sub { font-size: 0.88rem; color: var(--text-secondary); }
        .note { font-size: 0.8rem; padding: 0.7rem 0.9rem; border-radius: 8px; background: rgba(59, 130, 246, 0.1); border: 1px solid rgba(59, 130, 246, 0.28); color: #93c5fd; }
        .tabs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.5rem; }
        .tbtn { padding: 0.65rem 0.5rem; border-radius: 8px; border: 1px solid var(--border-medium); background: var(--bg-card); color: var(--text-secondary); font-family: inherit; font-weight: 700; font-size: 0.82rem; cursor: pointer; }
        .tbtn.on { background: rgba(245, 158, 11, 0.16); border-color: #f59e0b; color: #fbbf24; }
        .err { padding: 0.75rem; border-radius: 8px; background: var(--color-incorrect-bg); color: var(--color-incorrect); }
        .panel, .drow { padding: 1.35rem; }
        .panel:hover, .drow:hover { transform: none; }
        .stack { display: flex; flex-direction: column; gap: 0.85rem; }
        .pdesc { font-size: 0.88rem; color: var(--text-secondary); line-height: 1.5; margin: 0.35rem 0 0.85rem; }
        .cfg { display: flex; gap: 1rem; flex-wrap: wrap; margin-bottom: 1rem; }
        .cfg label { display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.72rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; }
        .cfg input { width: 160px; }
        .rubric-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.5rem; margin-bottom: 1.15rem; }
        .rc { display: flex; justify-content: space-between; align-items: center; padding: 0.5rem 0.7rem; border-radius: 6px; background: var(--bg-glass); border: 1px solid var(--border-subtle); font-size: 0.76rem; }
        .rc strong { color: #fbbf24; }
        .macts { display: flex; gap: 0.65rem; flex-wrap: wrap; }
        .ptop { display: flex; justify-content: space-between; align-items: flex-start; gap: 0.6rem; flex-wrap: wrap; margin-bottom: 0.5rem; }
        .lpill { font-size: 0.64rem; font-weight: 800; color: #f59e0b; }
        .panel h2, .drow h3 { margin: 0.1rem 0 0; }
        .ul { margin: 0 0 0.85rem; padding-left: 1.2rem; display: flex; flex-direction: column; gap: 0.32rem; font-size: 0.86rem; }
        .bp { padding: 0.7rem 0.9rem; border-radius: 8px; background: rgba(16, 185, 129, 0.1); border: 1px solid rgba(16, 185, 129, 0.28); font-size: 0.82rem; }
        .dbtn { padding: 0.36rem 0.75rem; border-radius: 6px; border: 1px solid var(--border-medium); background: var(--bg-glass); color: var(--text-primary); font-family: inherit; font-weight: 700; font-size: 0.76rem; cursor: pointer; }
        .dbtn.y { border-color: #22c55e; background: rgba(34, 197, 94, 0.16); color: #4ade80; }
        .drow { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; }
        .foc { color: #34d399; font-weight: 700; font-size: 0.76rem; }
        .dacts { display: flex; gap: 0.5rem; flex-wrap: wrap; }
        .tgrid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; }
        .tc { padding: 0.95rem; border-radius: 8px; background: var(--bg-glass); border: 1px solid var(--border-subtle); display: flex; flex-direction: column; gap: 0.35rem; }
        .dom { font-size: 0.64rem; font-weight: 800; color: #f59e0b; text-transform: uppercase; }
        .tc p { margin: 0 0 0.4rem; font-size: 0.82rem; color: var(--text-secondary); line-height: 1.45; flex: 1; }
        .hlist { display: flex; flex-direction: column; gap: 0.5rem; }
        .hrow { display: flex; justify-content: space-between; align-items: center; gap: 0.6rem; flex-wrap: wrap; padding: 0.7rem 0.85rem; border-radius: 8px; background: var(--bg-glass); border: 1px solid var(--border-subtle); }
        .hrow small { display: block; color: var(--text-muted); font-size: 0.74rem; }
        .hr-right { display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap; }
        .st { font-size: 0.8rem; font-weight: 800; color: #fbbf24; }

        .dom-sel { width: auto; min-width: 220px; max-width: 100%; }
        @media (max-width: 768px) {
          .panel, .drow { padding: 1rem; }
          .tabs, .rubric-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .tgrid { grid-template-columns: minmax(0, 1fr); }
          .dom-sel { width: 100%; min-width: 0; }
          .cfg input { width: 100%; }
          .cfg label { flex: 1 1 120px; }
          .macts :global(.btn) { width: 100%; justify-content: center; }
          .dacts { width: 100%; display: grid; grid-template-columns: 1fr 1fr; }
          .dacts :global(.btn), .dbtn { width: 100%; justify-content: center; text-align: center; }
        }
      `}</style>
    </div>
  );
}
