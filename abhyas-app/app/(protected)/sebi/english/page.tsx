'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';

type TabKey = 'mock' | 'essay' | 'precis' | 'comp' | 'history';

function SebiEnglishHubContent() {
  const router = useRouter();
  const sp = useSearchParams();
  const initTab = (sp.get('tab') || 'mock') as TabKey;

  const [tab, setTab] = useState<TabKey>(['mock', 'essay', 'precis', 'comp', 'history'].includes(initTab) ? initTab : 'mock');
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [err, setErr] = useState('');
  const [starting, setStarting] = useState(false);

  // Full mock configurable settings (clearly marked practice settings)
  const [essayMarks, setEssayMarks] = useState(30);
  const [precisMarks, setPrecisMarks] = useState(30);
  const [compMarks, setCompMarks] = useState(40);
  const [durationMins, setDurationMins] = useState(60);

  // Essay bank filters
  const [selectedDomain, setSelectedDomain] = useState('ALL');
  const [selectedBriefId, setSelectedBriefId] = useState('');

  const loadHub = async () => {
    try {
      const res = await fetch('/api/sebi/english', { cache: 'no-store' });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'Failed to load English Descriptive hub');
      setData(j);
      if (j.essayBriefs?.[0] && !selectedBriefId) setSelectedBriefId(j.essayBriefs[0].id);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { loadHub(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  const toggleLesson = async (slug: string) => {
    const res = await fetch('/api/sebi/learn/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ module: 'eng', slug }),
    });
    if (res.ok) {
      const j = await res.json();
      setData((prev: any) => prev ? { ...prev, completedLessons: j.engCompletedLessons || [] } : prev);
    }
  };

  const startSession = async (payload: Record<string, any>) => {
    setStarting(true);
    setErr('');
    try {
      const res = await fetch('/api/sebi/english/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'Could not start session');
      router.push(j.redirectPath);
    } catch (e: any) {
      setErr(e.message);
      setStarting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="container page-wrapper" style={{ maxWidth: '1120px' }}>
        <div className="skeleton" style={{ height: '140px', borderRadius: '14px', marginBottom: '1rem' }} />
        <div className="skeleton" style={{ height: '260px', borderRadius: '14px' }} />
      </div>
    );
  }
  if (!data) {
    return <div className="container page-wrapper"><p style={{ color: 'var(--color-incorrect)' }}>⚠️ {err || 'Unavailable'}</p></div>;
  }

  const doneSet = new Set<string>(data.completedLessons || []);
  const filteredBriefs = selectedDomain === 'ALL'
    ? data.essayBriefs
    : data.essayBriefs.filter((b: any) => b.domain === selectedDomain);
  const activeBrief = filteredBriefs.find((b: any) => b.id === selectedBriefId) || filteredBriefs[0];

  return (
    <div className="container page-wrapper eng-wrap">
      <div className="eh-top">
        <div>
          <span className="eh-badge">MODULE 3 · PHASE II – ENGLISH DESCRIPTIVE (PAPER 1)</span>
          <h1>English Descriptive Writing Studio</h1>
          <p className="eh-sub">
            Dedicated online-typed preparation for <strong>Essay</strong>, <strong>Précis (~1/3rd length)</strong>, and <strong>Comprehension</strong> — strictly separated from objective MCQs.
          </p>
        </div>
        <Link href="/sebi/dashboard" className="eh-back">← Unified Dashboard</Link>
      </div>

      <div className="glass-card eh-notice">
        <strong>📜 Official Paper 1 Spec:</strong> 100 marks typed online in 60 minutes (30% cutoff, 1/3rd Phase II weightage).
        <span> · Practice rubric weights (Essay 20/20/15/15/10/10/10 &amp; Précis 7-criterion) are configurable practice frameworks, NOT official SEBI marking schemes.</span>
      </div>

      <div className="eh-tabs">
        {([
          ['mock', '🕒 Full Mock (100M / 60m)'],
          ['essay', '✍️ Essay & Guided'],
          ['precis', '✂️ Précis Writing'],
          ['comp', '📖 Comprehension'],
          ['history', `📊 History & Weaknesses (${data.history.length})`],
        ] as [TabKey, string][]).map(([k, lbl]) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`eh-tab ${tab === k ? 'active' : ''}`}>
            {lbl}
          </button>
        ))}
      </div>

      {err && <p className="eh-err">⚠️ {err}</p>}

      {tab === 'mock' && (
        <section className="glass-card eh-card">
          <h2>Full-Paper Phase II English Descriptive Simulator</h2>
          <p className="eh-muted">
            Simulates all three prescribed descriptive formats in one timed, autosaved online-typing session with zero model answers revealed until submission.
          </p>
          <div className="cfg-grid">
            <label><span>Essay Marks</span><input type="number" min={10} max={60} value={essayMarks} onChange={(e) => setEssayMarks(Number(e.target.value) || 30)} /></label>
            <label><span>Précis Marks</span><input type="number" min={10} max={60} value={precisMarks} onChange={(e) => setPrecisMarks(Number(e.target.value) || 30)} /></label>
            <label><span>Comprehension Marks</span><input type="number" min={10} max={60} value={compMarks} onChange={(e) => setCompMarks(Number(e.target.value) || 40)} /></label>
            <label><span>Timer (Minutes)</span><input type="number" min={15} max={180} value={durationMins} onChange={(e) => setDurationMins(Number(e.target.value) || 60)} /></label>
          </div>
          <div className="mock-foot">
            <span>Total Configured: <strong>{essayMarks + precisMarks + compMarks} marks</strong> in <strong>{durationMins} mins</strong></span>
            <button
              type="button"
              disabled={starting}
              onClick={() => startSession({ mode: 'full_english_mock', essayMarks, precisMarks, compMarks, durationMinutes: durationMins })}
              className="btn-pri"
            >
              {starting ? 'Preparing Paper...' : 'Start Full English Mock →'}
            </button>
          </div>

          <div className="rubric-box">
            <h4>Essay Evaluation Criteria (Practice Framework)</h4>
            <div className="rubric-pills">
              {data.essayRubric.map((r: any) => (
                <span key={r.key}>{r.label}: <strong>{r.weight}%</strong></span>
              ))}
            </div>
          </div>
        </section>
      )}

      {tab === 'essay' && (
        <div className="stack">
          <section className="glass-card eh-card">
            <div className="row-head">
              <h2>Step 1 &amp; 2 — Fundamentals &amp; 7-Step Framework</h2>
              <button type="button" onClick={() => toggleLesson('essay:fundamentals')} className={`btn-done ${doneSet.has('essay:fundamentals') ? 'yes' : ''}`}>
                {doneSet.has('essay:fundamentals') ? '✅ Completed' : 'Mark Studied'}
              </button>
            </div>
            <ul className="clean-ul">
              {data.essayFundamentals.map((f: string, i: number) => <li key={i}>{f}</li>)}
            </ul>
            <h3>Repeatable 7-Step Essay Structure</h3>
            <ol className="clean-ol">
              {data.essayFramework.steps.map((s: string, i: number) => <li key={i}>{s}</li>)}
            </ol>
            <p className="adapt-note"><strong>When to adapt:</strong> {data.essayFramework.adaptationRule}</p>
          </section>

          <section className="glass-card eh-card">
            <h2>Step 4 — Guided Progressive Writing Practice</h2>
            <p className="eh-muted">Model answers stay locked until you submit your own attempt for AI diagnostic feedback.</p>
            <div className="guided-grid">
              {data.guidedExercises.map((g: any) => (
                <div key={g.key} className="guided-card">
                  <div className="row-head">
                    <strong>{g.title}</strong>
                    <span className="mini-tag">{g.maxMarks}M · {g.minWords}–{g.maxWords}w</span>
                  </div>
                  <p>{g.instruction}</p>
                  <button
                    type="button"
                    disabled={starting}
                    onClick={() => startSession({ mode: 'guided_essay', guidedStep: g.key, essayBriefId: activeBrief?.id })}
                    className="btn-sec"
                  >
                    Attempt Exercise →
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="glass-card eh-card">
            <h2>Step 3 — 17-Domain SEBI &amp; Economy Essay Bank</h2>
            <div className="ctrl-row">
              <label>
                <span>Domain</span>
                <select value={selectedDomain} onChange={(e) => setSelectedDomain(e.target.value)}>
                  <option value="ALL">All Domains ({data.essayBriefs.length} Briefs)</option>
                  {data.domains.map((d: string) => <option key={d} value={d}>{d}</option>)}
                </select>
              </label>
              <label>
                <span>Topic Brief</span>
                <select value={activeBrief?.id || ''} onChange={(e) => setSelectedBriefId(e.target.value)}>
                  {filteredBriefs.map((b: any) => <option key={b.id} value={b.id}>{b.domain}: {b.title}</option>)}
                </select>
              </label>
              <button
                type="button"
                disabled={starting || !activeBrief}
                onClick={() => startSession({ mode: 'essay', essayBriefId: activeBrief.id, essayMarks: 30, durationMinutes: 25 })}
                className="btn-pri"
              >
                Write Timed Essay →
              </button>
            </div>
            {activeBrief && (
              <div className="brief-body">
                <div className="brief-head">
                  <h3>{activeBrief.title}</h3>
                  {activeBrief.verifiedDate && <span className="date-pill">Dated {activeBrief.verifiedDate}</span>}
                </div>
                <p className="prompt-q"><strong>Prompt:</strong> {activeBrief.promptText}</p>
                <div className="brief-grid">
                  <div><strong>Context &amp; Background</strong><p>{activeBrief.introNote} {activeBrief.backgroundContext}</p></div>
                  <div><strong>Key Facts</strong><ul>{activeBrief.keyFacts.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>
                  <div><strong>Arguments &amp; Opportunities</strong><ul>{activeBrief.argumentsFor.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>
                  <div><strong>Challenges &amp; Risks</strong><ul>{activeBrief.challengesAndRisks.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>
                  <div><strong>Critical Analysis</strong><p>{activeBrief.criticalAnalysis}</p></div>
                  <div><strong>Solutions &amp; Examples</strong><ul>{[...activeBrief.solutions, ...activeBrief.examples].map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>
                </div>
                <p className="adapt-note"><strong>Suggested Structure:</strong> {activeBrief.suggestedStructure}</p>
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'precis' && (
        <div className="stack">
          <section className="glass-card eh-card">
            <div className="row-head">
              <h2>Précis Writing Mastery Guide (~1/3rd Rule)</h2>
              <button type="button" onClick={() => toggleLesson('precis:guide')} className={`btn-done ${doneSet.has('precis:guide') ? 'yes' : ''}`}>
                {doneSet.has('precis:guide') ? '✅ Completed' : 'Mark Studied'}
              </button>
            </div>
            <ul className="clean-ul">{data.precisGuide.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul>
          </section>
          <div className="pass-grid">
            {data.precisPassages.map((p: any) => (
              <div key={p.id} className="glass-card pass-card">
                <span className="mini-tag">{p.topicArea} · {p.originalWordCount}w → Target {p.targetMinWords}–{p.targetMaxWords}w</span>
                <h3>{p.title}</h3>
                <p>{p.preview}</p>
                <small className="eh-muted">Model précis &amp; title stay hidden until submission.</small>
                <button
                  type="button"
                  disabled={starting}
                  onClick={() => startSession({ mode: 'precis', precisId: p.id, precisMarks: 30, durationMinutes: 20 })}
                  className="btn-pri"
                >
                  Start Timed Précis →
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'comp' && (
        <div className="stack">
          <section className="glass-card eh-card">
            <div className="row-head">
              <h2>Comprehension Skills Guide</h2>
              <button type="button" onClick={() => toggleLesson('comp:guide')} className={`btn-done ${doneSet.has('comp:guide') ? 'yes' : ''}`}>
                {doneSet.has('comp:guide') ? '✅ Completed' : 'Mark Studied'}
              </button>
            </div>
            <ul className="clean-ul">{data.compGuide.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul>
          </section>
          <div className="pass-grid">
            {data.compPassages.map((c: any) => (
              <div key={c.id} className="glass-card pass-card">
                <span className="mini-tag">{c.topicArea} · {c.mcqCount} MCQs + {c.descriptiveCount} Descriptive</span>
                <h3>{c.title}</h3>
                <p>{c.preview}</p>
                <button
                  type="button"
                  disabled={starting}
                  onClick={() => startSession({ mode: 'comprehension', compId: c.id, compMarks: 40, durationMinutes: 25 })}
                  className="btn-pri"
                >
                  Start Comprehension →
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="stack">
          {data.recurringWeaknesses.length > 0 && (
            <section className="glass-card eh-card">
              <h3>Recurring Writing Weaknesses (Adaptive English Tracker)</h3>
              <div className="rubric-pills">
                {data.recurringWeaknesses.map((w: any) => (
                  <span key={w.tag} className="warn-pill">{w.tag} · {w.count}×</span>
                ))}
              </div>
            </section>
          )}
          <section className="glass-card eh-card">
            <h2>Evaluation History</h2>
            {data.history.length === 0 ? (
              <p className="eh-muted">No descriptive attempts yet. Start a Guided Essay or Full 100M Mock above.</p>
            ) : (
              <div className="hist-list">
                {data.history.map((h: any) => (
                  <Link key={h.id} href={`/sebi/english/${h.id}`} className="hist-row">
                    <div>
                      <strong>{h.mode.replace(/_/g, ' ').toUpperCase()}{h.guidedStep ? ` (${h.guidedStep})` : ''}</strong>
                      <small>{String(h.startedAt || '').slice(0, 10)} · {h.durationMinutes}m · {h.status}</small>
                    </div>
                    <div className="hist-score">
                      {h.status === 'EVALUATED' ? (
                        <strong>{h.totalScore}/{h.totalMaxMarks} ({h.percentage}%)</strong>
                      ) : (
                        <span className="mini-tag">{h.status === 'IN_PROGRESS' ? 'Resume →' : h.status}</span>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <style jsx>{`
        .eng-wrap { max-width: 1120px; }
        .eh-top { display: flex; justify-content: space-between; align-items: flex-end; gap: 1rem; flex-wrap: wrap; margin-bottom: 0.9rem; }
        .eh-badge { display: inline-block; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.06em; padding: 0.25rem 0.65rem; border-radius: 999px; background: rgba(16,185,129,0.16); color: #10b981; margin-bottom: 0.4rem; }
        h1 { margin: 0 0 0.25rem 0; font-size: 1.7rem; }
        .eh-sub { color: var(--text-secondary); margin: 0; font-size: 0.9rem; }
        .eh-back { font-size: 0.84rem; color: var(--accent-primary); text-decoration: none; }
        .eh-notice { padding: 0.8rem 1rem; font-size: 0.82rem; color: var(--text-secondary); border-left: 3px solid #10b981; margin-bottom: 1rem; }
        .eh-tabs { display: flex; gap: 0.45rem; flex-wrap: wrap; margin-bottom: 1rem; }
        .eh-tab { padding: 0.55rem 0.85rem; min-height: 42px; border-radius: 9px; border: 1px solid var(--border-subtle); background: var(--bg-secondary); color: var(--text-secondary); font-weight: 600; cursor: pointer; font-size: 0.83rem; }
        .eh-tab.active { background: linear-gradient(135deg, #10b981, #059669); color: #fff; border-color: transparent; }
        .eh-err { color: var(--color-incorrect); font-size: 0.86rem; }
        .stack { display: flex; flex-direction: column; gap: 1rem; min-width: 0; }
        .eh-card { padding: 1.25rem; min-width: 0; }
        .eh-card h2 { margin: 0 0 0.45rem 0; font-size: 1.18rem; }
        .eh-card h3 { margin: 1rem 0 0.45rem 0; font-size: 0.98rem; }
        .eh-muted { color: var(--text-secondary); font-size: 0.86rem; margin: 0 0 0.9rem 0; }
        .cfg-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.75rem; margin-bottom: 1rem; }
        .cfg-grid label, .ctrl-row label { display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.78rem; color: var(--text-secondary); min-width: 0; }
        .cfg-grid input, .ctrl-row select { width: 100%; max-width: 100%; min-width: 0; padding: 0.58rem 0.65rem; border-radius: 8px; background: var(--bg-secondary); border: 1px solid var(--border-subtle); color: var(--text-primary); }
        .mock-foot { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
        .btn-pri { padding: 0.65rem 1.05rem; min-height: 44px; border-radius: 9px; border: none; background: linear-gradient(135deg, #6366f1, #4f46e5); color: #fff; font-weight: 700; cursor: pointer; font-size: 0.85rem; }
        .btn-pri:disabled, .btn-sec:disabled { opacity: 0.55; cursor: not-allowed; }
        .btn-sec { padding: 0.55rem 0.85rem; min-height: 42px; border-radius: 8px; border: 1px solid var(--border-subtle); background: var(--bg-secondary); color: var(--text-primary); font-weight: 600; cursor: pointer; font-size: 0.82rem; }
        .btn-done { padding: 0.45rem 0.75rem; min-height: 38px; border-radius: 8px; border: 1px solid var(--border-subtle); background: var(--bg-secondary); color: var(--text-primary); cursor: pointer; font-size: 0.78rem; font-weight: 600; }
        .btn-done.yes { border-color: rgba(16,185,129,0.5); color: #10b981; background: rgba(16,185,129,0.12); }
        .rubric-box { margin-top: 1rem; padding-top: 0.9rem; border-top: 1px solid var(--border-subtle); }
        .rubric-box h4 { margin: 0 0 0.5rem 0; font-size: 0.84rem; color: var(--text-secondary); }
        .rubric-pills { display: flex; gap: 0.45rem; flex-wrap: wrap; font-size: 0.78rem; }
        .rubric-pills > span { padding: 0.25rem 0.55rem; border-radius: 6px; background: var(--bg-secondary); border: 1px solid var(--border-subtle); }
        .warn-pill { background: rgba(245,158,11,0.14) !important; color: #f59e0b !important; border-color: rgba(245,158,11,0.3) !important; }
        .row-head { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap; margin-bottom: 0.4rem; }
        .clean-ul, .clean-ol { margin: 0; padding-left: 1.2rem; display: flex; flex-direction: column; gap: 0.35rem; font-size: 0.88rem; color: var(--text-secondary); line-height: 1.5; }
        .adapt-note { margin: 0.8rem 0 0 0; padding: 0.65rem 0.85rem; border-radius: 8px; background: rgba(99,102,241,0.08); font-size: 0.84rem; }
        .guided-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; }
        .guided-card { padding: 0.9rem; border-radius: 10px; background: var(--bg-secondary); border: 1px solid var(--border-subtle); display: flex; flex-direction: column; gap: 0.5rem; min-width: 0; }
        .guided-card p { margin: 0; font-size: 0.82rem; color: var(--text-secondary); flex: 1; }
        .mini-tag { font-size: 0.72rem; font-weight: 700; color: #818cf8; }
        .ctrl-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr) auto; gap: 0.75rem; align-items: end; margin-bottom: 1rem; }
        .brief-body { padding: 1rem; border-radius: 10px; background: var(--bg-secondary); border: 1px solid var(--border-subtle); min-width: 0; }
        .brief-head { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
        .brief-head h3 { margin: 0; }
        .date-pill { font-size: 0.7rem; font-weight: 700; padding: 0.16rem 0.45rem; border-radius: 6px; background: rgba(16,185,129,0.14); color: #10b981; }
        .prompt-q { font-size: 0.9rem; margin: 0.6rem 0 0.85rem 0; }
        .brief-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.85rem; font-size: 0.83rem; color: var(--text-secondary); }
        .brief-grid p { margin: 0.25rem 0 0 0; line-height: 1.48; }
        .brief-grid ul { margin: 0.25rem 0 0 0; padding-left: 1.1rem; }
        .pass-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; }
        .pass-card { padding: 1.1rem; display: flex; flex-direction: column; gap: 0.55rem; min-width: 0; }
        .pass-card h3 { margin: 0; font-size: 1.05rem; }
        .pass-card p { margin: 0; font-size: 0.85rem; color: var(--text-secondary); flex: 1; }
        .hist-list { display: flex; flex-direction: column; gap: 0.5rem; }
        .hist-row { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.4rem 0.75rem; padding: 0.75rem 0.9rem; border-radius: 9px; background: var(--bg-secondary); border: 1px solid var(--border-subtle); text-decoration: none; color: var(--text-primary); min-width: 0; }
        .hist-row small { display: block; color: var(--text-muted); font-size: 0.76rem; }
        @media (max-width: 820px) {
          h1 { font-size: 1.4rem; }
          .eh-tabs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.4rem; }
          .eh-tab:last-child { grid-column: span 2; }
          .eh-tab { font-size: 0.78rem; padding: 0.5rem 0.55rem; text-align: center; }
          .eh-card { padding: 0.95rem; }
          .cfg-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .guided-grid, .ctrl-row, .brief-grid, .pass-grid { grid-template-columns: minmax(0, 1fr); }
          .mock-foot .btn-pri, .ctrl-row .btn-pri, .pass-card .btn-pri { width: 100%; }
          .brief-body { padding: 0.85rem; }
        }
      `}</style>
    </div>
  );
}

export default function SebiEnglishHubPage() {
  return (
    <Suspense fallback={<div className="container page-wrapper">Loading English Studio...</div>}>
      <SebiEnglishHubContent />
    </Suspense>
  );
}
