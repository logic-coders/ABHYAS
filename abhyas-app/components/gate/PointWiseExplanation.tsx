'use client';

import { splitExplanationToPoints, formatReadableMath } from '@/lib/utils/math-format';

interface PointWiseExplanationProps {
  explanation: string;
  explanationHi?: string;
  correctAnswer?: string;
  natRange?: { min: number; max: number } | null;
  questionType?: 'MCQ' | 'NAT';
  feedback?: {
    selectedAnswer: string;
    isCorrect: boolean;
    markedSolved?: boolean;
  } | null;
}

function renderWithInlineCode(text: string) {
  const parts = String(text || '').split(/(`[^`\n]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={i} className="pw-inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

export default function PointWiseExplanation({
  explanation,
  explanationHi,
  correctAnswer,
  natRange,
  questionType,
  feedback,
}: PointWiseExplanationProps) {
  const points = splitExplanationToPoints(explanation);
  const pointsHi = explanationHi ? splitExplanationToPoints(explanationHi) : [];

  return (
    <div className={`pw-exp-wrap ${feedback ? (feedback.isCorrect ? 'is-ok' : 'is-bad') : ''}`}>
      {/* Feedback or Answer Header */}
      <div className="pw-header">
        <div className="pw-header-left">
          <span className="pw-icon">💡</span>
          <span className="pw-title">Point-Wise Explanation</span>
        </div>
        {feedback ? (
          <span className={`pw-status ${feedback.isCorrect ? 'ok' : 'bad'}`}>
            {feedback.isCorrect
              ? `✅ Correct${feedback.markedSolved ? ' • Moved to Solved' : ''}`
              : `❌ Incorrect (You: ${feedback.selectedAnswer})`}
          </span>
        ) : correctAnswer ? (
          <span className="pw-ans-pill">
            Official Answer: {formatReadableMath(correctAnswer)}
            {questionType === 'NAT' && natRange ? ` (range: ${natRange.min} – ${natRange.max})` : ''}
          </span>
        ) : null}
      </div>

      {/* Point-by-point list */}
      <ul className="pw-list">
        {points.length > 0 ? (
          points.map((pt, idx) => (
            <li key={idx} className="pw-point">
              <span className="pw-bullet">{idx + 1}</span>
              <div className="pw-body">
                {pt.label && <strong className="pw-step-label">{pt.label}:</strong>}{' '}
                <span>{renderWithInlineCode(pt.content)}</span>
              </div>
            </li>
          ))
        ) : (
          <li className="pw-point">
            <span className="pw-bullet">1</span>
            <div className="pw-body">{formatReadableMath(explanation || 'No explanation provided.')}</div>
          </li>
        )}
      </ul>

      {/* Hindi Point-by-point list (when bilingual) */}
      {pointsHi.length > 0 && (
        <div className="pw-hi-section">
          <div className="pw-hi-label">हिन्दी व्याख्या</div>
          <ul className="pw-list">
            {pointsHi.map((pt, idx) => (
              <li key={idx} className="pw-point pw-point-hi">
                <span className="pw-bullet pw-bullet-hi">{idx + 1}</span>
                <div className="pw-body">
                  {pt.label && <strong className="pw-step-label">{pt.label}:</strong>}{' '}
                  <span>{pt.content}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Final Answer Takeaway */}
      {correctAnswer && (
        <div className="pw-final">
          <span className="pw-final-check">✓</span>
          <span>
            Final Answer: <strong>{formatReadableMath(correctAnswer)}</strong>
            {questionType === 'NAT' && natRange ? ` (accepted tolerance: ${natRange.min} to ${natRange.max})` : ''}
          </span>
        </div>
      )}

      <style jsx>{`
        .pw-exp-wrap {
          margin-top: 1rem;
          padding: 1rem 1.15rem;
          border-radius: var(--radius-md);
          background: rgba(16, 185, 129, 0.06);
          border: 1px solid rgba(16, 185, 129, 0.25);
          border-left: 4px solid #10b981;
        }
        .pw-exp-wrap.is-bad {
          background: rgba(239, 68, 68, 0.06);
          border-color: rgba(239, 68, 68, 0.25);
          border-left-color: #ef4444;
        }
        .pw-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 0.5rem;
          padding-bottom: 0.65rem;
          margin-bottom: 0.75rem;
          border-bottom: 1px solid var(--border-subtle);
        }
        .pw-header-left {
          display: flex;
          align-items: center;
          gap: 0.45rem;
        }
        .pw-icon { font-size: 1rem; }
        .pw-title {
          font-size: 0.78rem;
          font-weight: 800;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #10b981;
        }
        .pw-exp-wrap.is-bad .pw-title { color: #f87171; }
        .pw-status {
          font-size: 0.76rem;
          font-weight: 800;
          padding: 0.2rem 0.6rem;
          border-radius: 999px;
        }
        .pw-status.ok { background: rgba(34, 197, 94, 0.16); color: #4ade80; }
        .pw-status.bad { background: rgba(239, 68, 68, 0.16); color: #f87171; }
        .pw-ans-pill {
          font-size: 0.75rem;
          font-weight: 800;
          padding: 0.2rem 0.6rem;
          border-radius: 999px;
          background: rgba(59, 130, 246, 0.15);
          color: #60a5fa;
        }
        .pw-list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: flex;
          flex-direction: column;
          gap: 0.55rem;
        }
        .pw-point {
          display: flex;
          align-items: flex-start;
          gap: 0.65rem;
          padding: 0.55rem 0.7rem;
          border-radius: var(--radius-sm);
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid var(--border-subtle);
        }
        .pw-bullet {
          flex-shrink: 0;
          width: 22px;
          height: 22px;
          border-radius: 50%;
          background: rgba(59, 130, 246, 0.18);
          color: #60a5fa;
          font-size: 0.74rem;
          font-weight: 800;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          margin-top: 0.12rem;
        }
        .pw-body {
          flex: 1;
          font-size: 0.89rem;
          line-height: 1.58;
          color: var(--text-primary);
          white-space: pre-wrap;
        }
        .pw-step-label {
          color: #38bdf8;
          font-weight: 800;
        }
        .pw-body :global(.pw-inline-code) {
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          font-size: 0.88em;
          padding: 0.08em 0.34em;
          border-radius: 4px;
          background: rgba(148, 163, 184, 0.16);
          border: 1px solid rgba(148, 163, 184, 0.28);
          color: var(--text-primary);
        }
        .pw-hi-section {
          margin-top: 0.85rem;
          padding-top: 0.75rem;
          border-top: 1px dashed var(--border-subtle);
        }
        .pw-hi-label {
          font-size: 0.72rem;
          font-weight: 800;
          color: #a78bfa;
          letter-spacing: 0.04em;
          margin-bottom: 0.45rem;
        }
        .pw-bullet-hi {
          background: rgba(168, 85, 247, 0.18);
          color: #c084fc;
        }
        .pw-final {
          margin-top: 0.75rem;
          padding: 0.6rem 0.85rem;
          border-radius: var(--radius-sm);
          background: rgba(34, 197, 94, 0.14);
          border: 1px solid rgba(34, 197, 94, 0.35);
          display: flex;
          align-items: center;
          gap: 0.55rem;
          font-size: 0.88rem;
          color: var(--text-primary);
        }
        .pw-final-check {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: #22c55e;
          color: #052e16;
          font-size: 0.78rem;
          font-weight: 900;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        @media (max-width: 600px) {
          .pw-exp-wrap { padding: 0.85rem 0.75rem; }
          .pw-point { padding: 0.5rem 0.55rem; gap: 0.5rem; }
          .pw-body { font-size: 0.84rem; line-height: 1.5; }
          .pw-final { font-size: 0.82rem; padding: 0.55rem 0.65rem; flex-wrap: wrap; }
        }
      `}</style>
    </div>
  );
}
