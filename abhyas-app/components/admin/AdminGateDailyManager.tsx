'use client';

import { useState, useEffect } from 'react';

interface GateQuizLog {
  id: string;
  quizDate: string;
  title: string;
  status: 'GENERATING' | 'PUBLISHED' | 'FAILED';
  totalQuestions: number;
  durationMinutes: number;
  progressValidated?: number;
  failureReason?: string | null;
  publishedAt?: string | null;
  generationStats?: {
    duplicatesRejected?: number;
    invalidRejected?: number;
    replacementsGenerated?: number;
    embeddingDedupActive?: boolean;
    twoPassVerifiedCount?: number;
    pass2FixesApplied?: number;
    provider?: string;
    byType?: Record<string, number>;
    byDifficulty?: Record<string, number>;
  };
}

export default function AdminGateDailyManager() {
  const [quizzes, setQuizzes] = useState<GateQuizLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [targetDate, setTargetDate] = useState('');
  const [msg, setMsg] = useState<string>('');
  const [err, setErr] = useState<string>('');

  const loadLogs = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/gate/daily-quiz/generate', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load logs');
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

  const triggerGenerate = async () => {
    setErr('');
    setMsg('');
    setIsGenerating(true);
    try {
      const res = await fetch('/api/gate/daily-quiz/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(targetDate ? { quizDate: targetDate } : {}),
      });
      const data = await res.json();
      if (!res.ok && res.status !== 202) {
        throw new Error(data.failureReason || data.error || 'Generation failed');
      }
      setMsg(`Quiz ${data.quizDate}: ${data.status} (${data.totalQuestions || data.progressValidated || 0}/80 Qs)`);
      await loadLogs();
    } catch (e: any) {
      setErr(e.message || 'Generation failed');
      await loadLogs();
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="glass-card gate-manager">
      <h2 className="gm-title">
        💻 GATE CS/IT Daily Quiz Generator (80 Qs / 80 Mins)
      </h2>
      <p className="gm-desc">
        Generates 80 non-repeating GATE CS/IT questions (64 MCQ + 16 NAT) across all 11 subjects with exact, numeric-skeleton, lexical, and Gemini semantic-embedding deduplication.
      </p>

      <div className="gm-controls">
        <input
          type="date"
          className="form-input gm-date"
          value={targetDate}
          onChange={(e) => setTargetDate(e.target.value)}
          aria-label="Target quiz date"
        />
        <button
          type="button"
          className="btn btn-primary gm-btn-gen"
          disabled={isGenerating}
          onClick={triggerGenerate}
        >
          {isGenerating ? 'Generating 80 Unique GATE Qs...' : '⚡ Generate / Retry GATE Daily Quiz'}
        </button>
        <button type="button" className="btn btn-secondary gm-btn-refresh" onClick={loadLogs}>
          ↻ Refresh Logs
        </button>
      </div>

      {msg && <div className="gm-alert gm-alert-ok">✅ {msg}</div>}
      {err && <div className="gm-alert gm-alert-err">⚠️ {err}</div>}

      {isLoading ? (
        <p className="gm-empty">Loading generation history...</p>
      ) : quizzes.length === 0 ? (
        <p className="gm-empty">No GATE Daily Quizzes generated yet.</p>
      ) : (
        <div className="gm-list">
          {quizzes.map((q) => (
            <div key={q.id} className="gm-log-card">
              <div className="gm-log-top">
                <strong className="gm-log-title">{q.title}</strong>
                <span className={`gm-status gm-status-${q.status.toLowerCase()}`}>
                  {q.status}
                </span>
              </div>
              <div className="gm-chips">
                <span className="gm-chip">
                  Validated: <strong>{q.progressValidated || 0}/{q.totalQuestions}</strong>
                </span>
                <span className="gm-chip">
                  2-Pass Verified: <strong>{q.generationStats?.twoPassVerifiedCount ?? (q.status === 'PUBLISHED' ? q.totalQuestions : 0)}/{q.totalQuestions}</strong>
                </span>
                <span className="gm-chip">
                  Dedup rejected: <strong>{q.generationStats?.duplicatesRejected ?? 0}</strong>
                </span>
                <span className="gm-chip">
                  Invalid rejected: <strong>{q.generationStats?.invalidRejected ?? 0}</strong>
                </span>
                <span className="gm-chip">
                  Replacements: <strong>{q.generationStats?.replacementsGenerated ?? 0}</strong>
                </span>
                <span className="gm-chip">
                  Embedding Dedup: <strong>{q.generationStats?.embeddingDedupActive ? 'ON' : 'OFF'}</strong>
                </span>
              </div>
              {q.failureReason && (
                <div className="gm-fail-reason">
                  Failure reason: {q.failureReason}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <style jsx>{`
        .gate-manager {
          padding: 1.75rem;
        }

        .gate-manager:hover {
          transform: none;
        }

        .gm-title {
          font-size: 1.35rem;
          font-weight: 800;
          color: var(--text-primary);
          margin-bottom: 0.4rem;
          line-height: 1.3;
        }

        .gm-desc {
          font-size: 0.9rem;
          color: var(--text-secondary);
          line-height: 1.55;
          margin-bottom: 1.25rem;
        }

        .gm-controls {
          display: flex;
          gap: 0.75rem;
          flex-wrap: wrap;
          align-items: center;
          margin-bottom: 1.25rem;
        }

        .gm-date {
          width: auto;
          min-width: 170px;
          max-width: 100%;
        }

        .gm-btn-gen,
        .gm-btn-refresh {
          white-space: normal;
          text-align: center;
        }

        .gm-alert {
          padding: 0.75rem 1rem;
          border-radius: 0.5rem;
          margin-bottom: 1rem;
          font-size: 0.88rem;
          line-height: 1.45;
        }

        .gm-alert-ok {
          background: rgba(34, 197, 94, 0.14);
          color: #4ade80;
          border: 1px solid rgba(34, 197, 94, 0.3);
        }

        .gm-alert-err {
          background: rgba(239, 68, 68, 0.14);
          color: #f87171;
          border: 1px solid rgba(239, 68, 68, 0.3);
        }

        .gm-empty {
          color: var(--text-muted);
          font-size: 0.9rem;
        }

        .gm-list {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }

        .gm-log-card {
          padding: 1rem 1.1rem;
          border-radius: 0.65rem;
          background: var(--bg-glass);
          border: 1px solid var(--border-subtle);
        }

        .gm-log-top {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          flex-wrap: wrap;
          gap: 0.5rem;
          margin-bottom: 0.6rem;
        }

        .gm-log-title {
          font-size: 0.96rem;
          color: var(--text-primary);
          line-height: 1.35;
        }

        .gm-status {
          font-size: 0.7rem;
          font-weight: 800;
          padding: 0.18rem 0.6rem;
          border-radius: 999px;
          letter-spacing: 0.04em;
          flex-shrink: 0;
        }

        .gm-status-published {
          background: rgba(34, 197, 94, 0.18);
          color: #4ade80;
        }

        .gm-status-failed {
          background: rgba(239, 68, 68, 0.18);
          color: #f87171;
        }

        .gm-status-generating {
          background: rgba(245, 158, 11, 0.18);
          color: #fbbf24;
        }

        .gm-chips {
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
        }

        .gm-chip {
          font-size: 0.77rem;
          color: var(--text-secondary);
          background: var(--bg-card);
          border: 1px solid var(--border-subtle);
          padding: 0.25rem 0.55rem;
          border-radius: 0.4rem;
        }

        .gm-chip strong {
          color: var(--text-primary);
        }

        .gm-fail-reason {
          font-size: 0.8rem;
          color: #f87171;
          margin-top: 0.5rem;
          line-height: 1.4;
        }

        @media (max-width: 640px) {
          .gate-manager {
            padding: 1.15rem;
          }

          .gm-title {
            font-size: 1.12rem;
          }

          .gm-desc {
            font-size: 0.84rem;
            margin-bottom: 1rem;
          }

          .gm-controls {
            flex-direction: column;
            align-items: stretch;
            gap: 0.6rem;
          }

          .gm-date,
          .gm-btn-gen,
          .gm-btn-refresh {
            width: 100%;
            min-width: 0;
          }

          .gm-log-card {
            padding: 0.85rem;
          }

          .gm-log-title {
            font-size: 0.9rem;
          }

          .gm-chips {
            gap: 0.35rem;
          }

          .gm-chip {
            font-size: 0.72rem;
            padding: 0.2rem 0.45rem;
          }
        }
      `}</style>
    </div>
  );
}
