'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';

function countWords(t: string) {
  const c = t.trim();
  return c ? c.split(/\s+/).filter(Boolean).length : 0;
}

function fmtClock(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export default function RbiEssaySessionPage() {
  const params = useParams();
  const router = useRouter();
  const submissionId = params.submissionId as string;

  const [sub, setSub] = useState<any>(null);
  const [activeTaskIdx, setActiveTaskIdx] = useState(0);
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState(45 * 60);
  const [saveLabel, setSaveLabel] = useState('Saved');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');

  const respRef = useRef(responses);
  const deadlineRef = useRef(0);
  useEffect(() => { respRef.current = responses; }, [responses]);

  const load = useCallback(async () => {
    const res = await fetch(`/api/rbi/essays/${submissionId}`, { cache: 'no-store' });
    const j = await res.json();
    if (!res.ok) { setError(j.error || 'Failed to load essay'); return; }
    setSub(j.submission);
    const map: Record<string, string> = {};
    for (const t of j.submission.tasks || []) map[String(t.taskIndex)] = t.responseText || '';
    setResponses(map);
    if (j.submission.expiresAt && j.submission.status === 'IN_PROGRESS') {
      const skew = new Date(j.serverNow).getTime() - Date.now();
      deadlineRef.current = new Date(j.submission.expiresAt).getTime() - skew;
      setSecondsLeft(Math.max(0, Math.floor((deadlineRef.current - Date.now()) / 1000)));
    }
  }, [submissionId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!sub || sub.status !== 'IN_PROGRESS') return;
    const t = setInterval(() => {
      setSecondsLeft(Math.max(0, Math.floor((deadlineRef.current - Date.now()) / 1000)));
    }, 1000);
    return () => clearInterval(t);
  }, [sub]);

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleChange = (taskIndex: number, value: string) => {
    const next = { ...responses, [String(taskIndex)]: value };
    setResponses(next);
    setSaveLabel('Saving...');
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        await fetch(`/api/rbi/essays/${submissionId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ responses: next }),
        });
        setSaveLabel('Saved');
      } catch { setSaveLabel('Offline'); }
    }, 500);
  };

  const submitForEvaluation = async () => {
    setIsSubmitting(true);
    setShowConfirm(false);
    setError('');
    try {
      const res = await fetch(`/api/rbi/essays/${submissionId}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ responses: respRef.current }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'Evaluation failed');
      setSub(j.submission);
    } catch (e: any) {
      setError(e.message);
      await load();
    } finally {
      setIsSubmitting(false);
    }
  };

  const rewriteEssay = async (promptId: string) => {
    const res = await fetch('/api/rbi/essays/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'daily_routine', routineDay: 5, promptId, rewriteOfId: submissionId, durationMinutes: 22, totalMaxMarks: 15 }),
    });
    const j = await res.json();
    if (res.ok && j.submissionId) router.push(`/rbi/essays/${j.submissionId}`);
  };

  if (error && !sub) return <div className="container page-wrapper" style={{ textAlign: 'center' }}><p style={{ color: 'var(--color-incorrect)' }}>⚠️ {error}</p><Link href="/rbi/essays" className="btn btn-primary">← Back</Link></div>;
  if (!sub) return <div className="container page-wrapper"><div className="skeleton" style={{ height: '240px' }} /></div>;

  const task = sub.tasks[activeTaskIdx] || sub.tasks[0];
  const isEvaluated = sub.status === 'EVALUATED';

  if (isEvaluated) {
    return (
      <div className="container page-wrapper rep">
        <div className="glass-card hero">
          <div className="ring">
            <strong>{sub.totalScore}</strong>
            <span>/ {sub.totalMaxMarks}</span>
            <em>{sub.percentage}%</em>
          </div>
          <div className="hmeta">
            <span className="badge">📊 7-PARAMETER DESCRIPTIVE EVALUATION REPORT</span>
            <h1>{sub.mode === 'timed_mock_2_essay' ? 'Two-Essay Mock Result (30M)' : 'Essay Diagnostic Report'}</h1>
            <p className="sub">Avg Grammar Score: <strong>{sub.avgGrammarScore}/10</strong> • {sub.tasks.length} essay task(s) evaluated.</p>
            <div className="hacts">
              <Link href="/rbi/essays" className="btn btn-primary">← Essays Hub</Link>
              <button type="button" className="btn btn-secondary" onClick={() => rewriteEssay(task.promptId)}>🔁 Rewrite (Day 5 Practice)</button>
            </div>
          </div>
        </div>

        <div className="etabs">
          {sub.tasks.map((t: any, i: number) => (
            <button key={t.taskIndex} type="button" className={`et ${activeTaskIdx === i ? 'on' : ''}`} onClick={() => setActiveTaskIdx(i)}>
              Essay {t.taskIndex}: {t.title} ({t.evaluation?.score ?? 0}/{t.maxMarks})
            </button>
          ))}
        </div>

        {task?.evaluation && (
          <div className="glass-card card">
            <span className="dom">{task.domain} • {task.wordCount} words</span>
            <h2>{task.title}</h2>
            <p className="sum">{task.evaluation.overallSummary}</p>

            <h3>Parameter-Wise Breakdown (What Was Weak, Why &amp; How to Improve)</h3>
            <div className="pgrid">
              {(task.evaluation.parameters || []).map((p: any) => (
                <div key={p.key} className="pc">
                  <div className="pc-top"><strong>{p.label} ({p.weight}%)</strong><span>{p.scoreOutOf10}/10</span></div>
                  <p><strong>Weakness:</strong> {p.whatWasWeak}</p>
                  <p><strong>Why it hurts:</strong> {p.whyItWasWeak}</p>
                  <p className="fix"><strong>Fix:</strong> {p.howToImprove}</p>
                </div>
              ))}
            </div>

            {task.evaluation.grammarCorrections?.length > 0 && (
              <div className="blk">
                <h3>Grammar &amp; Spelling Corrections</h3>
                {task.evaluation.grammarCorrections.map((g: any, i: number) => (
                  <div key={i} className="gitem">
                    <span className="bad">{g.original}</span> → <span className="good">{g.corrected}</span>
                    <small>{g.reason}</small>
                  </div>
                ))}
              </div>
            )}

            <div className="two">
              <div className="blk">
                <h3>Weak Arguments</h3>
                <ul>{(task.evaluation.weakArguments || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul>
              </div>
              <div className="blk">
                <h3>Missing Dimensions</h3>
                <ul>{(task.evaluation.missingDimensions || []).map((x: string, i: number) => <li key={i}>{x}</li>)}</ul>
              </div>
            </div>

            {task.evaluation.repetitiveSentences?.length > 0 && (
              <div className="blk">
                <h3>Repetitive Sentences Flagged</h3>
                <ul>{task.evaluation.repetitiveSentences.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul>
              </div>
            )}

            {task.evaluation.vocabularyUpgrades?.length > 0 && (
              <div className="blk">
                <h3>Stronger Vocabulary Upgrades</h3>
                <div className="vgrid">
                  {task.evaluation.vocabularyUpgrades.map((v: any, i: number) => (
                    <div key={i} className="vi"><strong>{v.original} → {v.suggested}</strong><small>{v.context}</small></div>
                  ))}
                </div>
              </div>
            )}

            <div className="two">
              <div className="blk goodbox"><h3>Improved Introduction</h3><p>{task.evaluation.improvedIntroduction}</p></div>
              <div className="blk goodbox"><h3>Improved Conclusion</h3><p>{task.evaluation.improvedConclusion}</p></div>
            </div>

            <div className="blk">
              <h3>Model Essay Comparison</h3>
              <p className="model">{task.evaluation.modelEssay}</p>
            </div>
          </div>
        )}

        <style jsx>{`
          .rep { max-width: 1020px; margin: 0 auto; display: flex; flex-direction: column; gap: 1rem; }
          .hero { padding: 1.5rem; display: flex; gap: 1.5rem; align-items: center; flex-wrap: wrap; }
          .hero:hover, .card:hover { transform: none; }
          .ring { width: 130px; height: 130px; border-radius: 50%; border: 6px solid #f59e0b; display: flex; flex-direction: column; align-items: center; justify-content: center; flex-shrink: 0; }
          .ring strong { font-size: 2rem; line-height: 1; } .ring span { font-size: 0.78rem; color: var(--text-muted); } .ring em { font-style: normal; color: #fbbf24; font-weight: 800; font-size: 0.72rem; }
          .hmeta { flex: 1; min-width: 240px; }
          .badge { font-size: 0.68rem; font-weight: 800; color: #f59e0b; }
          .hmeta h1 { font-size: 1.35rem; margin: 0.2rem 0; }
          .sub { font-size: 0.86rem; color: var(--text-secondary); margin-bottom: 0.7rem; }
          .hacts { display: flex; gap: 0.55rem; flex-wrap: wrap; }
          .etabs { display: flex; gap: 0.5rem; flex-wrap: wrap; }
          .et { padding: 0.55rem 0.9rem; border-radius: 8px; border: 1px solid var(--border-medium); background: var(--bg-card); color: var(--text-secondary); font-family: inherit; font-weight: 700; cursor: pointer; }
          .et.on { background: rgba(245, 158, 11, 0.16); border-color: #f59e0b; color: #fbbf24; }
          .card { padding: 1.4rem; display: flex; flex-direction: column; gap: 1rem; }
          .dom { font-size: 0.7rem; font-weight: 800; color: #10b981; text-transform: uppercase; }
          .card h2 { margin: 0; } .card h3 { font-size: 0.94rem; color: #fbbf24; margin: 0 0 0.45rem; }
          .sum { font-size: 0.9rem; color: var(--text-secondary); line-height: 1.5; margin: 0; }
          .pgrid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.7rem; }
          .pc { padding: 0.85rem; border-radius: 8px; background: var(--bg-glass); border: 1px solid var(--border-subtle); font-size: 0.82rem; display: flex; flex-direction: column; gap: 0.3rem; }
          .pc-top { display: flex; justify-content: space-between; font-size: 0.86rem; } .pc-top span { color: #fbbf24; font-weight: 800; }
          .pc p { margin: 0; color: var(--text-secondary); } .fix { color: #4ade80 !important; }
          .blk { padding: 0.9rem; border-radius: 8px; background: var(--bg-glass); border: 1px solid var(--border-subtle); font-size: 0.84rem; }
          .blk ul { margin: 0; padding-left: 1.15rem; display: flex; flex-direction: column; gap: 0.25rem; }
          .goodbox { border-color: rgba(34, 197, 94, 0.3); background: rgba(34, 197, 94, 0.07); }
          .two { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; }
          .gitem { margin-bottom: 0.5rem; font-size: 0.82rem; }
          .gitem small { display: block; color: var(--text-muted); }
          .bad { color: #f87171; text-decoration: line-through; } .good { color: #4ade80; font-weight: 700; }
          .vgrid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.5rem; }
          .vi { padding: 0.5rem; border-radius: 6px; background: var(--bg-card); } .vi small { display: block; color: var(--text-muted); }
          .model { white-space: pre-wrap; line-height: 1.65; margin: 0; }
          @media (max-width: 720px) { .pgrid, .two, .vgrid { grid-template-columns: minmax(0, 1fr); } .hero { flex-direction: column; text-align: center; padding: 1rem; } .hacts { justify-content: center; width: 100%; } .hacts :global(.btn) { flex: 1; } .card { padding: 1rem; } }
        `}</style>
      </div>
    );
  }

  // Active Writing Simulator
  const textVal = responses[String(task.taskIndex)] || '';
  const wc = countWords(textVal);

  return (
    <div className="wshell">
      <header className="wtop">
        <div className="wl">
          <span className="wb">RBI P2</span>
          <strong>{sub.mode === 'timed_mock_2_essay' ? 'Two-Essay Mock (30M)' : 'Essay Practice'}</strong>
          <span className="sv">{saveLabel}</span>
        </div>
        <div className="wr">
          <div className="tm"><span>TIME LEFT</span><strong>{fmtClock(secondsLeft)}</strong></div>
          <button type="button" className="btn btn-primary" disabled={isSubmitting} onClick={() => setShowConfirm(true)}>
            {isSubmitting ? 'Evaluating...' : 'Submit & Evaluate'}
          </button>
        </div>
      </header>

      <div className="wbody">
        {error && <div className="err">⚠️ {error}</div>}
        <div className="etabs">
          {sub.tasks.map((t: any, i: number) => (
            <button key={t.taskIndex} type="button" className={`et ${activeTaskIdx === i ? 'on' : ''}`} onClick={() => setActiveTaskIdx(i)}>
              Essay {t.taskIndex} ({t.maxMarks}M) • {countWords(responses[String(t.taskIndex)] || '')}w
            </button>
          ))}
        </div>

        <div className="prompt-card">
          <span className="dom">{task.domain} • Target: {task.minWords}–{task.maxWords} words • {task.maxMarks} Marks</span>
          <h2>{task.title}</h2>
          <p>{task.promptText}</p>
        </div>

        <textarea
          className="editor"
          placeholder="Draft your structured essay here (Introduction → Body Paragraphs → Challenges → Way Forward → Balanced Conclusion)..."
          value={textVal}
          onChange={(e) => handleChange(task.taskIndex, e.target.value)}
        />

        <div className="wfoot">
          <span>Word count: <strong className={wc >= task.minWords && wc <= task.maxWords ? 'ok' : ''}>{wc}</strong> / {task.minWords}–{task.maxWords}</span>
          <span>Autosave enabled • Zero answer hints during exam</span>
        </div>
      </div>

      {showConfirm && (
        <div className="modal-bg">
          <div className="modal">
            <h3>Submit for 7-Parameter AI Evaluation?</h3>
            <p className="msub">Evaluates Relevance (20%), Content (20%), Structure (15%), Analysis (15%), Grammar (10%), Vocabulary (10%), and Clarity (10%).</p>
            <div className="macts">
              <button type="button" className="btn btn-secondary" onClick={() => setShowConfirm(false)}>Keep Writing</button>
              <button type="button" className="btn btn-primary" onClick={submitForEvaluation}>Confirm &amp; Evaluate</button>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .wshell { min-height: 100vh; display: flex; flex-direction: column; background: var(--bg-primary); padding-bottom: env(safe-area-inset-bottom, 0px); overflow-x: clip; }
        .wtop { position: sticky; top: 0; z-index: 40; display: flex; justify-content: space-between; align-items: center; gap: 0.7rem; padding: 0.65rem 1.2rem; background: var(--header-bg); border-bottom: 1px solid var(--border-medium); flex-wrap: wrap; }
        .wl, .wr { display: flex; align-items: center; gap: 0.6rem; min-width: 0; }
        .wb { background: #d97706; color: #fff; font-size: 0.68rem; font-weight: 800; padding: 0.22rem 0.5rem; border-radius: 5px; flex-shrink: 0; }
        .sv { font-size: 0.72rem; color: var(--text-muted); }
        .tm { background: #451a03; border: 1px solid #f59e0b; padding: 0.2rem 0.65rem; border-radius: 6px; color: #fff; text-align: center; }
        .tm span { display: block; font-size: 0.5rem; font-weight: 700; opacity: 0.8; } .tm strong { font-family: monospace; font-size: 0.9rem; }
        .wbody { max-width: 960px; width: 100%; margin: 0 auto; padding: 1.25rem; display: flex; flex-direction: column; gap: 0.85rem; flex: 1; min-width: 0; }
        .err { padding: 0.7rem; border-radius: 8px; background: var(--color-incorrect-bg); color: var(--color-incorrect); }
        .etabs { display: flex; gap: 0.5rem; flex-wrap: wrap; }
        .et { padding: 0.5rem 0.85rem; min-height: 40px; border-radius: 8px; border: 1px solid var(--border-medium); background: var(--bg-card); color: var(--text-secondary); font-family: inherit; font-weight: 700; cursor: pointer; }
        .et.on { background: rgba(245, 158, 11, 0.16); border-color: #f59e0b; color: #fbbf24; }
        .prompt-card { background: var(--bg-card); border: 1px solid var(--border-medium); border-radius: 10px; padding: 1.1rem; min-width: 0; }
        .dom { font-size: 0.68rem; font-weight: 800; color: #f59e0b; text-transform: uppercase; }
        .prompt-card h2 { font-size: 1.18rem; margin: 0.2rem 0 0.35rem; } .prompt-card p { margin: 0; font-size: 0.9rem; color: var(--text-secondary); line-height: 1.5; }
        .editor { width: 100%; min-height: 360px; flex: 1; padding: 1rem; border-radius: 10px; border: 1.5px solid var(--border-medium); background: var(--bg-card); color: var(--text-primary); font-family: inherit; font-size: 16px; line-height: 1.7; resize: vertical; }
        .wfoot { display: flex; justify-content: space-between; font-size: 0.78rem; color: var(--text-muted); flex-wrap: wrap; gap: 0.4rem; }
        .ok { color: #4ade80; }
        .modal-bg { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.72); z-index: 200; display: flex; align-items: center; justify-content: center; padding: 1rem; }
        .modal { background: var(--modal-bg); border: 1px solid var(--border-medium); border-radius: 16px; padding: 1.5rem; max-width: 440px; width: 100%; text-align: center; }
        .msub { font-size: 0.85rem; color: var(--text-secondary); margin: 0.45rem 0 1.2rem; }
        .macts { display: flex; gap: 0.6rem; justify-content: center; flex-wrap: wrap; }
        @media (max-width: 640px) {
          .wtop { padding: 0.55rem 0.8rem; gap: 0.5rem; }
          .wl { flex: 1 1 100%; justify-content: space-between; }
          .wr { width: 100%; justify-content: space-between; }
          .wr :global(.btn) { flex: 1; justify-content: center; }
          .wbody { padding: 0.85rem; }
          .editor { min-height: 260px; }
          .macts { flex-direction: column-reverse; }
          .macts :global(.btn) { width: 100%; }
        }
      `}</style>
    </div>
  );
}
