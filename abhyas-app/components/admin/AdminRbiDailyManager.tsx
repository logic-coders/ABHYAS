'use client';

import { useState, useEffect } from 'react';

export default function AdminRbiDailyManager() {
  const [quizzes, setQuizzes] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [targetDate, setTargetDate] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadLogs = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/rbi/mocks/generate', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load RBI logs');
      setQuizzes(data.quizzes || []);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { loadLogs(); }, []);

  const triggerGenerate = async () => {
    setErr('');
    setMsg('');
    setIsGenerating(true);
    try {
      const res = await fetch('/api/rbi/mocks/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(targetDate ? { quizDate: targetDate } : {}),
      });
      const data = await res.json();
      if (!res.ok && res.status !== 202) throw new Error(data.failureReason || data.error || 'Generation failed');
      setMsg(`RBI Mock (${data.quizDate}): ${data.status} (${data.totalQuestions || data.progressValidated || 0}/170 Qs)`);
      await loadLogs();
    } catch (e: any) {
      setErr(e.message);
      await loadLogs();
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="glass-card mgr">
      <div className="head">
        <div>
          <h2>🏦 RBI Grade A – General Full Mock Generator (170 Qs)</h2>
          <p>Generates exact 170-question distribution (QA:50 • ENG:20 • REAS:50 • GA:50) with 2-pass blind-solve verification and semantic-embedding deduplication across all RBI banks.</p>
        </div>
        <span className="pill">170 Qs • PAPER I</span>
      </div>

      <div className="ctrls">
        <input type="date" className="form-input dt" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
        <button type="button" className="btn btn-primary" disabled={isGenerating} onClick={triggerGenerate}>
          {isGenerating ? 'Generating 170 Unique Qs...' : '⚡ Generate / Retry 170-Q Mock'}
        </button>
        <button type="button" className="btn btn-secondary" onClick={loadLogs}>↻ Refresh</button>
      </div>

      {msg && <div className="ok">✅ {msg}</div>}
      {err && <div className="bad">⚠️ {err}</div>}

      {isLoading ? (
        <p className="empty">Loading RBI mock generation history...</p>
      ) : quizzes.length === 0 ? (
        <p className="empty">No RBI 170-Q mocks generated yet.</p>
      ) : (
        <div className="list">
          {quizzes.map((q) => (
            <div key={q.id} className="row">
              <div className="top">
                <strong>{q.title}</strong>
                <span className={`st st-${String(q.status).toLowerCase()}`}>{q.status}</span>
              </div>
              <div className="chips">
                <span>Validated: <strong>{q.progressValidated || 0}/{q.totalQuestions}</strong></span>
                <span>2-Pass: <strong>{q.generationStats?.twoPassVerifiedCount ?? 0}/{q.totalQuestions}</strong></span>
                <span>Dedup rej: <strong>{q.generationStats?.duplicatesRejected ?? 0}</strong></span>
                <span>Invalid rej: <strong>{q.generationStats?.invalidRejected ?? 0}</strong></span>
              </div>
              {q.failureReason && <div className="fail">{q.failureReason}</div>}
            </div>
          ))}
        </div>
      )}

      <style jsx>{`
        .mgr { padding: 1.5rem; } .mgr:hover { transform: none; }
        .head { display: flex; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap; margin-bottom: 1rem; }
        .head h2 { font-size: 1.25rem; font-weight: 800; margin: 0 0 0.25rem; }
        .head p { font-size: 0.86rem; color: var(--text-secondary); margin: 0; max-width: 720px; }
        .pill { font-size: 0.68rem; font-weight: 800; padding: 0.22rem 0.6rem; border-radius: 999px; background: rgba(245, 158, 11, 0.16); color: #fbbf24; height: fit-content; }
        .ctrls { display: flex; gap: 0.6rem; flex-wrap: wrap; margin-bottom: 1rem; }
        .dt { width: auto; min-width: 165px; }
        .ok, .bad { padding: 0.7rem 0.9rem; border-radius: 8px; margin-bottom: 0.85rem; font-size: 0.86rem; }
        .ok { background: rgba(34, 197, 94, 0.14); color: #4ade80; } .bad { background: rgba(239, 68, 68, 0.14); color: #f87171; }
        .empty { color: var(--text-muted); font-size: 0.88rem; }
        .list { display: flex; flex-direction: column; gap: 0.65rem; }
        .row { padding: 0.9rem 1rem; border-radius: 8px; background: var(--bg-glass); border: 1px solid var(--border-subtle); border-left: 3px solid #f59e0b; }
        .top { display: flex; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 0.45rem; }
        .st { font-size: 0.68rem; font-weight: 800; padding: 0.14rem 0.55rem; border-radius: 999px; }
        .st-published { background: rgba(34, 197, 94, 0.18); color: #4ade80; } .st-failed { background: rgba(239, 68, 68, 0.18); color: #f87171; } .st-generating { background: rgba(245, 158, 11, 0.18); color: #fbbf24; }
        .chips { display: flex; flex-wrap: wrap; gap: 0.4rem; font-size: 0.75rem; color: var(--text-secondary); }
        .chips span { background: var(--bg-card); padding: 0.2rem 0.5rem; border-radius: 4px; border: 1px solid var(--border-subtle); }
        .fail { font-size: 0.78rem; color: #f87171; margin-top: 0.4rem; }
        @media (max-width: 600px) { .ctrls { flex-direction: column; } .dt, .ctrls :global(.btn) { width: 100%; } }
      `}</style>
    </div>
  );
}
