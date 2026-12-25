'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { EXAM_CODES, EXAM_META, ExamCode } from '@/lib/types';
import { useAuth } from '@/lib/context/auth-context';

interface ExamSelectionModalProps {
  onSelected?: (examCode: ExamCode, dashboardPath: string) => void;
  initialExam?: ExamCode | null;
  dismissible?: boolean;
  onClose?: () => void;
  title?: string;
  subtitle?: string;
}

export default function ExamSelectionModal({
  onSelected,
  initialExam = null,
  dismissible = false,
  onClose,
  title = 'Select Your Target Examination',
  subtitle = 'Choose the examination you are preparing for. Your dashboard, syllabus, quizzes, streaks, and practice history stay strictly isolated per exam.',
}: ExamSelectionModalProps) {
  const router = useRouter();
  const { selectExam } = useAuth();
  const [selected, setSelected] = useState<ExamCode | null>(initialExam);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const handleConfirm = async () => {
    if (!selected) {
      setError('Please select an examination to continue.');
      return;
    }

    setError('');
    setIsSaving(true);
    const res = await selectExam(selected);
    setIsSaving(false);

    if (!res.success || !res.dashboardPath) {
      setError(res.error || 'Could not save examination selection.');
      return;
    }

    if (onSelected) {
      onSelected(selected, res.dashboardPath);
    } else {
      router.push(res.dashboardPath);
      router.refresh();
    }
  };

  return (
    <div className="exam-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="exam-modal-title">
      <div className="exam-modal-card">
        <div className="exam-modal-header">
          <div className="exam-modal-badge">🎯 PERSONALIZED WORKSPACE</div>
          <h2 id="exam-modal-title" className="exam-modal-title">{title}</h2>
          <p className="exam-modal-subtitle">{subtitle}</p>
        </div>

        {error && <div className="exam-modal-error">⚠️ {error}</div>}

        <div className="exam-grid">
          {EXAM_CODES.map((code) => {
            const meta = EXAM_META[code];
            const isSelected = selected === code;
            return (
              <button
                key={code}
                type="button"
                className={`exam-option-card ${isSelected ? 'selected' : ''}`}
                style={{ '--exam-accent': meta.accentColor } as React.CSSProperties}
                onClick={() => {
                  setSelected(code);
                  setError('');
                }}
              >
                <div className="exam-option-top">
                  <span className="exam-option-icon">{meta.icon}</span>
                  <span className={`exam-option-status ${meta.status === 'ACTIVE' ? 'active' : 'soon'}`}>
                    {meta.status === 'ACTIVE' ? 'Active' : 'Coming Soon'}
                  </span>
                </div>
                <div className="exam-option-name">{meta.name}</div>
                <div className="exam-option-full">{meta.fullName}</div>
                <p className="exam-option-desc">{meta.description}</p>
                {isSelected && <div className="exam-selected-check">✓ Selected</div>}
              </button>
            );
          })}
        </div>

        <div className="exam-modal-actions">
          {dismissible && onClose && (
            <button type="button" className="btn btn-ghost" onClick={onClose} disabled={isSaving}>
              Cancel
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary btn-lg exam-confirm-btn"
            onClick={handleConfirm}
            disabled={!selected || isSaving}
          >
            {isSaving ? (
              <>
                <span className="spinner" /> Saving Selection...
              </>
            ) : selected ? (
              `Continue to ${EXAM_META[selected].name} Dashboard →`
            ) : (
              'Select an Examination'
            )}
          </button>
        </div>
      </div>

      <style jsx>{`
        .exam-modal-overlay {
          position: fixed;
          inset: 0;
          z-index: 1200;
          background: rgba(5, 7, 15, 0.86);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 1.25rem;
          overflow-y: auto;
        }

        .exam-modal-card {
          width: 100%;
          max-width: 760px;
          background: var(--modal-bg);
          border: 1px solid var(--border-medium);
          border-radius: var(--radius-xl);
          padding: 2rem;
          box-shadow: var(--shadow-lg);
          animation: scaleIn 0.25s ease;
        }

        .exam-modal-header {
          text-align: center;
          margin-bottom: 1.75rem;
        }

        .exam-modal-badge {
          display: inline-block;
          font-size: 0.72rem;
          font-weight: 800;
          letter-spacing: 0.08em;
          color: #60a5fa;
          background: rgba(59, 130, 246, 0.14);
          border: 1px solid rgba(59, 130, 246, 0.3);
          padding: 0.25rem 0.75rem;
          border-radius: var(--radius-full);
          margin-bottom: 0.75rem;
        }

        .exam-modal-title {
          font-size: 1.65rem;
          font-weight: 800;
          color: var(--text-primary);
          letter-spacing: -0.02em;
          margin-bottom: 0.5rem;
        }

        .exam-modal-subtitle {
          font-size: 0.92rem;
          color: var(--text-secondary);
          max-width: 560px;
          margin: 0 auto;
          line-height: 1.5;
        }

        .exam-modal-error {
          padding: 0.75rem 1rem;
          border-radius: var(--radius-md);
          background: var(--color-incorrect-bg);
          color: var(--color-incorrect);
          border: 1px solid rgba(239, 68, 68, 0.3);
          margin-bottom: 1.25rem;
          font-size: 0.88rem;
          text-align: center;
        }

        .exam-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 1rem;
          margin-bottom: 1.75rem;
        }

        .exam-option-card {
          position: relative;
          text-align: left;
          background: var(--bg-glass);
          border: 1.5px solid var(--border-subtle);
          border-radius: var(--radius-lg);
          padding: 1.25rem;
          cursor: pointer;
          transition: all 0.2s ease;
          font-family: inherit;
          color: var(--text-primary);
          display: flex;
          flex-direction: column;
          gap: 0.35rem;
        }

        .exam-option-card:hover {
          border-color: var(--exam-accent);
          background: var(--bg-card-hover);
          transform: translateY(-2px);
        }

        .exam-option-card.selected {
          border-color: var(--exam-accent);
          background: color-mix(in srgb, var(--exam-accent) 12%, transparent);
          box-shadow: 0 0 0 2px color-mix(in srgb, var(--exam-accent) 35%, transparent);
        }

        .exam-option-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 0.35rem;
        }

        .exam-option-icon {
          font-size: 1.75rem;
        }

        .exam-option-status {
          font-size: 0.68rem;
          font-weight: 800;
          letter-spacing: 0.05em;
          text-transform: uppercase;
          padding: 0.2rem 0.55rem;
          border-radius: var(--radius-full);
        }

        .exam-option-status.active {
          color: #22c55e;
          background: rgba(34, 197, 94, 0.14);
          border: 1px solid rgba(34, 197, 94, 0.3);
        }

        .exam-option-status.soon {
          color: #f59e0b;
          background: rgba(245, 158, 11, 0.14);
          border: 1px solid rgba(245, 158, 11, 0.3);
        }

        .exam-option-name {
          font-size: 1.25rem;
          font-weight: 800;
          color: var(--text-primary);
        }

        .exam-option-full {
          font-size: 0.82rem;
          font-weight: 700;
          color: var(--exam-accent);
        }

        .exam-option-desc {
          font-size: 0.82rem;
          color: var(--text-secondary);
          line-height: 1.45;
          margin-top: 0.2rem;
        }

        .exam-selected-check {
          margin-top: 0.5rem;
          font-size: 0.78rem;
          font-weight: 800;
          color: var(--exam-accent);
        }

        .exam-modal-actions {
          display: flex;
          justify-content: flex-end;
          gap: 0.75rem;
          align-items: center;
        }

        .exam-confirm-btn {
          min-width: 240px;
        }

        @media (max-width: 640px) {
          .exam-modal-card {
            padding: 1.35rem;
          }
          .exam-grid {
            grid-template-columns: 1fr;
          }
          .exam-modal-actions {
            flex-direction: column-reverse;
            width: 100%;
          }
          .exam-confirm-btn {
            width: 100%;
          }
        }
      `}</style>
    </div>
  );
}
