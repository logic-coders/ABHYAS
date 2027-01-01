'use client';

import { useState, useEffect } from 'react';
import { getTodayDateIST } from '@/lib/utils/date-utils';
import { getTreDayMode, TreDayType } from '@/lib/types';

interface TreQuizLog {
  id: string;
  quizDate: string;
  title: string;
  dayType?: string | null;
  status: 'GENERATING' | 'PUBLISHED' | 'FAILED';
  totalQuestions: number;
  durationMinutes: number;
  progressValidated?: number;
  failureReason?: string | null;
  generationStats?: {
    duplicatesRejected?: number;
    invalidRejected?: number;
    replacementsGenerated?: number;
    embeddingDedupActive?: boolean;
    twoPassVerifiedCount?: number;
    pass2FixesApplied?: number;
  };
}

export default function AdminTreDailyManager() {
  const [quizzes, setQuizzes] = useState<TreQuizLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [targetDate, setTargetDate] = useState('');
  const [dayType, setDayType] = useState<'AUTO' | TreDayType>('AUTO');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const effectiveDate = targetDate || getTodayDateIST();
  const autoDayType = getTreDayMode(effectiveDate);

  const loadLogs = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/tre/daily-quiz/generate', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load TRE logs');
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
      const payload: Record<string, string> = {};
      if (targetDate) payload.quizDate = targetDate;
      if (dayType !== 'AUTO') payload.dayType = dayType;

      const res = await fetch('/api/tre/daily-quiz/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok && res.status !== 202) {
        throw new Error(data.failureReason || data.error || 'Generation failed');
      }
      setMsg(`TRE Quiz ${data.quizDate} (${data.dayType}): ${data.status} (${data.totalQuestions || 0} Qs)`);
      await loadLogs();
    } catch (e: any) {
      setErr(e.message || 'Generation failed');
      await loadLogs();
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="glass-card tre-admin-mgr">
      <h2 className="tm-title">🔥 TRE Daily Quiz Generator (120 Qs / 120 Mins • Part A 40 + Part B 80)</h2>
      <p className="tm-desc">
        Generates the complete bilingual (Hindi &amp; English) BPSC TRE Merit Paper daily at 5:00 AM IST: <strong>Part A – GK, GS, Mathematics &amp; Current Affairs (40 Qs: Math 10, History 8, Geography 7, Science 8, CA 7)</strong> + <strong>Part B – Music (80 Qs)</strong> • Medium 40% / Mod–Diff 35% / Hard 25% • Simple clear English • 4-layer verification.
      </p>

      <div className="tm-controls">
        <input
          type="date"
          className="form-input tm-date"
          value={targetDate}
          onChange={(e) => setTargetDate(e.target.value)}
          aria-label="Target quiz date"
        />
        <select
          className="form-select tm-select"
          value={dayType}
          onChange={(e) => setDayType(e.target.value as 'AUTO' | TreDayType)}
          aria-label="Day type"
        >
          <option value="AUTO">Auto ({autoDayType === 'FULL_MERIT' ? 'Full Merit 120 Qs (40 GS + 80 Music)' : autoDayType === 'MUSIC' ? 'Music 80 Qs' : 'General 80 Qs'})</option>
          <option value="FULL_MERIT">Force Full Merit (40 GS + 80 Music)</option>
          <option value="MUSIC">Force Legacy Music (80 Qs)</option>
          <option value="GENERAL">Force Legacy General (80 Qs)</option>
        </select>
        <button type="button" className="btn btn-primary tm-btn" disabled={isGenerating} onClick={triggerGenerate}>
          {isGenerating ? 'Generating Bilingual Qs...' : '⚡ Generate / Resume TRE Quiz'}
        </button>
        <button type="button" className="btn btn-secondary tm-btn" onClick={loadLogs}>
          ↻ Refresh
        </button>
      </div>

      {msg && <div className="tm-alert ok">✅ {msg}</div>}
      {err && <div className="tm-alert err">⚠️ {err}</div>}

      {isLoading ? (
        <p className="tm-empty">Loading generation history...</p>
      ) : quizzes.length === 0 ? (
        <p className="tm-empty">No 80-question bilingual TRE Daily Quizzes generated yet.</p>
      ) : (
        <div className="tm-list">
          {quizzes.map((q) => (
            <div key={q.id} className="tm-log">
              <div className="tm-log-top">
                <strong>{q.title}</strong>
                <div className="tm-badges">
                  {q.dayType && <span className="tm-type">{q.dayType}</span>}
                  <span className={`tm-status st-${q.status.toLowerCase()}`}>{q.status}</span>
                </div>
              </div>
              <div className="tm-chips">
                <span>Validated: <strong>{q.progressValidated || 0}/{q.totalQuestions}</strong></span>
                <span>2-Pass Verified: <strong>{q.generationStats?.twoPassVerifiedCount ?? (q.status === 'PUBLISHED' ? q.totalQuestions : 0)}/{q.totalQuestions}</strong></span>
                <span>Pass-2 Fixes: <strong>{q.generationStats?.pass2FixesApplied ?? 0}</strong></span>
                <span>Dedup rejected: <strong>{q.generationStats?.duplicatesRejected ?? 0}</strong></span>
                <span>Invalid rejected: <strong>{q.generationStats?.invalidRejected ?? 0}</strong></span>
                <span>Embedding Dedup: <strong>{q.generationStats?.embeddingDedupActive ? 'ON' : 'OFF'}</strong></span>
              </div>
              {q.failureReason && <div className="tm-fail">Failure reason: {q.failureReason}</div>}
            </div>
          ))}
        </div>
      )}

      <style jsx>{`
        .tre-admin-mgr { padding: 1.75rem; }
        .tre-admin-mgr:hover { transform: none; }
        .tm-title { font-size: 1.35rem; font-weight: 800; margin-bottom: 0.4rem; line-height: 1.3; }
        .tm-desc { font-size: 0.9rem; color: var(--text-secondary); line-height: 1.55; margin-bottom: 1.25rem; }
        .tm-controls { display: flex; gap: 0.65rem; flex-wrap: wrap; align-items: center; margin-bottom: 1.25rem; }
        .tm-date { width: auto; min-width: 165px; }
        .tm-select { width: auto; min-width: 190px; }
        .tm-btn { white-space: normal; text-align: center; }
        .tm-alert { padding: 0.75rem 1rem; border-radius: 0.5rem; margin-bottom: 1rem; font-size: 0.88rem; }
        .tm-alert.ok { background: rgba(34, 197, 94, 0.14); color: #4ade80; border: 1px solid rgba(34, 197, 94, 0.3); }
        .tm-alert.err { background: rgba(239, 68, 68, 0.14); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.3); }
        .tm-empty { color: var(--text-muted); font-size: 0.9rem; }
        .tm-list { display: flex; flex-direction: column; gap: 0.75rem; }
        .tm-log { padding: 1rem 1.1rem; border-radius: 0.65rem; background: var(--bg-glass); border: 1px solid var(--border-subtle); }
        .tm-log-top { display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.55rem; }
        .tm-badges { display: flex; gap: 0.35rem; align-items: center; }
        .tm-type { font-size: 0.68rem; font-weight: 800; padding: 0.16rem 0.5rem; border-radius: 999px; background: rgba(139, 92, 246, 0.18); color: #c084fc; }
        .tm-status { font-size: 0.68rem; font-weight: 800; padding: 0.16rem 0.55rem; border-radius: 999px; }
        .st-published { background: rgba(34, 197, 94, 0.18); color: #4ade80; }
        .st-failed { background: rgba(239, 68, 68, 0.18); color: #f87171; }
        .st-generating { background: rgba(245, 158, 11, 0.18); color: #fbbf24; }
        .tm-chips { display: flex; flex-wrap: wrap; gap: 0.45rem; }
        .tm-chips span { font-size: 0.76rem; color: var(--text-secondary); background: var(--bg-card); border: 1px solid var(--border-subtle); padding: 0.22rem 0.5rem; border-radius: 0.4rem; }
        .tm-chips strong { color: var(--text-primary); }
        .tm-fail { font-size: 0.8rem; color: #f87171; margin-top: 0.45rem; }

        @media (max-width: 640px) {
          .tre-admin-mgr { padding: 1.15rem; }
          .tm-title { font-size: 1.12rem; }
          .tm-controls { flex-direction: column; align-items: stretch; gap: 0.55rem; }
          .tm-date, .tm-select, .tm-btn { width: 100%; min-width: 0; }
          .tm-log { padding: 0.85rem; }
        }
      `}</style>
    </div>
  );
}
