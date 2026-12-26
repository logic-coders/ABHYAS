'use client';

import { useState, useEffect } from 'react';
import { SebiPaperCode, SEBI_PAPER_META } from '@/lib/types';

interface SebiQuizLog {
  id: string;
  quizDate: string;
  paperCode: SebiPaperCode | string;
  title: string;
  status: 'GENERATING' | 'PUBLISHED' | 'FAILED';
  totalQuestions: number;
  durationMinutes: number;
  progressValidated?: number;
  failureReason?: string | null;
  publishedAt?: string | null;
  curriculumMeta?: {
    weekNumber?: number;
    dayNumber?: number;
    stageLabel?: string;
    focusTopics?: string[];
  };
  generationStats?: {
    duplicatesRejected?: number;
    invalidRejected?: number;
    replacementsGenerated?: number;
    embeddingDedupActive?: boolean;
    twoPassVerifiedCount?: number;
    pass2FixesApplied?: number;
    nonItRejected?: number;
  };
}

export default function AdminSebiDailyManager() {
  const [quizzes, setQuizzes] = useState<SebiQuizLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [generatingPaper, setGeneratingPaper] = useState<SebiPaperCode | null>(null);
  const [paperFilter, setPaperFilter] = useState<'ALL' | SebiPaperCode>('ALL');
  const [targetDate, setTargetDate] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadLogs = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/sebi/daily-quiz/generate', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load SEBI IT logs');
      setQuizzes(data.quizzes || []);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  const triggerGenerate = async (paperCode: SebiPaperCode) => {
    setErr('');
    setMsg('');
    setGeneratingPaper(paperCode);
    const meta = SEBI_PAPER_META[paperCode];
    try {
      const res = await fetch('/api/sebi/daily-quiz/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paperCode,
          ...(targetDate ? { quizDate: targetDate } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok && res.status !== 202) {
        throw new Error(data.failureReason || data.error || 'Generation failed');
      }
      setMsg(
        `${meta.shortLabel} (${data.quizDate}): ${data.status} (${data.totalQuestions || data.progressValidated || 0}/${meta.totalQuestions})`
      );
      await loadLogs();
    } catch (e: any) {
      setErr(e.message || 'Generation failed');
      await loadLogs();
    } finally {
      setGeneratingPaper(null);
    }
  };

  const visibleQuizzes =
    paperFilter === 'ALL' ? quizzes : quizzes.filter((q) => q.paperCode === paperFilter);

  return (
    <div className="glass-card sebi-manager">
      <div className="sm-head">
        <div>
          <h2 className="sm-title">🏛️ SEBI Grade A – IT Technical Paper 2 Generator</h2>
          <p className="sm-desc">
            Generates strictly IT Paper 2 objective MCQs with zero non-IT or descriptive content (no GA, English, Quant, Reasoning, or Essay).
            Phase I (50 A–E MCQs, 40m, +2.0/−0.5) and Phase II (100 A–E MCQs, 180m, +1.0/−0.25 — DSA, Java/C++ output, debugging, OOP &amp; strings) maintain separate banks,
            dedup pools, and March 2027 roadmaps.
          </p>
        </div>
        <span className="sm-scope-pill">IT PAPER 2 ONLY</span>
      </div>

      <div className="sm-controls">
        <input
          type="date"
          className="form-input sm-date"
          value={targetDate}
          onChange={(e) => setTargetDate(e.target.value)}
          aria-label="Target SEBI quiz date"
        />
        <button
          type="button"
          className="btn btn-primary sm-btn"
          disabled={generatingPaper !== null}
          onClick={() => triggerGenerate('SEBI_P1_P2')}
        >
          {generatingPaper === 'SEBI_P1_P2'
            ? 'Generating Phase I (50 MCQs)...'
            : '⚡ Generate Phase I IT (50 Qs)'}
        </button>
        <button
          type="button"
          className="btn sm-btn sm-btn-p2"
          disabled={generatingPaper !== null}
          onClick={() => triggerGenerate('SEBI_P2_P2')}
        >
          {generatingPaper === 'SEBI_P2_P2'
            ? 'Generating Phase II (100 MCQs)...'
            : '⚡ Generate Phase II IT (100 Qs)'}
        </button>
        <button type="button" className="btn btn-secondary sm-btn" onClick={loadLogs}>
          ↻ Refresh
        </button>
      </div>

      <div className="sm-filter-row">
        <label htmlFor="sebi-paper-filter" className="sm-filter-label">
          Paper Filter:
        </label>
        <select
          id="sebi-paper-filter"
          className="form-input sm-select"
          value={paperFilter}
          onChange={(e) => setPaperFilter(e.target.value as 'ALL' | SebiPaperCode)}
        >
          <option value="ALL">All IT Papers (Phase I &amp; Phase II)</option>
          <option value="SEBI_P1_P2">Phase I – Paper 2 (50 A–E MCQs)</option>
          <option value="SEBI_P2_P2">Phase II – Paper 2 (100 A–E MCQs)</option>
        </select>
      </div>

      {msg && <div className="sm-alert sm-alert-ok">✅ {msg}</div>}
      {err && <div className="sm-alert sm-alert-err">⚠️ {err}</div>}

      {isLoading ? (
        <p className="sm-empty">Loading SEBI IT generation history...</p>
      ) : visibleQuizzes.length === 0 ? (
        <p className="sm-empty">No SEBI IT Daily Quizzes generated yet for this filter.</p>
      ) : (
        <div className="sm-list">
          {visibleQuizzes.map((q) => {
            const isP2 = q.paperCode === 'SEBI_P2_P2';
            const unitLabel = 'MCQs';
            return (
              <div key={q.id} className={`sm-log-card ${isP2 ? 'is-p2' : 'is-p1'}`}>
                <div className="sm-log-top">
                  <div className="sm-log-title-wrap">
                    <span className={`sm-paper-tag ${isP2 ? 'p2' : 'p1'}`}>
                      {isP2 ? 'PHASE II • 100 MCQ' : 'PHASE I • 50 MCQ'}
                    </span>
                    <strong className="sm-log-title">{q.title}</strong>
                  </div>
                  <span className={`sm-status sm-status-${q.status.toLowerCase()}`}>
                    {q.status}
                  </span>
                </div>

                {q.curriculumMeta?.stageLabel && (
                  <p className="sm-road">
                    Roadmap: Day {q.curriculumMeta.dayNumber ?? '—'} • Week {q.curriculumMeta.weekNumber ?? '—'} •{' '}
                    <strong>{q.curriculumMeta.stageLabel}</strong>
                    {q.curriculumMeta.focusTopics && q.curriculumMeta.focusTopics.length > 0
                      ? ` (${q.curriculumMeta.focusTopics.slice(0, 3).join(', ')})`
                      : ''}
                  </p>
                )}

                <div className="sm-chips">
                  <span className="sm-chip">
                    Validated: <strong>{q.progressValidated || 0}/{q.totalQuestions}</strong> {unitLabel}
                  </span>
                  <span className="sm-chip">
                    2-Pass Verified:{' '}
                    <strong>
                      {q.generationStats?.twoPassVerifiedCount ??
                        (q.status === 'PUBLISHED' ? q.totalQuestions : 0)}
                      /{q.totalQuestions}
                    </strong>
                  </span>
                  <span className="sm-chip">
                    Dedup rejected: <strong>{q.generationStats?.duplicatesRejected ?? 0}</strong>
                  </span>
                  <span className="sm-chip">
                    Invalid rejected: <strong>{q.generationStats?.invalidRejected ?? 0}</strong>
                  </span>
                  <span className="sm-chip">
                    Replacements: <strong>{q.generationStats?.replacementsGenerated ?? 0}</strong>
                  </span>
                  <span className="sm-chip">
                    Embedding Dedup: <strong>{q.generationStats?.embeddingDedupActive ? 'ON' : 'OFF'}</strong>
                  </span>
                </div>
                {q.failureReason && <div className="sm-fail-reason">Failure reason: {q.failureReason}</div>}
              </div>
            );
          })}
        </div>
      )}

      <style jsx>{`
        .sebi-manager {
          padding: 1.75rem;
        }
        .sebi-manager:hover {
          transform: none;
        }
        .sm-head {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 0.75rem;
          flex-wrap: wrap;
          margin-bottom: 1rem;
        }
        .sm-title {
          font-size: 1.32rem;
          font-weight: 800;
          color: var(--text-primary);
          margin-bottom: 0.35rem;
          line-height: 1.3;
        }
        .sm-desc {
          font-size: 0.88rem;
          color: var(--text-secondary);
          line-height: 1.55;
          max-width: 780px;
          margin: 0;
        }
        .sm-scope-pill {
          font-size: 0.68rem;
          font-weight: 800;
          letter-spacing: 0.06em;
          padding: 0.25rem 0.65rem;
          border-radius: 999px;
          background: rgba(16, 185, 129, 0.14);
          color: #34d399;
          border: 1px solid rgba(16, 185, 129, 0.35);
          white-space: nowrap;
        }
        .sm-controls {
          display: flex;
          gap: 0.65rem;
          flex-wrap: wrap;
          align-items: center;
          margin-bottom: 0.9rem;
        }
        .sm-date {
          width: auto;
          min-width: 165px;
          max-width: 100%;
        }
        .sm-btn {
          white-space: normal;
          text-align: center;
        }
        .sm-btn-p2 {
          background: linear-gradient(135deg, #7c3aed, #6366f1);
          color: #fff;
          border: none;
        }
        .sm-btn-p2:disabled {
          opacity: 0.6;
        }
        .sm-filter-row {
          display: flex;
          align-items: center;
          gap: 0.6rem;
          flex-wrap: wrap;
          margin-bottom: 1.15rem;
        }
        .sm-filter-label {
          font-size: 0.82rem;
          font-weight: 700;
          color: var(--text-secondary);
        }
        .sm-select {
          width: auto;
          min-width: 240px;
          max-width: 100%;
        }
        .sm-alert {
          padding: 0.75rem 1rem;
          border-radius: 0.5rem;
          margin-bottom: 1rem;
          font-size: 0.88rem;
          line-height: 1.45;
        }
        .sm-alert-ok {
          background: rgba(34, 197, 94, 0.14);
          color: #4ade80;
          border: 1px solid rgba(34, 197, 94, 0.3);
        }
        .sm-alert-err {
          background: rgba(239, 68, 68, 0.14);
          color: #f87171;
          border: 1px solid rgba(239, 68, 68, 0.3);
        }
        .sm-empty {
          color: var(--text-muted);
          font-size: 0.9rem;
        }
        .sm-list {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }
        .sm-log-card {
          padding: 1rem 1.1rem;
          border-radius: 0.65rem;
          background: var(--bg-glass);
          border: 1px solid var(--border-subtle);
        }
        .sm-log-card.is-p1 {
          border-left: 3px solid #10b981;
        }
        .sm-log-card.is-p2 {
          border-left: 3px solid #8b5cf6;
        }
        .sm-log-top {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          flex-wrap: wrap;
          gap: 0.5rem;
          margin-bottom: 0.45rem;
        }
        .sm-log-title-wrap {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 0.45rem;
        }
        .sm-paper-tag {
          font-size: 0.64rem;
          font-weight: 800;
          padding: 0.14rem 0.48rem;
          border-radius: 999px;
          letter-spacing: 0.04em;
        }
        .sm-paper-tag.p1 {
          background: rgba(16, 185, 129, 0.16);
          color: #34d399;
        }
        .sm-paper-tag.p2 {
          background: rgba(139, 92, 246, 0.18);
          color: #c4b5fd;
        }
        .sm-log-title {
          font-size: 0.94rem;
          color: var(--text-primary);
          line-height: 1.35;
        }
        .sm-road {
          font-size: 0.79rem;
          color: var(--text-secondary);
          margin: 0 0 0.55rem 0;
          line-height: 1.4;
        }
        .sm-status {
          font-size: 0.7rem;
          font-weight: 800;
          padding: 0.18rem 0.6rem;
          border-radius: 999px;
          letter-spacing: 0.04em;
          flex-shrink: 0;
        }
        .sm-status-published {
          background: rgba(34, 197, 94, 0.18);
          color: #4ade80;
        }
        .sm-status-failed {
          background: rgba(239, 68, 68, 0.18);
          color: #f87171;
        }
        .sm-status-generating {
          background: rgba(245, 158, 11, 0.18);
          color: #fbbf24;
        }
        .sm-chips {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
        }
        .sm-chip {
          font-size: 0.76rem;
          color: var(--text-secondary);
          background: var(--bg-card);
          border: 1px solid var(--border-subtle);
          padding: 0.25rem 0.55rem;
          border-radius: 0.4rem;
        }
        .sm-chip strong {
          color: var(--text-primary);
        }
        .sm-fail-reason {
          font-size: 0.8rem;
          color: #f87171;
          margin-top: 0.5rem;
          line-height: 1.4;
        }

        @media (max-width: 640px) {
          .sebi-manager {
            padding: 1.15rem;
          }
          .sm-title {
            font-size: 1.1rem;
          }
          .sm-desc {
            font-size: 0.82rem;
          }
          .sm-controls {
            flex-direction: column;
            align-items: stretch;
          }
          .sm-date,
          .sm-btn,
          .sm-select {
            width: 100%;
            min-width: 0;
          }
          .sm-filter-row {
            flex-direction: column;
            align-items: stretch;
            gap: 0.35rem;
          }
          .sm-log-card {
            padding: 0.85rem;
          }
          .sm-chip {
            font-size: 0.72rem;
            padding: 0.2rem 0.45rem;
          }
        }
      `}</style>
    </div>
  );
}
