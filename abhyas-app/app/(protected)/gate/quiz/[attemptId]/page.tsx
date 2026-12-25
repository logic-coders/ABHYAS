'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useTheme } from '@/lib/context/theme-context';

interface AttemptQuestion {
  number: number;
  id: string;
  subjectCode: string;
  subjectName: string;
  topic: string;
  questionType: 'MCQ' | 'NAT';
  difficulty: 'easy' | 'medium' | 'hard';
  text: string;
  options: string[];
  marks: number;
}

interface AttemptPayload {
  attemptId: string;
  quizTitle: string;
  quizDate: string;
  mode: string;
  status: string;
  expiresAt: string;
  serverNow: string;
  durationMinutes: number;
  totalQuestions: number;
  draftAnswers: Record<string, string>;
  markedQuestionNumbers: number[];
  visitedQuestionNumbers: number[];
  questions: AttemptQuestion[];
}

export default function GateExamAttemptPage() {
  const router = useRouter();
  const params = useParams();
  const attemptId = params.attemptId as string;
  const { theme, toggleTheme } = useTheme();

  const [attempt, setAttempt] = useState<AttemptPayload | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [markedSet, setMarkedSet] = useState<Set<number>>(new Set());
  const [visitedSet, setVisitedSet] = useState<Set<number>>(new Set([1]));
  const [remainingMs, setRemainingMs] = useState<number>(80 * 60 * 1000);
  const [serverOffsetMs, setServerOffsetMs] = useState<number>(0);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const answersRef = useRef(answers);
  const markedRef = useRef(markedSet);
  const visitedRef = useRef(visitedSet);
  const submittedRef = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { answersRef.current = answers; }, [answers]);
  useEffect(() => { markedRef.current = markedSet; }, [markedSet]);
  useEffect(() => { visitedRef.current = visitedSet; }, [visitedSet]);

  // Fetch attempt from server
  useEffect(() => {
    fetch(`/api/gate/attempts/${attemptId}`, { cache: 'no-store' })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to load GATE exam attempt');
        return json;
      })
      .then((data) => {
        if (data.redirectToResult) {
          router.replace(data.redirectToResult);
          return;
        }
        setAttempt(data);

        const parsedAnswers: Record<number, string> = {};
        for (const [k, v] of Object.entries(data.draftAnswers || {})) {
          const n = Number(k);
          if (Number.isFinite(n) && typeof v === 'string') parsedAnswers[n] = v;
        }
        setAnswers(parsedAnswers);
        setMarkedSet(new Set((data.markedQuestionNumbers || []).map(Number)));
        setVisitedSet(new Set([...(data.visitedQuestionNumbers || []), 1].map(Number)));

        const offset = new Date(data.serverNow).getTime() - Date.now();
        setServerOffsetMs(offset);
        const rem = Math.max(0, new Date(data.expiresAt).getTime() - (Date.now() + offset));
        setRemainingMs(rem);
      })
      .catch((e) => setError(e.message || 'Could not load quiz'))
      .finally(() => setIsLoading(false));
  }, [attemptId, router]);

  // Debounced server auto-save so refreshing never loses answers
  const scheduleSave = useCallback(() => {
    if (submittedRef.current) return;
    setSaveState('saving');
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/gate/attempts/${attemptId}/save`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            answers: answersRef.current,
            markedQuestionNumbers: Array.from(markedRef.current),
            visitedQuestionNumbers: Array.from(visitedRef.current),
          }),
        });
        if (res.ok) setSaveState('saved');
      } catch {
        setSaveState('idle');
      }
    }, 650);
  }, [attemptId]);

  const handleSubmit = useCallback(
    async (autoSubmitted = false) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setIsSubmitting(true);
      setShowConfirmModal(false);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);

      try {
        const res = await fetch(`/api/gate/attempts/${attemptId}/submit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            answers: answersRef.current,
            markedQuestionNumbers: Array.from(markedRef.current),
            autoSubmitted,
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Submission failed');
        router.replace(json.redirectToResult || `/gate/quiz/${attemptId}/result`);
      } catch (e: any) {
        submittedRef.current = false;
        setIsSubmitting(false);
        alert(e.message || 'Submission failed. Please try again.');
      }
    },
    [attemptId, router]
  );

  // ONE HOLISTIC 80-minute server-anchored countdown timer (never resets on navigation!)
  useEffect(() => {
    if (!attempt || isSubmitting) return;
    const expiresMs = new Date(attempt.expiresAt).getTime();

    const tick = () => {
      const rem = expiresMs - (Date.now() + serverOffsetMs);
      if (rem <= 0) {
        setRemainingMs(0);
        if (!submittedRef.current) {
          handleSubmit(true);
        }
      } else {
        setRemainingMs(rem);
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [attempt, serverOffsetMs, isSubmitting, handleSubmit]);

  // Warn before accidentally closing/leaving tab
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (!submittedRef.current) {
        e.preventDefault();
        e.returnValue = 'Your GATE Daily Quiz timer continues running.';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, []);

  const navigateTo = (idx: number) => {
    if (!attempt) return;
    const clamped = Math.max(0, Math.min(attempt.questions.length - 1, idx));
    const qNum = attempt.questions[clamped].number;
    setCurrentIndex(clamped);
    setVisitedSet((prev) => {
      const next = new Set(prev);
      next.add(qNum);
      return next;
    });
    setMobilePaletteOpen(false);
    scheduleSave();
  };

  const setAnswerValue = (qNum: number, val: string) => {
    setAnswers((prev) => {
      const next = { ...prev };
      if (val === '') delete next[qNum];
      else next[qNum] = val;
      return next;
    });
    scheduleSave();
  };

  const toggleMarkForReview = (qNum: number, advanceAfter = false) => {
    setMarkedSet((prev) => {
      const next = new Set(prev);
      if (next.has(qNum)) next.delete(qNum);
      else next.add(qNum);
      return next;
    });
    scheduleSave();
    if (advanceAfter && attempt && currentIndex < attempt.questions.length - 1) {
      navigateTo(currentIndex + 1);
    }
  };

  const formatTimer = (ms: number) => {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
  };

  if (isLoading) {
    return (
      <div className="container page-wrapper" style={{ maxWidth: '900px' }}>
        <div className="skeleton" style={{ height: '70px', marginBottom: '1.25rem' }} />
        <div className="skeleton" style={{ height: '380px' }} />
      </div>
    );
  }

  if (error || !attempt) {
    return (
      <div className="container page-wrapper">
        <div className="empty-state">
          <div className="empty-state-icon">⚠️</div>
          <p className="empty-state-text">{error || 'Attempt unavailable'}</p>
          <button className="btn btn-primary" onClick={() => router.push('/gate/quiz')}>
            ← Back to Daily Quiz Arena
          </button>
        </div>
      </div>
    );
  }

  const currentQ = attempt.questions[currentIndex];
  const currentVal = answers[currentQ.number] || '';
  const isCurrentMarked = markedSet.has(currentQ.number);

  // Counts
  const totalCount = attempt.questions.length;
  let attemptedCount = 0;
  let markedCount = 0;
  let ansAndMarkedCount = 0;
  for (const q of attempt.questions) {
    const isAns = Boolean(answers[q.number] && answers[q.number].trim() !== '');
    const isMkd = markedSet.has(q.number);
    if (isAns) attemptedCount++;
    if (isAns && isMkd) ansAndMarkedCount++;
    else if (isMkd) markedCount++;
  }
  const unattemptedCount = totalCount - attemptedCount;

  const isCritical = remainingMs < 2 * 60 * 1000;
  const isWarning = remainingMs < 10 * 60 * 1000;

  const getBubbleStatus = (q: AttemptQuestion) => {
    const isAns = Boolean(answers[q.number] && answers[q.number].trim() !== '');
    const isMkd = markedSet.has(q.number);
    const isVis = visitedSet.has(q.number);
    if (isAns && isMkd) return 'ans-marked';
    if (isMkd) return 'marked';
    if (isAns) return 'answered';
    if (isVis) return 'unanswered';
    return 'not-visited';
  };

  return (
    <div className="gate-cbt">
      {/* Top Bar */}
      <header className="cbt-topbar">
        <div className="cbt-topbar-inner">
          <div className="cbt-brand">
            <span className="cbt-badge">GATE CS/IT</span>
            <div className="cbt-titles">
              <div className="cbt-title">{attempt.quizTitle}</div>
              <div className="cbt-sub">
                {totalCount} Questions • {attempt.durationMinutes} Mins Holistic Timer •{' '}
                {saveState === 'saving' ? 'Saving...' : saveState === 'saved' ? 'Saved' : attempt.mode.toUpperCase()}
              </div>
            </div>
          </div>

          <div className="cbt-top-right">
            <div className={`cbt-timer ${isCritical ? 'critical' : isWarning ? 'warning' : ''}`}>
              <span className="t-label">TIME LEFT</span>
              <span className="t-digits">{formatTimer(remainingMs)}</span>
            </div>
            <button type="button" className="theme-toggle-btn" onClick={toggleTheme} title="Toggle Theme">
              {theme === 'dark' ? '☀️' : '🌙'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Exam Layout */}
      <div className="cbt-body container">
        <main className="cbt-question-area">
          <div className="q-card glass-card">
            {/* Meta row */}
            <div className="q-meta-bar">
              <div className="q-meta-left">
                <span className="q-num-pill">Q {currentQ.number} / {totalCount}</span>
                <span className="q-subj-pill">{currentQ.subjectName}</span>
                <span className={`q-type-pill ${currentQ.questionType === 'NAT' ? 'nat' : 'mcq'}`}>
                  {currentQ.questionType}
                </span>
                <span className={`q-diff-pill ${currentQ.difficulty}`}>{currentQ.difficulty.toUpperCase()}</span>
              </div>
              <span className="q-marks">Marks: {currentQ.marks}</span>
            </div>

            {currentQ.topic && <div className="q-topic">Topic: {currentQ.topic}</div>}

            <h2 className="q-text">{currentQ.text}</h2>

            {/* MCQ Options */}
            {currentQ.questionType === 'MCQ' ? (
              <div className="mcq-options">
                {currentQ.options.map((opt, idx) => {
                  const letter = String.fromCharCode(65 + idx);
                  const cleanText = opt.replace(/^[(\s]*[A-Da-d][).:\s]+\s*/, '').trim();
                  const selected = currentVal === letter;
                  return (
                    <button
                      key={idx}
                      type="button"
                      className={`mcq-opt ${selected ? 'selected' : ''}`}
                      onClick={() => setAnswerValue(currentQ.number, letter)}
                    >
                      <span className="opt-radio">{selected ? '●' : '○'}</span>
                      <span className="opt-letter">({letter})</span>
                      <span className="opt-text">{cleanText || opt}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              /* NAT Input Panel */
              <div className="nat-panel">
                <label htmlFor="nat-input" className="nat-label">
                  Numerical Answer Type (enter integer or decimal value):
                </label>
                <div className="nat-input-row">
                  <input
                    id="nat-input"
                    type="text"
                    inputMode="decimal"
                    className="form-input nat-input"
                    placeholder="e.g. 42 or 3.14"
                    value={currentVal}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (/^-?\d*\.?\d*$/.test(v)) {
                        setAnswerValue(currentQ.number, v);
                      }
                    }}
                  />
                  <button type="button" className="btn btn-secondary" onClick={() => setAnswerValue(currentQ.number, '')}>
                    Clear
                  </button>
                </div>
                <div className="nat-keypad">
                  {['7', '8', '9', '4', '5', '6', '1', '2', '3', '-', '0', '.'].map((k) => (
                    <button
                      key={k}
                      type="button"
                      className="keypad-btn"
                      onClick={() => {
                        const next = `${currentVal}${k}`;
                        if (/^-?\d*\.?\d*$/.test(next)) setAnswerValue(currentQ.number, next);
                      }}
                    >
                      {k}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="keypad-btn wide"
                    onClick={() => setAnswerValue(currentQ.number, currentVal.slice(0, -1))}
                  >
                    ⌫ Backspace
                  </button>
                </div>
              </div>
            )}

            {/* Action Bar */}
            <div className="q-action-bar">
              <div className="q-actions-left">
                <button
                  type="button"
                  className={`btn btn-review ${isCurrentMarked ? 'marked-on' : ''}`}
                  onClick={() => toggleMarkForReview(currentQ.number, true)}
                >
                  {isCurrentMarked ? '★ Unmark Review' : '☆ Mark for Review & Next'}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setAnswerValue(currentQ.number, '')}
                >
                  Clear Response
                </button>
              </div>
              <div className="q-actions-right">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={currentIndex === 0}
                  onClick={() => navigateTo(currentIndex - 1)}
                >
                  ← Previous
                </button>
                {currentIndex < totalCount - 1 ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => navigateTo(currentIndex + 1)}
                  >
                    Save &amp; Next →
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-submit-green"
                    onClick={() => setShowConfirmModal(true)}
                  >
                    Submit Exam ✓
                  </button>
                )}
              </div>
            </div>
          </div>
        </main>

        {/* Right Palette Panel (Desktop) */}
        <aside className="cbt-palette glass-card">
          <div className="counts-grid">
            <div className="count-box ans"><strong>{attemptedCount}</strong><span>Attempted</span></div>
            <div className="count-box unans"><strong>{unattemptedCount}</strong><span>Unattempted</span></div>
            <div className="count-box mkd"><strong>{markedCount + ansAndMarkedCount}</strong><span>Marked</span></div>
          </div>

          <div className="palette-legend">
            <span><i className="dot answered" /> Answered</span>
            <span><i className="dot unanswered" /> Not Answered</span>
            <span><i className="dot marked" /> Marked</span>
            <span><i className="dot ans-marked" /> Ans &amp; Marked</span>
          </div>

          <div className="palette-title">Question Palette ({totalCount})</div>
          <div className="palette-grid">
            {attempt.questions.map((q, idx) => {
              const st = getBubbleStatus(q);
              return (
                <button
                  key={q.id}
                  type="button"
                  className={`p-bubble ${st} ${idx === currentIndex ? 'current' : ''}`}
                  onClick={() => navigateTo(idx)}
                  title={`Q${q.number} • ${q.subjectCode} (${q.questionType})`}
                >
                  {q.number}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="btn btn-submit-green submit-full"
            disabled={isSubmitting}
            onClick={() => setShowConfirmModal(true)}
          >
            {isSubmitting ? 'Submitting...' : 'Submit Quiz'}
          </button>
        </aside>
      </div>

      {/* Mobile Palette Toggle Button */}
      <button
        type="button"
        className="mobile-palette-fab"
        onClick={() => setMobilePaletteOpen(true)}
      >
        ☰ Palette ({attemptedCount}/{totalCount})
      </button>

      {/* Mobile Palette Drawer */}
      {mobilePaletteOpen && (
        <div className="modal-backdrop" onClick={() => setMobilePaletteOpen(false)}>
          <div className="mobile-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <strong>Question Palette ({attemptedCount}/{totalCount} attempted)</strong>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMobilePaletteOpen(false)}>✕</button>
            </div>
            <div className="palette-grid">
              {attempt.questions.map((q, idx) => {
                const st = getBubbleStatus(q);
                return (
                  <button
                    key={q.id}
                    type="button"
                    className={`p-bubble ${st} ${idx === currentIndex ? 'current' : ''}`}
                    onClick={() => navigateTo(idx)}
                  >
                    {q.number}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className="btn btn-submit-green submit-full"
              style={{ marginTop: '1rem' }}
              onClick={() => {
                setMobilePaletteOpen(false);
                setShowConfirmModal(true);
              }}
            >
              Submit Quiz
            </button>
          </div>
        </div>
      )}

      {/* Manual Submission Confirmation Popup */}
      {showConfirmModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="confirm-card glass-card">
            <h3 className="confirm-title">Confirm Final Submission</h3>
            <p className="confirm-sub">
              Are you sure you want to submit your GATE CS/IT Daily Streak Quiz? You cannot change answers after submission.
            </p>
            <div className="confirm-stats">
              <div className="cs-item ans"><span>Attempted</span><strong>{attemptedCount}</strong></div>
              <div className="cs-item unans"><span>Unattempted</span><strong>{unattemptedCount}</strong></div>
              <div className="cs-item mkd"><span>Marked for Review</span><strong>{markedCount + ansAndMarkedCount}</strong></div>
            </div>
            <div className="confirm-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setShowConfirmModal(false)} disabled={isSubmitting}>
                Continue Exam
              </button>
              <button type="button" className="btn btn-submit-green" onClick={() => handleSubmit(false)} disabled={isSubmitting}>
                {isSubmitting ? 'Submitting...' : 'Yes, Submit Final Answers'}
              </button>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .gate-cbt {
          min-height: 100vh;
          background: var(--bg-primary);
          padding-bottom: 4rem;
        }

        .cbt-topbar {
          position: sticky;
          top: 0;
          z-index: 100;
          background: var(--header-bg);
          border-bottom: 1px solid var(--border-medium);
          backdrop-filter: blur(18px);
          padding: 0.65rem 0;
        }

        .cbt-topbar-inner {
          max-width: 1320px;
          margin: 0 auto;
          padding: 0 1.25rem;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 1rem;
        }

        .cbt-brand {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          min-width: 0;
        }

        .cbt-badge {
          background: #2563eb;
          color: #fff;
          font-size: 0.72rem;
          font-weight: 800;
          padding: 0.28rem 0.6rem;
          border-radius: var(--radius-sm);
          flex-shrink: 0;
        }

        .cbt-title {
          font-weight: 800;
          font-size: 1rem;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .cbt-sub {
          font-size: 0.74rem;
          color: var(--text-muted);
        }

        .cbt-top-right {
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }

        .cbt-timer {
          display: flex;
          flex-direction: column;
          align-items: center;
          background: #0f172a;
          border: 1.5px solid #3b82f6;
          border-radius: var(--radius-md);
          padding: 0.3rem 0.9rem;
        }

        .cbt-timer.warning {
          border-color: #f59e0b;
          background: #451a03;
        }

        .cbt-timer.critical {
          border-color: #ef4444;
          background: #450a0a;
        }

        .t-label {
          font-size: 0.58rem;
          letter-spacing: 0.1em;
          font-weight: 800;
          color: #94a3b8;
        }

        .t-digits {
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          font-size: 1.25rem;
          font-weight: 800;
          color: #38bdf8;
          line-height: 1.1;
        }

        .cbt-timer.warning .t-digits { color: #fdba74; }
        .cbt-timer.critical .t-digits { color: #fca5a5; }

        .cbt-body {
          max-width: 1320px;
          padding-top: 1.25rem;
          display: grid;
          grid-template-columns: 1fr 330px;
          gap: 1.25rem;
          align-items: start;
        }

        .q-card {
          padding: 1.75rem;
        }

        .q-meta-bar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 0.5rem;
          padding-bottom: 0.9rem;
          border-bottom: 1px solid var(--border-subtle);
          margin-bottom: 0.75rem;
        }

        .q-meta-left {
          display: flex;
          gap: 0.45rem;
          flex-wrap: wrap;
          align-items: center;
        }

        .q-num-pill,
        .q-subj-pill,
        .q-type-pill,
        .q-diff-pill {
          font-size: 0.72rem;
          font-weight: 800;
          padding: 0.2rem 0.6rem;
          border-radius: var(--radius-full);
        }

        .q-num-pill { background: rgba(59, 130, 246, 0.16); color: #60a5fa; }
        .q-subj-pill { background: var(--bg-glass-strong); color: var(--text-secondary); }
        .q-type-pill.mcq { background: rgba(139, 92, 246, 0.16); color: #a78bfa; }
        .q-type-pill.nat { background: rgba(245, 158, 11, 0.16); color: #fbbf24; }
        .q-diff-pill.easy { background: rgba(34, 197, 94, 0.15); color: #4ade80; }
        .q-diff-pill.medium { background: rgba(245, 158, 11, 0.15); color: #fbbf24; }
        .q-diff-pill.hard { background: rgba(239, 68, 68, 0.15); color: #f87171; }

        .q-marks {
          font-size: 0.8rem;
          font-weight: 700;
          color: var(--text-muted);
        }

        .q-topic {
          font-size: 0.78rem;
          color: var(--text-muted);
          margin-bottom: 0.9rem;
        }

        .q-text {
          font-size: 1.12rem;
          line-height: 1.65;
          font-weight: 600;
          margin-bottom: 1.5rem;
          white-space: pre-wrap;
        }

        .mcq-options {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
          margin-bottom: 1.75rem;
        }

        .mcq-opt {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          padding: 0.9rem 1.15rem;
          background: var(--bg-glass);
          border: 1.5px solid var(--border-subtle);
          border-radius: var(--radius-md);
          color: var(--text-primary);
          font-family: inherit;
          text-align: left;
          cursor: pointer;
          transition: all 0.15s ease;
        }

        .mcq-opt:hover {
          border-color: #3b82f6;
          background: var(--bg-card-hover);
        }

        .mcq-opt.selected {
          border-color: #3b82f6;
          background: rgba(59, 130, 246, 0.12);
          box-shadow: 0 0 0 1px #3b82f6;
        }

        .opt-radio { color: #3b82f6; font-size: 1.05rem; flex-shrink: 0; }
        .opt-letter { font-weight: 800; color: var(--text-muted); flex-shrink: 0; }
        .opt-text { flex: 1; line-height: 1.45; }

        .nat-panel {
          background: var(--bg-glass);
          border: 1px solid var(--border-medium);
          border-radius: var(--radius-md);
          padding: 1.25rem;
          margin-bottom: 1.75rem;
        }

        .nat-label {
          display: block;
          font-size: 0.86rem;
          font-weight: 700;
          margin-bottom: 0.65rem;
        }

        .nat-input-row {
          display: flex;
          gap: 0.65rem;
          margin-bottom: 0.9rem;
        }

        .nat-input {
          max-width: 260px;
          font-family: ui-monospace, monospace;
          font-size: 1.1rem;
          font-weight: 700;
        }

        .nat-keypad {
          display: grid;
          grid-template-columns: repeat(3, 64px);
          gap: 0.45rem;
        }

        .keypad-btn {
          padding: 0.55rem;
          border-radius: var(--radius-sm);
          border: 1px solid var(--border-medium);
          background: var(--bg-card);
          color: var(--text-primary);
          font-weight: 700;
          cursor: pointer;
        }

        .keypad-btn.wide {
          grid-column: span 3;
        }

        .q-action-bar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 0.75rem;
          padding-top: 1rem;
          border-top: 1px solid var(--border-subtle);
        }

        .q-actions-left,
        .q-actions-right {
          display: flex;
          gap: 0.6rem;
          flex-wrap: wrap;
        }

        .btn-review {
          background: #7c3aed;
          color: #fff;
          border: none;
          padding: 0.62rem 1rem;
          border-radius: var(--radius-md);
          font-weight: 700;
          cursor: pointer;
        }

        .btn-review.marked-on {
          background: #9333ea;
          box-shadow: 0 0 0 2px rgba(168, 85, 247, 0.45);
        }

        .btn-submit-green {
          background: #16a34a;
          color: #fff;
          border: none;
          padding: 0.65rem 1.2rem;
          border-radius: var(--radius-md);
          font-weight: 800;
          cursor: pointer;
        }

        /* Palette */
        .cbt-palette {
          position: sticky;
          top: 5.2rem;
          padding: 1.15rem;
          display: flex;
          flex-direction: column;
          gap: 0.9rem;
          max-height: calc(100vh - 6.5rem);
          overflow-y: auto;
        }

        .counts-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 0.45rem;
        }

        .count-box {
          padding: 0.5rem 0.35rem;
          border-radius: var(--radius-sm);
          text-align: center;
          display: flex;
          flex-direction: column;
        }

        .count-box strong { font-size: 1.15rem; line-height: 1.1; }
        .count-box span { font-size: 0.64rem; color: var(--text-muted); font-weight: 700; text-transform: uppercase; }
        .count-box.ans { background: rgba(34, 197, 94, 0.14); color: #4ade80; }
        .count-box.unans { background: rgba(239, 68, 68, 0.14); color: #f87171; }
        .count-box.mkd { background: rgba(168, 85, 247, 0.14); color: #c084fc; }

        .palette-legend {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 0.35rem;
          font-size: 0.72rem;
          color: var(--text-secondary);
        }

        .palette-legend span { display: flex; align-items: center; gap: 0.35rem; }
        .dot { width: 10px; height: 10px; border-radius: 3px; display: inline-block; }
        .dot.answered { background: #22c55e; }
        .dot.unanswered { background: #ef4444; }
        .dot.marked { background: #a855f7; }
        .dot.ans-marked { background: #a855f7; outline: 2px solid #22c55e; }

        .palette-title { font-size: 0.85rem; font-weight: 800; }

        .palette-grid {
          display: grid;
          grid-template-columns: repeat(8, 1fr);
          gap: 0.32rem;
        }

        .p-bubble {
          aspect-ratio: 1;
          border-radius: 6px;
          border: 1.5px solid transparent;
          font-size: 0.74rem;
          font-weight: 700;
          cursor: pointer;
          position: relative;
        }

        .p-bubble.not-visited { background: var(--nav-bubble-default-bg); color: var(--nav-bubble-default-text); border-color: var(--nav-bubble-default-border); }
        .p-bubble.unanswered { background: #ef4444; color: #fff; }
        .p-bubble.answered { background: #22c55e; color: #fff; }
        .p-bubble.marked { background: #a855f7; color: #fff; }
        .p-bubble.ans-marked { background: #a855f7; color: #fff; box-shadow: inset 0 -4px 0 #22c55e; }
        .p-bubble.current { border-color: #38bdf8; box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.55); }

        .submit-full { width: 100%; }

        .mobile-palette-fab {
          display: none;
          position: fixed;
          bottom: 1rem;
          right: 1rem;
          z-index: 150;
          background: var(--accent-gradient);
          color: #fff;
          border: none;
          border-radius: 999px;
          padding: 0.75rem 1.15rem;
          font-weight: 800;
          box-shadow: var(--shadow-lg);
          cursor: pointer;
        }

        .modal-backdrop {
          position: fixed;
          inset: 0;
          z-index: 400;
          background: rgba(0, 0, 0, 0.76);
          backdrop-filter: blur(8px);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 1rem;
        }

        .confirm-card {
          max-width: 480px;
          width: 100%;
          padding: 1.75rem;
          background: var(--modal-bg);
        }

        .confirm-title { font-size: 1.35rem; font-weight: 800; margin-bottom: 0.45rem; }
        .confirm-sub { font-size: 0.9rem; color: var(--text-secondary); margin-bottom: 1.25rem; }
        .confirm-stats {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 0.65rem;
          margin-bottom: 1.5rem;
        }
        .cs-item {
          padding: 0.75rem;
          border-radius: var(--radius-md);
          text-align: center;
          display: flex;
          flex-direction: column;
        }
        .cs-item span { font-size: 0.7rem; color: var(--text-muted); }
        .cs-item strong { font-size: 1.4rem; }
        .cs-item.ans { background: rgba(34, 197, 94, 0.14); color: #4ade80; }
        .cs-item.unans { background: rgba(239, 68, 68, 0.14); color: #f87171; }
        .cs-item.mkd { background: rgba(168, 85, 247, 0.14); color: #c084fc; }

        .confirm-actions {
          display: flex;
          justify-content: flex-end;
          gap: 0.75rem;
          flex-wrap: wrap;
        }

        .mobile-drawer {
          position: fixed;
          bottom: 0;
          left: 0;
          right: 0;
          background: var(--modal-bg);
          border-top: 1px solid var(--border-medium);
          border-radius: 1.25rem 1.25rem 0 0;
          padding: 1.25rem;
          max-height: 78vh;
          overflow-y: auto;
        }

        .drawer-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 0.85rem;
        }

        @media (max-width: 980px) {
          .cbt-body {
            grid-template-columns: 1fr;
            padding-bottom: 5.5rem;
          }
          .cbt-palette {
            display: none;
          }
          .mobile-palette-fab {
            display: block;
            bottom: 0.9rem;
            right: 0.9rem;
            font-size: 0.82rem;
            padding: 0.65rem 1rem;
          }
          .cbt-sub {
            display: none;
          }
        }

        @media (max-width: 600px) {
          .cbt-topbar-inner {
            padding: 0 0.75rem;
            gap: 0.5rem;
          }
          .cbt-brand {
            gap: 0.45rem;
            flex: 1;
          }
          .cbt-badge {
            font-size: 0.62rem;
            padding: 0.2rem 0.45rem;
          }
          .cbt-title {
            font-size: 0.84rem;
            max-width: 140px;
          }
          .cbt-top-right {
            gap: 0.4rem;
            flex-shrink: 0;
          }
          .cbt-timer {
            padding: 0.22rem 0.55rem;
          }
          .t-digits {
            font-size: 1rem;
          }
          .q-card {
            padding: 1.1rem 0.95rem;
          }
          .q-text {
            font-size: 0.98rem;
            line-height: 1.55;
            margin-bottom: 1.15rem;
          }
          .mcq-opt {
            padding: 0.75rem 0.85rem;
            font-size: 0.9rem;
          }
          .nat-input-row {
            flex-direction: column;
          }
          .nat-input {
            max-width: 100%;
          }
          .nat-keypad {
            grid-template-columns: repeat(3, 1fr);
          }
          .q-action-bar {
            flex-direction: column;
            align-items: stretch;
            gap: 0.6rem;
          }
          .q-actions-left,
          .q-actions-right {
            width: 100%;
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 0.5rem;
          }
          .q-actions-left > button,
          .q-actions-right > button {
            width: 100%;
            justify-content: center;
            text-align: center;
            font-size: 0.8rem;
            padding: 0.6rem 0.5rem;
          }
          .mobile-drawer .palette-grid {
            grid-template-columns: repeat(5, 1fr);
            gap: 0.45rem;
          }
          .mobile-drawer .p-bubble {
            font-size: 0.82rem;
          }
          .confirm-card {
            padding: 1.25rem;
          }
          .confirm-stats {
            gap: 0.45rem;
          }
          .confirm-actions {
            flex-direction: column-reverse;
            width: 100%;
          }
          .confirm-actions > button {
            width: 100%;
            justify-content: center;
          }
        }
      `}</style>
    </div>
  );
}
