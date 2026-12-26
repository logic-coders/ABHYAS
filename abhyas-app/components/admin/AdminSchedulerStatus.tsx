'use client';

import { useState, useEffect } from 'react';

interface ScheduleEntry {
  key: string;
  label: string;
  examCode: string;
  paperCode: string;
  scheduleName: string;
  enabled: boolean;
  cron: string;
  timezone: string;
}

interface ScheduledRunEntry {
  executionId: string;
  examCode: string;
  paperCode?: string;
  quizDate: string;
  status: string;
  startedAt: string;
  totalQuestions?: number;
  error?: string | null;
}

export default function AdminSchedulerStatus() {
  const [schedules, setSchedules] = useState<ScheduleEntry[]>([]);
  const [recentRuns, setRecentRuns] = useState<ScheduledRunEntry[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/admin/schedules', { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        setSchedules(data.schedules || []);
        setRecentRuns(data.recentRuns || []);
      } catch {
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  if (!loaded || schedules.length === 0) return null;

  return (
    <div className="sched-card">
      <div className="sched-head">
        <div>
          <strong className="sched-title">⏰ Auto-Generation Scheduler</strong>
          <p className="sched-sub">Runs automatically every day at <strong>5:00 AM IST</strong> via Vercel Schedules (zero manual trigger needed).</p>
        </div>
        <span className="sched-cron-badge">0 5 * * * • IST</span>
      </div>

      <div className="sched-grid">
        {schedules.map((s) => {
          const lastRun = recentRuns.find(
            (r) =>
              r.examCode === s.examCode &&
              (r.paperCode || 'DEFAULT') === (s.paperCode || 'DEFAULT')
          );
          return (
            <div key={s.key || s.scheduleName} className={`sched-item ${s.enabled ? 'is-on' : 'is-off'}`}>
              <div className="si-top">
                <span className="si-exam">{s.label || s.examCode}</span>
                <span className={`si-pill ${s.enabled ? 'on' : 'off'}`}>
                  {s.enabled ? 'AUTO ON' : 'READY'}
                </span>
              </div>
              <span className="si-meta">
                {s.enabled
                  ? lastRun
                    ? `Last: ${lastRun.quizDate} (${lastRun.status})`
                    : 'Scheduled daily 5:00 AM IST'
                  : 'Activates on rollout'}
              </span>
            </div>
          );
        })}
      </div>

      <style jsx>{`
        .sched-card {
          background: var(--bg-card);
          border: 1px solid var(--border-subtle);
          border-radius: var(--radius-lg);
          padding: 1rem 1.15rem;
          margin-bottom: 1.5rem;
        }
        .sched-head {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 0.75rem;
          flex-wrap: wrap;
          margin-bottom: 0.85rem;
        }
        .sched-title {
          font-size: 0.94rem;
          font-weight: 800;
          color: var(--text-primary);
          display: block;
          margin-bottom: 0.15rem;
        }
        .sched-sub {
          font-size: 0.8rem;
          color: var(--text-secondary);
          line-height: 1.4;
          margin: 0;
        }
        .sched-cron-badge {
          font-size: 0.7rem;
          font-weight: 800;
          font-family: monospace;
          padding: 0.22rem 0.6rem;
          border-radius: 999px;
          background: rgba(59, 130, 246, 0.14);
          color: #60a5fa;
          border: 1px solid rgba(59, 130, 246, 0.3);
          white-space: nowrap;
        }
        .sched-grid {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 0.55rem;
        }
        .sched-item {
          padding: 0.6rem 0.7rem;
          border-radius: var(--radius-sm);
          background: var(--bg-glass);
          border: 1px solid var(--border-subtle);
          display: flex;
          flex-direction: column;
          gap: 0.25rem;
          min-width: 0;
        }
        .sched-item.is-on {
          border-color: rgba(34, 197, 94, 0.28);
        }
        .si-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 0.35rem;
        }
        .si-exam {
          font-size: 0.82rem;
          font-weight: 800;
          color: var(--text-primary);
        }
        .si-pill {
          font-size: 0.62rem;
          font-weight: 800;
          padding: 0.1rem 0.4rem;
          border-radius: 999px;
        }
        .si-pill.on {
          background: rgba(34, 197, 94, 0.16);
          color: #4ade80;
        }
        .si-pill.off {
          background: var(--bg-glass-strong);
          color: var(--text-muted);
        }
        .si-meta {
          font-size: 0.7rem;
          color: var(--text-muted);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        @media (max-width: 768px) {
          .sched-card {
            padding: 0.85rem;
            margin-bottom: 1.15rem;
          }
          .sched-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 0.45rem;
          }
          .si-meta {
            white-space: normal;
            line-height: 1.3;
          }
        }
      `}</style>
    </div>
  );
}
