'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

export default function RbiGaPage() {
  const [data, setData] = useState<any>(null);
  const [month, setMonth] = useState('ALL');
  const [category, setCategory] = useState('ALL');
  const [doneSet, setDoneSet] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [caRes, prRes] = await Promise.all([
        fetch(`/api/rbi/current-affairs?month=${month}&category=${encodeURIComponent(category)}`, { cache: 'no-store' }),
        fetch('/api/rbi/learn/progress', { cache: 'no-store' }),
      ]);
      if (caRes.ok) setData(await caRes.json());
      if (prRes.ok) {
        const p = await prRes.json();
        setDoneSet(new Set(p.completedGaRevisions || []));
      }
      setIsLoading(false);
    })();
  }, [month, category]);

  const toggle = async (key: string) => {
    const res = await fetch('/api/rbi/learn/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'ga', value: key }),
    });
    if (res.ok) {
      const p = await res.json();
      setDoneSet(new Set(p.completedGaRevisions || []));
    }
  };

  return (
    <div className="container page-wrapper wrap">
      <div className="head">
        <span className="badge">🌐 GENERAL AWARENESS &amp; VERIFIED CURRENT AFFAIRS</span>
        <h1>RBI Policy Updates, Banking Notes &amp; Revision Hub</h1>
        <p className="sub">50 out of 170 questions in Paper I. Every update includes exact date, source, 5-part analysis, and exam questions — zero unverified news.</p>
      </div>

      {data?.disclaimer && <div className="disc">ℹ️ {data.disclaimer}</div>}

      <div className="toolbar">
        <select className="form-select" value={month} onChange={(e) => setMonth(e.target.value)}>
          <option value="ALL">All Months</option>
          {(data?.months || []).map((m: string) => <option key={m} value={m}>{m}</option>)}
        </select>
        <select className="form-select" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="ALL">All Categories</option>
          <option value="RBI Policy">RBI Policy</option>
          <option value="Banking & Finance">Banking &amp; Finance</option>
          <option value="National & International">Official Notifications</option>
          <option value="Static Reference">Historical Static Anchors</option>
        </select>
        <Link href="/rbi/quiz?subject=GA" className="btn btn-primary">Launch GA Quiz →</Link>
      </div>

      {isLoading ? (
        <div className="skeleton" style={{ height: '220px' }} />
      ) : (
        <div className="list">
          {(data?.items || []).map((item: any) => {
            const key = `ca:${item.id}`;
            const done = doneSet.has(key);
            return (
              <article key={item.id} className={`glass-card card ${item.isHistoricalFact ? 'hist' : ''}`}>
                <div className="ctop">
                  <div className="pills">
                    <span className="dt">{item.date}</span>
                    <span className="cat">{item.category}</span>
                    <span className={`typ ${item.isHistoricalFact ? 'h' : 'r'}`}>
                      {item.isHistoricalFact ? 'HISTORICAL FACT' : 'RECENT UPDATE'}
                    </span>
                  </div>
                  <button type="button" className={`d-btn ${done ? 'y' : ''}`} onClick={() => toggle(key)}>
                    {done ? '✓ Revised' : 'Mark Revised'}
                  </button>
                </div>
                <h2>{item.headline}</h2>
                <div className="five">
                  <div><strong>1. What happened?</strong><p>{item.whatHappened}</p></div>
                  <div><strong>2. Why is it important?</strong><p>{item.whyImportant}</p></div>
                  <div><strong>3. Relevant background</strong><p>{item.background}</p></div>
                  <div><strong>4. Economic / institutional implications</strong><p>{item.economicImplications}</p></div>
                  <div>
                    <strong>5. Possible examination questions</strong>
                    <ul>{(item.possibleExamQuestions || []).map((q: string, i: number) => <li key={i}>{q}</li>)}</ul>
                  </div>
                </div>
                <div className="src">
                  Source: <a href={item.sourceUrl} target="_blank" rel="noreferrer">{item.sourceLabel} ↗</a>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="glass-card rev-box">
        <h3>Banking, Economy &amp; Static Revision Notes</h3>
        <p className="sub">Mark each core note revised as you lock down the static + RBI framework pillar.</p>
        <div className="n-grid">
          {(data?.notes || []).map((n: any) => {
            const done = doneSet.has(n.id);
            return (
              <div key={n.id} className="ni">
                <div>
                  <span className="np">{n.pillar}</span>
                  <strong>{n.title}</strong>
                </div>
                <button type="button" className={`d-btn ${done ? 'y' : ''}`} onClick={() => toggle(n.id)}>
                  {done ? '✓' : 'Mark'}
                </button>
              </div>
            );
          })}
        </div>
        <Link href="/rbi/learn" className="btn btn-secondary" style={{ alignSelf: 'flex-start' }}>
          Read Full Banking &amp; Economy Notes →
        </Link>
      </div>

      <style jsx>{`
        .wrap { max-width: 1040px; margin: 0 auto; display: flex; flex-direction: column; gap: 1rem; }
        .badge { display: inline-block; font-size: 0.7rem; font-weight: 800; color: #10b981; background: rgba(16, 185, 129, 0.14); border: 1px solid rgba(16, 185, 129, 0.35); padding: 0.18rem 0.6rem; border-radius: 999px; margin-bottom: 0.4rem; }
        h1 { font-size: clamp(1.4rem, 4vw, 1.9rem); font-weight: 800; margin-bottom: 0.25rem; }
        .sub { color: var(--text-secondary); font-size: 0.88rem; }
        .disc { font-size: 0.8rem; padding: 0.65rem 0.9rem; border-radius: 8px; background: rgba(59, 130, 246, 0.1); border: 1px solid rgba(59, 130, 246, 0.28); color: #93c5fd; }
        .toolbar { display: flex; gap: 0.6rem; flex-wrap: wrap; }
        .toolbar :global(.form-select) { flex: 1; min-width: 180px; }
        .list { display: flex; flex-direction: column; gap: 0.9rem; }
        .card { padding: 1.3rem; border-left: 4px solid #10b981; }
        .card.hist { border-left-color: #6366f1; }
        .card:hover, .rev-box:hover { transform: none; }
        .ctop { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 0.5rem; }
        .pills { display: flex; gap: 0.4rem; flex-wrap: wrap; }
        .dt, .cat, .typ { font-size: 0.66rem; font-weight: 800; padding: 0.15rem 0.5rem; border-radius: 999px; }
        .dt { background: var(--bg-glass-strong); color: var(--text-primary); }
        .cat { background: rgba(16, 185, 129, 0.15); color: #34d399; }
        .typ.r { background: rgba(245, 158, 11, 0.16); color: #fbbf24; }
        .typ.h { background: rgba(99, 102, 241, 0.18); color: #a5b4fc; }
        .d-btn { padding: 0.32rem 0.7rem; border-radius: 6px; border: 1px solid var(--border-medium); background: var(--bg-glass); color: var(--text-primary); font-family: inherit; font-weight: 700; font-size: 0.74rem; cursor: pointer; }
        .d-btn.y { border-color: #22c55e; background: rgba(34, 197, 94, 0.16); color: #4ade80; }
        .card h2 { font-size: 1.12rem; font-weight: 800; margin: 0 0 0.7rem; }
        .five { display: grid; grid-template-columns: 1fr 1fr; gap: 0.65rem; font-size: 0.83rem; }
        .five > div:last-child { grid-column: span 2; }
        .five strong { display: block; color: #fbbf24; margin-bottom: 0.18rem; font-size: 0.78rem; }
        .five p { margin: 0; color: var(--text-secondary); line-height: 1.48; }
        .five ul { margin: 0.2rem 0 0; padding-left: 1.15rem; color: var(--text-primary); }
        .src { margin-top: 0.7rem; padding-top: 0.55rem; border-top: 1px solid var(--border-subtle); font-size: 0.76rem; color: var(--text-muted); }
        .src a { color: #60a5fa; text-decoration: none; font-weight: 700; }
        .rev-box { padding: 1.25rem; display: flex; flex-direction: column; gap: 0.75rem; }
        .n-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.55rem; }
        .ni { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; padding: 0.65rem 0.8rem; border-radius: 7px; background: var(--bg-glass); border: 1px solid var(--border-subtle); }
        .np { display: block; font-size: 0.64rem; color: #10b981; font-weight: 800; text-transform: uppercase; }
        .ni strong { font-size: 0.82rem; }

        @media (max-width: 720px) {
          .five, .n-grid { grid-template-columns: 1fr; }
          .five > div:last-child { grid-column: span 1; }
          .toolbar :global(.btn) { width: 100%; text-align: center; justify-content: center; }
        }
      `}</style>
    </div>
  );
}
