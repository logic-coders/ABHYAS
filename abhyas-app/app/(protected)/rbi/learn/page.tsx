'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { RBI_QA_GUIDES } from '@/lib/data/rbi-qa-content';
import { RBI_ENG_GUIDES, RBI_REAS_GUIDES } from '@/lib/data/rbi-eng-reas-content';
import { RBI_GA_NOTES } from '@/lib/data/rbi-ga-content';
import { RbiSubjectCode } from '@/lib/types/rbi';

const BY_SUBJ = {
  QA: RBI_QA_GUIDES,
  ENG: RBI_ENG_GUIDES,
  REAS: RBI_REAS_GUIDES,
};

export default function RbiLearnPage() {
  const [subject, setSubject] = useState<RbiSubjectCode>('QA');
  const [selectedSlug, setSelectedSlug] = useState(RBI_QA_GUIDES[0].slug);
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const [gaCompleted, setGaCompleted] = useState<Set<string>>(new Set());
  const [openAns, setOpenAns] = useState<Record<string, boolean>>({});

  useEffect(() => {
    (async () => {
      const res = await fetch('/api/rbi/learn/progress', { cache: 'no-store' });
      if (res.ok) {
        const j = await res.json();
        setCompleted(new Set(j.completedTopicSlugs || []));
        setGaCompleted(new Set(j.completedGaRevisions || []));
      }
    })();
  }, []);

  const switchSubj = (s: RbiSubjectCode) => {
    setSubject(s);
    setOpenAns({});
    if (s !== 'GA') {
      setSelectedSlug(BY_SUBJ[s][0].slug);
    }
  };

  const toggleDone = async (type: 'topic' | 'ga', value: string) => {
    const res = await fetch('/api/rbi/learn/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, value }),
    });
    if (!res.ok) return;
    const j = await res.json();
    setCompleted(new Set(j.completedTopicSlugs || []));
    setGaCompleted(new Set(j.completedGaRevisions || []));
  };

  const activeGuide = subject === 'GA' ? null : BY_SUBJ[subject].find((g) => g.slug === selectedSlug) || BY_SUBJ[subject][0];

  return (
    <div className="container page-wrapper wrap">
      <div className="head">
        <span className="badge">📚 SELF-CONTAINED PAPER I LEARNING HUB</span>
        <h1>Subject-Wise Concepts, Formulas &amp; Exercises</h1>
        <p className="sub">Master all 21 Quant topics, 19 English topics, 21 Reasoning topics, and Banking/Economy/Static GA notes with solved examples, shortcuts, limitations &amp; exam traps.</p>
      </div>

      <div className="tabs">
        {([
          ['QA', '📐 Quant (21)'],
          ['ENG', '📖 English (19)'],
          ['REAS', '🧩 Reasoning (21)'],
          ['GA', '🌐 GA Notes (6)'],
        ] as [RbiSubjectCode, string][]).map(([code, label]) => (
          <button key={code} type="button" className={`tbtn ${subject === code ? 'on' : ''}`} onClick={() => switchSubj(code)}>
            {label}
          </button>
        ))}
      </div>

      {subject === 'GA' ? (
        <div className="ga-list">
          {RBI_GA_NOTES.map((note) => {
            const done = gaCompleted.has(note.id);
            return (
              <div key={note.id} className="glass-card gcard">
                <div className="gtop">
                  <div>
                    <span className="gpill">{note.pillar}</span>
                    <h2>{note.title}</h2>
                  </div>
                  <button type="button" className={`done-btn ${done ? 'y' : ''}`} onClick={() => toggleDone('ga', note.id)}>
                    {done ? '✓ Revised' : 'Mark Revised'}
                  </button>
                </div>
                <p className="ov">{note.summary}</p>
                <ul className="pts">{note.points.map((p, i) => <li key={i}>{p}</li>)}</ul>
                {note.table && (
                  <div className="tbl-scroll">
                    <table className="ntbl">
                      <thead><tr>{note.table.headers.map((h) => <th key={h}>{h}</th>)}</tr></thead>
                      <tbody>{note.table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
                    </table>
                  </div>
                )}
                <div className="traps">
                  <strong>⚠️ Common Exam Traps</strong>
                  <ul>{note.examTraps.map((t, i) => <li key={i}>{t}</li>)}</ul>
                </div>
              </div>
            );
          })}
          <Link href="/rbi/ga" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
            Open Dated Current Affairs &amp; Revision Tracker →
          </Link>
        </div>
      ) : activeGuide && (
        <div className="guide-shell">
          <div className="glass-card picker">
            <label htmlFor="topic-select">Select Topic ({BY_SUBJ[subject].length} total)</label>
            <select
              id="topic-select"
              className="form-select"
              value={activeGuide.slug}
              onChange={(e) => { setSelectedSlug(e.target.value); setOpenAns({}); }}
            >
              {BY_SUBJ[subject].map((g) => (
                <option key={g.slug} value={g.slug}>
                  {completed.has(g.slug) ? '✓ ' : ''}{g.topic}
                </option>
              ))}
            </select>
            <div className="p-acts">
              <button
                type="button"
                className={`done-btn ${completed.has(activeGuide.slug) ? 'y' : ''}`}
                onClick={() => toggleDone('topic', activeGuide.slug)}
              >
                {completed.has(activeGuide.slug) ? '✓ Completed' : 'Mark Completed'}
              </button>
              <Link
                href={`/rbi/quiz?subject=${subject}&topic=${encodeURIComponent(activeGuide.topic)}`}
                className="btn btn-primary btn-sm"
              >
                Quiz This Topic →
              </Link>
            </div>
          </div>

          <div className="glass-card gcard">
            <h2>{activeGuide.topic}</h2>
            <p className="ov">{activeGuide.overview}</p>

            {activeGuide.diagram && (
              <pre className="diag">{activeGuide.diagram}</pre>
            )}

            <section className="sec">
              <h3>Concepts &amp; Key Formulas</h3>
              <ul className="pts">{activeGuide.conceptsAndFormulas.map((c, i) => <li key={i}>{c}</li>)}</ul>
            </section>

            <section className="sec">
              <h3>Solved Step-by-Step Examples</h3>
              {activeGuide.solvedExamples.map((ex, i) => (
                <div key={i} className="ex-box">
                  <strong>{ex.title}</strong>
                  <p className="prob">{ex.problem}</p>
                  <ol className="steps">{ex.steps.map((s, j) => <li key={j}>{s}</li>)}</ol>
                  <div className="ans">Answer: <strong>{ex.answer}</strong></div>
                </div>
              ))}
            </section>

            <section className="sec">
              <h3>Shortcuts &amp; Their Limitations</h3>
              <div className="sh-grid">
                {activeGuide.shortcuts.map((sh, i) => (
                  <div key={i} className="sh">
                    <div><strong>⚡ Shortcut:</strong> {sh.technique}</div>
                    <div className="lim"><strong>Limitation:</strong> {sh.limitation}</div>
                  </div>
                ))}
              </div>
            </section>

            <section className="traps">
              <strong>⚠️ Common Mistakes &amp; Exam Traps</strong>
              <ul>{activeGuide.commonTraps.map((t, i) => <li key={i}>{t}</li>)}</ul>
            </section>

            <section className="sec">
              <h3>Graded Practice Exercises</h3>
              <div className="ex-grid">
                {activeGuide.gradedExercises.map((ex, i) => {
                  const k = `${activeGuide.slug}:${i}`;
                  const show = Boolean(openAns[k]);
                  return (
                    <div key={k} className="gr">
                      <span className={`lvl l-${ex.level}`}>{ex.level.toUpperCase()}</span>
                      <p>{ex.question}</p>
                      <small className="hint">Hint: {ex.hint}</small>
                      <button type="button" className="rev" onClick={() => setOpenAns((p) => ({ ...p, [k]: !show }))}>
                        {show ? 'Hide Answer' : 'Show Answer'}
                      </button>
                      {show && <div className="rev-ans">✓ {ex.answer}</div>}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}

      <style jsx>{`
        .wrap { max-width: 1060px; margin: 0 auto; display: flex; flex-direction: column; gap: 1rem; }
        .badge { display: inline-block; font-size: 0.7rem; font-weight: 800; color: #f59e0b; background: rgba(245, 158, 11, 0.14); border: 1px solid rgba(245, 158, 11, 0.35); padding: 0.18rem 0.6rem; border-radius: 999px; margin-bottom: 0.45rem; }
        h1 { font-size: clamp(1.4rem, 4vw, 1.9rem); font-weight: 800; margin-bottom: 0.25rem; }
        .sub { color: var(--text-secondary); font-size: 0.88rem; }
        .tabs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.5rem; }
        .tbtn { padding: 0.65rem 0.5rem; border-radius: 8px; border: 1px solid var(--border-medium); background: var(--bg-card); color: var(--text-secondary); font-family: inherit; font-weight: 700; font-size: 0.84rem; cursor: pointer; }
        .tbtn.on { background: rgba(245, 158, 11, 0.16); border-color: #f59e0b; color: #fbbf24; }
        .picker { padding: 0.9rem 1.1rem; display: flex; align-items: flex-end; gap: 0.75rem; flex-wrap: wrap; }
        .picker:hover, .gcard:hover { transform: none; }
        .picker label { font-size: 0.7rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; width: 100%; }
        .picker :global(.form-select) { flex: 1; min-width: 220px; }
        .p-acts { display: flex; gap: 0.5rem; flex-wrap: wrap; }
        .done-btn { padding: 0.48rem 0.85rem; border-radius: 7px; border: 1px solid var(--border-medium); background: var(--bg-glass); color: var(--text-primary); font-family: inherit; font-weight: 700; font-size: 0.8rem; cursor: pointer; }
        .done-btn.y { border-color: #22c55e; background: rgba(34, 197, 94, 0.16); color: #4ade80; }
        .guide-shell, .ga-list { display: flex; flex-direction: column; gap: 0.9rem; }
        .gcard { padding: 1.4rem; display: flex; flex-direction: column; gap: 0.95rem; }
        .gtop { display: flex; justify-content: space-between; align-items: flex-start; gap: 0.6rem; flex-wrap: wrap; }
        .gpill { font-size: 0.66rem; font-weight: 800; color: #10b981; text-transform: uppercase; }
        .gcard h2 { font-size: 1.25rem; font-weight: 800; margin: 0.1rem 0 0; }
        .ov { margin: 0; font-size: 0.9rem; color: var(--text-secondary); line-height: 1.55; }
        .diag { background: #0d1117; color: #93c5fd; padding: 0.85rem 1rem; border-radius: 8px; overflow-x: auto; font-size: 0.82rem; border: 1px solid #30363d; margin: 0; }
        .sec h3 { font-size: 0.92rem; font-weight: 800; color: #fbbf24; margin-bottom: 0.45rem; }
        .pts { margin: 0; padding-left: 1.2rem; display: flex; flex-direction: column; gap: 0.38rem; font-size: 0.88rem; line-height: 1.5; }
        .ex-box { background: var(--bg-glass); border: 1px solid var(--border-subtle); border-radius: 8px; padding: 0.9rem; }
        .prob { margin: 0.3rem 0 0.45rem; font-size: 0.88rem; }
        .steps { margin: 0 0 0.45rem; padding-left: 1.2rem; font-size: 0.84rem; color: var(--text-secondary); display: flex; flex-direction: column; gap: 0.25rem; }
        .ans { font-size: 0.84rem; color: #4ade80; }
        .sh-grid { display: flex; flex-direction: column; gap: 0.5rem; }
        .sh { padding: 0.7rem 0.9rem; border-radius: 8px; background: rgba(59, 130, 246, 0.08); border: 1px solid rgba(59, 130, 246, 0.25); font-size: 0.84rem; display: flex; flex-direction: column; gap: 0.2rem; }
        .lim { color: var(--text-secondary); }
        .traps { padding: 0.8rem 1rem; border-radius: 8px; background: rgba(239, 68, 68, 0.08); border: 1px solid rgba(239, 68, 68, 0.28); font-size: 0.84rem; }
        .traps ul { margin: 0.35rem 0 0; padding-left: 1.15rem; display: flex; flex-direction: column; gap: 0.22rem; }
        .ex-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.7rem; }
        .gr { padding: 0.85rem; border-radius: 8px; background: var(--bg-glass); border: 1px solid var(--border-subtle); display: flex; flex-direction: column; gap: 0.35rem; font-size: 0.82rem; }
        .gr p { margin: 0; font-weight: 600; }
        .hint { color: var(--text-muted); font-size: 0.74rem; }
        .lvl { font-size: 0.6rem; font-weight: 800; padding: 0.1rem 0.4rem; border-radius: 4px; width: fit-content; }
        .l-easy { background: rgba(34, 197, 94, 0.18); color: #4ade80; } .l-medium { background: rgba(245, 158, 11, 0.18); color: #fbbf24; } .l-hard { background: rgba(239, 68, 68, 0.18); color: #f87171; }
        .rev { align-self: flex-start; background: none; border: 1px solid var(--border-medium); color: #60a5fa; border-radius: 5px; padding: 0.22rem 0.55rem; font-size: 0.72rem; font-weight: 700; cursor: pointer; }
        .rev-ans { color: #4ade80; font-weight: 700; font-size: 0.8rem; }
        .tbl-scroll { overflow-x: auto; }
        .ntbl { width: 100%; border-collapse: collapse; font-size: 0.82rem; }
        .ntbl th, .ntbl td { padding: 0.55rem 0.65rem; border: 1px solid var(--border-subtle); text-align: left; }
        .ntbl th { background: var(--bg-glass-strong); font-size: 0.72rem; text-transform: uppercase; color: var(--text-muted); }

        @media (max-width: 768px) {
          .tabs { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .picker :global(.form-select) { min-width: 0; width: 100%; }
          .gcard { padding: 1rem; }
          .diag { font-size: 0.74rem; padding: 0.7rem; }
          .ex-grid { grid-template-columns: minmax(0, 1fr); }
          .p-acts { width: 100%; }
          .p-acts :global(.btn), .done-btn { flex: 1; text-align: center; justify-content: center; min-height: 40px; }
        }
      `}</style>
    </div>
  );
}
