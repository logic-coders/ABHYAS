'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useTheme } from '@/lib/context/theme-context';
import { formatReadableMath } from '@/lib/utils/math-format';

interface TreQuestionDTO {
  number: number;
  id: string;
  subjectCode: string;
  subjectName: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'advanced';
  text: string;
  options: string[];
  textHi: string;
  optionsHi: string[];
}

interface AttemptPayload {
  attemptId: string;
  quizTitle: string;
  quizDate: string;
  mode: 'official' | 'retake';
  status: string;
  expiresAt: string;
  serverNow: string;
  durationMinutes: number;
  totalQuestions: number;
  draftAnswers: Record<string, string>;
  markedQuestionNumbers: number[];
  visitedQuestionNumbers: number[];
  questions: TreQuestionDTO[];
}

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function TreExamEnginePage() {
  const params = useParams();
  const attemptId = params.attemptId as string;
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();

  const [attempt, setAttempt] = useState<AttemptPayload | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [markedSet, setMarkedSet] = useState<Set<number>>(new Set());
  const [visitedSet, setVisitedSet] = useState<Set<number>>(new Set([1]));
  const [secondsLeft, setSecondsLeft] = useState<number>(120 * 60);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);
  const [saveLabel, setSaveLabel] = useState('Saved');
  const [error, setError] = useState<string | null>(null);

  const answersRef = useRef(answers);
  const markedRef = useRef(markedSet);
  const visitedRef = useRef(visitedSet);
  const autoSubmittedRef = useRef(false);
  const deadlineMsRef = useRef<number>(0);

  useEffect(() => { answersRef.current = answers; }, [answers]);
  useEffect(() => { markedRef.current = markedSet; }, [markedSet]);
  useEffect(() => { visitedRef.current = visitedSet; }, [visitedSet]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/tre/attempts/${attemptId}`, { cache: 'no-store' });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load TRE exam');
        if (data.redirectToResult) {
          router.replace(data.redirectToResult);
          return;
        }
        if (!active) return;
        const skew = new Date(data.serverNow).getTime() - Date.now();
        deadlineMsRef.current = new Date(data.expiresAt).getTime() - skew;
        setSecondsLeft(Math.max(0, Math.floor((deadlineMsRef.current - Date.now()) / 1000)));
        setAttempt(data);
        setAnswers(data.draftAnswers || {});
        setMarkedSet(new Set(data.markedQuestionNumbers || []));
        setVisitedSet(new Set(data.visitedQuestionNumbers || [1]));
      } catch (e: any) {
        if (active) setError(e.message || 'Could not load quiz');
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => { active = false; };
  }, [attemptId, router]);

  const submitQuiz = useCallback(
    async (isAuto = false) => {
      if (isSubmitting) return;
      setIsSubmitting(true);
      setShowConfirmModal(false);
      try {
        const res = await fetch(`/api/tre/attempts/${attemptId}/submit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            answers: answersRef.current,
            markedQuestionNumbers: Array.from(markedRef.current),
            autoSubmitted: isAuto,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Submission failed');
        router.replace(data.redirectToResult || `/tre/quiz/${attemptId}/result`);
      } catch (e: any) {
        setError(e.message || 'Submission failed. Please retry.');
        setIsSubmitting(false);
        autoSubmittedRef.current = false;
      }
    },
    [attemptId, isSubmitting, router]
  );

  // Holistic 80-minute server-synced countdown timer (NO per-question timer!)
  useEffect(() => {
    if (!attempt || isSubmitting) return;
    const tick = () => {
      const rem = Math.max(0, Math.floor((deadlineMsRef.current - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        submitQuiz(true);
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [attempt, isSubmitting, submitQuiz]);

  const persistDraft = useCallback(
    async (nextAns: Record<string, string>, nextMarked: Set<number>, nextVisited: Set<number>) => {
      setSaveLabel('Saving...');
      try {
        await fetch(`/api/tre/attempts/${attemptId}/save`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            answers: nextAns,
            markedQuestionNumbers: Array.from(nextMarked),
            visitedQuestionNumbers: Array.from(nextVisited),
          }),
        });
        setSaveLabel('Saved');
      } catch {
        setSaveLabel('Offline');
      }
    },
    [attemptId]
  );

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scheduleSave = useCallback(
    (nextAns: Record<string, string>, nextMarked: Set<number>, nextVisited: Set<number>) => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => persistDraft(nextAns, nextMarked, nextVisited), 400);
    },
    [persistDraft]
  );

  if (isLoading) {
    return (
      <div className="container" style={{ padding: '4rem 1rem', textAlign: 'center' }}>
        <div className="spinner" style={{ margin: '0 auto 1rem' }} />
        <p style={{ color: 'var(--text-secondary)' }}>Loading your bilingual TRE exam...</p>
      </div>
    );
  }

  if (error || !attempt) {
    return (
      <div className="container" style={{ padding: '4rem 1rem', textAlign: 'center' }}>
        <p style={{ color: 'var(--color-incorrect)', marginBottom: '1rem' }}>⚠️ {error || 'Exam not found'}</p>
        <button type="button" className="btn btn-primary" onClick={() => router.push('/tre/quiz')}>
          ← Back to TRE Daily Quiz
        </button>
      </div>
    );
  }

  const questions = attempt.questions || [];
  const q = questions[currentIdx];
  if (!q) {
    return (
      <div className="container" style={{ padding: '4rem 1rem', textAlign: 'center' }}>
        <p style={{ color: 'var(--color-incorrect)', marginBottom: '1rem' }}>
          ⚠️ This quiz attempt has no questions (it may belong to an older replaced quiz).
        </p>
        <button type="button" className="btn btn-primary" onClick={() => router.push('/tre/quiz')}>
          ← Back to TRE Daily Quiz
        </button>
      </div>
    );
  }
  const currentVal = answers[String(q.number)] || '';
  const isMarked = markedSet.has(q.number);

  const attemptedCount = Object.values(answers).filter((v) => String(v).trim() !== '').length;
  const unattemptedCount = Math.max(0, questions.length - attemptedCount);
  const markedCount = markedSet.size;
  const isUrgent = secondsLeft <= 300;

  const goToIndex = (idx: number) => {
    const safe = Math.max(0, Math.min(questions.length - 1, idx));
    const nextVisited = new Set(visitedSet);
    nextVisited.add(questions[safe].number);
    setVisitedSet(nextVisited);
    setCurrentIdx(safe);
    setMobilePaletteOpen(false);
    scheduleSave(answers, markedSet, nextVisited);
  };

  const setAnswerValue = (val: string) => {
    const next = { ...answers };
    if (val === '') delete next[String(q.number)];
    else next[String(q.number)] = val;
    const nextVisited = new Set(visitedSet);
    nextVisited.add(q.number);
    setAnswers(next);
    setVisitedSet(nextVisited);
    scheduleSave(next, markedSet, nextVisited);
  };

  const toggleMarkForReview = (advance = false) => {
    const nextMarked = new Set(markedSet);
    if (nextMarked.has(q.number)) nextMarked.delete(q.number);
    else nextMarked.add(q.number);
    setMarkedSet(nextMarked);
    scheduleSave(answers, nextMarked, visitedSet);
    if (advance && currentIdx < questions.length - 1) goToIndex(currentIdx + 1);
  };

  const getPaletteStatus = (item: TreQuestionDTO) => {
    const hasAns = Boolean(answers[String(item.number)]?.trim());
    const isMrk = markedSet.has(item.number);
    const isVis = visitedSet.has(item.number);
    if (hasAns && isMrk) return 'ans-marked';
    if (isMrk) return 'marked';
    if (hasAns) return 'answered';
    if (isVis) return 'visited';
    return 'not-visited';
  };

  const hasDistinctHiStem = Boolean(q.textHi && q.textHi.trim() !== q.text.trim());
  const firstGsIdx = questions.findIndex((item) => item.subjectCode !== 'MUSIC');
  const firstMusicIdx = questions.findIndex((item) => item.subjectCode === 'MUSIC');
  const hasBothSections = firstGsIdx !== -1 && firstMusicIdx !== -1;
  const gsQuestions = hasBothSections ? questions.filter((item) => item.subjectCode !== 'MUSIC') : [];
  const musicQuestions = hasBothSections ? questions.filter((item) => item.subjectCode === 'MUSIC') : [];
  const gsAttempted = gsQuestions.filter((item) => Boolean(answers[String(item.number)]?.trim())).length;
  const musicAttempted = musicQuestions.filter((item) => Boolean(answers[String(item.number)]?.trim())).length;
  const activeSection = q.subjectCode === 'MUSIC' ? 'MUSIC' : 'GS';

  return (
    <div className="tre-cbt-shell">
      <header className="cbt-topbar">
        <div className="cbt-top-left">
          <span className="cbt-badge">TRE</span>
          <div className="cbt-top-meta">
            <strong>{attempt.quizTitle}</strong>
            <span>
              Q{q.number}/{questions.length} • {q.subjectName} • HI + EN • {saveLabel}
            </span>
          </div>
        </div>
        <div className="cbt-top-right">
          <div className={`cbt-timer ${isUrgent ? 'urgent' : ''}`}>
            <span className="timer-lbl">TIME LEFT</span>
            <span className="timer-val">{formatClock(secondsLeft)}</span>
          </div>
          <button type="button" className="theme-toggle-btn" onClick={toggleTheme} aria-label="Toggle theme">
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
          <button type="button" className="btn btn-primary cbt-submit-top" onClick={() => setShowConfirmModal(true)}>
            Submit
          </button>
        </div>
      </header>

      {hasBothSections && (
        <div className="cbt-section-bar">
          <button
            type="button"
            className={`sec-pill ${activeSection === 'GS' ? 'active-gs' : ''}`}
            onClick={() => goToIndex(firstGsIdx)}
          >
            Part A – GK, GS, Mathematics &amp; Current Affairs ({gsAttempted}/{gsQuestions.length})
          </button>
          <button
            type="button"
            className={`sec-pill ${activeSection === 'MUSIC' ? 'active-music' : ''}`}
            onClick={() => goToIndex(firstMusicIdx)}
          >
            Part B – Music ({musicAttempted}/{musicQuestions.length})
          </button>
        </div>
      )}

      <div className="cbt-body">
        <main className="cbt-question-pane">
          <div className="q-meta-bar">
            <span className="q-pill">Question {q.number} of {questions.length}</span>
            <span className="q-subj">{q.subjectName} — {q.topic}</span>
            <span className={`q-diff diff-${q.difficulty}`}>{q.difficulty.toUpperCase()}</span>
            <span className="q-type">HI + EN</span>
          </div>

          <div className="q-stem-card">
            <p className="q-stem-en">{formatReadableMath(q.text)}</p>
            {hasDistinctHiStem && <p className="q-stem-hi">{formatReadableMath(q.textHi)}</p>}
          </div>

          {/* Bilingual Options stacked seamlessly — NO language picker needed! */}
          <div className="mcq-options">
            {q.options.map((opt, idx) => {
              const letter = String.fromCharCode(65 + idx);
              const cleanEn = opt.replace(/^[(\s]*[A-Da-d][).:\s]+\s*/, '').trim();
              const rawHi = q.optionsHi?.[idx] || '';
              const cleanHi = rawHi.replace(/^[(\s]*[A-Da-d][).:\s]+\s*/, '').trim();
              const showHiOpt = Boolean(cleanHi && cleanHi !== cleanEn);
              const isSelected = currentVal === letter;

              return (
                <button
                  key={letter}
                  type="button"
                  className={`mcq-opt ${isSelected ? 'selected' : ''}`}
                  onClick={() => setAnswerValue(letter)}
                >
                  <span className="opt-letter">{letter}</span>
                  <div className="opt-copy">
                    <span className="opt-text-en">{formatReadableMath(cleanEn || opt)}</span>
                    {showHiOpt && <span className="opt-text-hi">{formatReadableMath(cleanHi)}</span>}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="cbt-action-bar">
            <div className="action-left">
              <button
                type="button"
                className={`btn btn-secondary ${isMarked ? 'btn-marked-active' : ''}`}
                onClick={() => toggleMarkForReview(false)}
              >
                {isMarked ? '★ Marked' : '☆ Mark for Review'}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setAnswerValue('')}>
                Clear
              </button>
            </div>
            <div className="action-right">
              <button type="button" className="btn btn-secondary" disabled={currentIdx === 0} onClick={() => goToIndex(currentIdx - 1)}>
                ← Prev
              </button>
              {currentIdx < questions.length - 1 ? (
                <button type="button" className="btn btn-primary" onClick={() => goToIndex(currentIdx + 1)}>
                  Save &amp; Next →
                </button>
              ) : (
                <button type="button" className="btn btn-primary" onClick={() => setShowConfirmModal(true)}>
                  Review &amp; Submit
                </button>
              )}
            </div>
          </div>
        </main>

        <aside className={`cbt-palette-pane ${mobilePaletteOpen ? 'open' : ''}`}>
          <div className="palette-head">
            <strong>Question Palette</strong>
            <button type="button" className="mobile-close" onClick={() => setMobilePaletteOpen(false)}>✕</button>
          </div>
          <div className="palette-stats">
            <div className="ps-box answered"><strong>{attemptedCount}</strong><span>Attempted</span></div>
            <div className="ps-box unanswered"><strong>{unattemptedCount}</strong><span>Unattempted</span></div>
            <div className="ps-box marked"><strong>{markedCount}</strong><span>Marked</span></div>
          </div>
          <div className="palette-grid">
            {questions.map((item, idx) => {
              const st = getPaletteStatus(item);
              const isCurr = idx === currentIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`p-btn st-${st} ${isCurr ? 'current' : ''}`}
                  onClick={() => goToIndex(idx)}
                >
                  {item.number}
                </button>
              );
            })}
          </div>
          <button type="button" className="btn btn-primary palette-submit-btn" onClick={() => setShowConfirmModal(true)}>
            Submit Quiz ({attemptedCount}/{questions.length})
          </button>
        </aside>
      </div>

      <button type="button" className="mobile-palette-fab" onClick={() => setMobilePaletteOpen(true)}>
        Palette ({attemptedCount}/{questions.length})
      </button>

      {showConfirmModal && (
        <div className="modal-backdrop">
          <div className="confirm-card">
            <h3>Submit TRE Quiz?</h3>
            <p className="confirm-sub">You still have <strong>{formatClock(secondsLeft)}</strong> remaining.</p>
            <div className="confirm-grid">
              <div><strong>{attemptedCount}</strong><span>Attempted</span></div>
              <div><strong>{unattemptedCount}</strong><span>Unattempted</span></div>
              <div><strong>{markedCount}</strong><span>Marked</span></div>
            </div>
            <div className="confirm-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setShowConfirmModal(false)} disabled={isSubmitting}>
                Continue
              </button>
              <button type="button" className="btn btn-primary" onClick={() => submitQuiz(false)} disabled={isSubmitting}>
                {isSubmitting ? 'Submitting...' : 'Confirm & Submit'}
              </button>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .tre-cbt-shell { min-height: 100vh; display: flex; flex-direction: column; background: var(--bg-primary); }
        .cbt-topbar {
          position: sticky; top: 0; z-index: 50; display: flex; justify-content: space-between; align-items: center;
          gap: 1rem; padding: 0.7rem 1.25rem; background: var(--header-bg); border-bottom: 1px solid var(--border-medium);
          backdrop-filter: blur(14px);
        }
        .cbt-top-left { display: flex; align-items: center; gap: 0.75rem; min-width: 0; }
        .cbt-badge {
          background: linear-gradient(135deg, #8b5cf6, #6366f1); color: #fff;
          font-size: 0.7rem; font-weight: 800; padding: 0.25rem 0.6rem; border-radius: var(--radius-sm); flex-shrink: 0;
        }
        .cbt-top-meta { display: flex; flex-direction: column; min-width: 0; }
        .cbt-top-meta strong { font-size: 0.92rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .cbt-top-meta span { font-size: 0.72rem; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .cbt-top-right { display: flex; align-items: center; gap: 0.65rem; flex-shrink: 0; }
        .cbt-timer {
          display: flex; flex-direction: column; align-items: center; padding: 0.28rem 0.85rem;
          border-radius: var(--radius-sm); background: #1e1b4b; border: 1px solid #6366f1; color: #fff;
        }
        .cbt-timer.urgent { background: #7f1d1d; border-color: #ef4444; }
        .timer-lbl { font-size: 0.56rem; font-weight: 700; letter-spacing: 0.08em; opacity: 0.8; }
        .timer-val { font-family: monospace; font-size: 1rem; font-weight: 800; }
        .cbt-submit-top { padding: 0.5rem 1rem; font-size: 0.85rem; }

        .cbt-body { flex: 1; display: grid; grid-template-columns: 1fr 310px; max-width: 1440px; width: 100%; margin: 0 auto; }
        .cbt-question-pane { padding: 1.5rem 1.75rem 3rem; display: flex; flex-direction: column; gap: 1.15rem; min-width: 0; }
        .q-meta-bar { display: flex; align-items: center; flex-wrap: wrap; gap: 0.5rem; }
        .q-pill {
          font-size: 0.78rem; font-weight: 800; padding: 0.25rem 0.7rem; border-radius: 999px;
          background: rgba(139, 92, 246, 0.15); color: #a78bfa; border: 1px solid rgba(139, 92, 246, 0.3);
        }
        .q-subj { font-size: 0.84rem; color: var(--text-secondary); font-weight: 600; flex: 1; min-width: 140px; }
        .q-diff { font-size: 0.68rem; font-weight: 800; padding: 0.18rem 0.5rem; border-radius: 4px; }
        .diff-easy { background: rgba(34, 197, 94, 0.15); color: #4ade80; }
        .diff-medium { background: rgba(245, 158, 11, 0.15); color: #fbbf24; }
        .diff-hard { background: rgba(239, 68, 68, 0.15); color: #f87171; }
        .diff-advanced { background: rgba(168, 85, 247, 0.2); color: #d8b4fe; }
        .q-type { font-size: 0.68rem; font-weight: 800; padding: 0.18rem 0.5rem; border-radius: 4px; background: var(--bg-glass-strong); color: var(--text-primary); }

        .cbt-section-bar {
          display: flex; align-items: center; gap: 0.55rem; padding: 0.55rem 1.25rem;
          background: var(--bg-secondary); border-bottom: 1px solid var(--border-subtle); overflow-x: auto;
        }
        .sec-pill {
          padding: 0.42rem 0.85rem; border-radius: 999px; border: 1px solid var(--border-medium);
          background: var(--bg-card); color: var(--text-secondary); font-size: 0.78rem; font-weight: 700;
          cursor: pointer; white-space: nowrap; transition: all 0.15s ease;
        }
        .sec-pill.active-gs { background: rgba(245, 158, 11, 0.18); border-color: #f59e0b; color: #fcd34d; }
        .sec-pill.active-music { background: rgba(139, 92, 246, 0.22); border-color: #8b5cf6; color: #ddd6fe; }

        .q-stem-card {
          background: var(--exam-card-bg); border: 1px solid var(--border-medium);
          border-radius: var(--radius-lg); padding: 1.35rem 1.5rem;
          display: flex; flex-direction: column; gap: 0.75rem;
        }
        .q-stem-en { font-size: 1.05rem; line-height: 1.65; color: var(--text-primary); font-weight: 600; white-space: pre-wrap; margin: 0; }
        .q-stem-hi {
          font-size: 1.02rem; line-height: 1.7; color: #e2e8f0;
          padding-top: 0.65rem; border-top: 1px dashed var(--border-subtle); white-space: pre-wrap; margin: 0;
        }

        .mcq-options { display: flex; flex-direction: column; gap: 0.65rem; }
        .mcq-opt {
          display: flex; align-items: flex-start; gap: 0.85rem; text-align: left;
          padding: 0.9rem 1.1rem; background: var(--bg-card); border: 1.5px solid var(--border-medium);
          border-radius: var(--radius-md); color: var(--text-primary); cursor: pointer; font-family: inherit;
          transition: all 0.15s ease;
        }
        .mcq-opt:hover { border-color: #8b5cf6; background: var(--bg-card-hover); }
        .mcq-opt.selected { border-color: #8b5cf6; background: rgba(139, 92, 246, 0.14); }
        .opt-letter {
          width: 28px; height: 28px; border-radius: 50%; background: var(--bg-glass-strong);
          display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 0.82rem; flex-shrink: 0; margin-top: 0.1rem;
        }
        .mcq-opt.selected .opt-letter { background: #8b5cf6; color: #fff; }
        .opt-copy { display: flex; flex-direction: column; gap: 0.25rem; flex: 1; min-width: 0; }
        .opt-text-en { font-size: 0.95rem; line-height: 1.48; }
        .opt-text-hi { font-size: 0.92rem; line-height: 1.5; color: var(--text-secondary); }

        .cbt-action-bar {
          margin-top: auto; padding-top: 1.1rem; border-top: 1px solid var(--border-subtle);
          display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.65rem;
        }
        .action-left, .action-right { display: flex; gap: 0.55rem; flex-wrap: wrap; }
        :global(.btn-marked-active) { border-color: #a855f7 !important; color: #c084fc !important; background: rgba(168, 85, 247, 0.15) !important; }

        .cbt-palette-pane {
          background: var(--nav-panel-bg); border-left: 1px solid var(--border-medium);
          padding: 1.15rem; display: flex; flex-direction: column; gap: 0.9rem;
          position: sticky; top: 61px; height: calc(100vh - 61px); overflow-y: auto;
        }
        .palette-head { display: flex; justify-content: space-between; align-items: center; }
        .mobile-close { display: none; background: none; border: none; color: var(--text-primary); font-size: 1.2rem; cursor: pointer; }
        .palette-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.45rem; }
        .ps-box {
          padding: 0.45rem 0.3rem; border-radius: var(--radius-sm); text-align: center;
          display: flex; flex-direction: column; background: var(--bg-card); border: 1px solid var(--border-subtle);
        }
        .ps-box strong { font-size: 1rem; }
        .ps-box span { font-size: 0.64rem; color: var(--text-muted); }
        .ps-box.answered strong { color: #22c55e; }
        .ps-box.marked strong { color: #a855f7; }

        .palette-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 0.4rem; }
        .p-btn {
          height: 36px; border-radius: 6px; border: 1px solid var(--nav-bubble-default-border);
          background: var(--nav-bubble-default-bg); color: var(--nav-bubble-default-text);
          font-size: 0.8rem; font-weight: 700; cursor: pointer;
        }
        .p-btn.st-answered { background: #16a34a; border-color: #22c55e; color: #fff; }
        .p-btn.st-marked { background: #7e22ce; border-color: #a855f7; color: #fff; }
        .p-btn.st-ans-marked { background: #7e22ce; border: 2px solid #22c55e; color: #fff; }
        .p-btn.st-visited { background: rgba(239, 68, 68, 0.2); border-color: rgba(239, 68, 68, 0.45); color: #fca5a5; }
        .p-btn.current { outline: 2px solid #a78bfa; outline-offset: 1px; }
        .palette-submit-btn { margin-top: auto; width: 100%; }

        .mobile-palette-fab {
          display: none; position: fixed; bottom: 16px; right: 16px; z-index: 60;
          padding: 0.7rem 1.1rem; border-radius: 999px; background: #8b5cf6; color: #fff;
          font-weight: 800; font-size: 0.84rem; border: none; box-shadow: var(--shadow-lg); cursor: pointer;
        }

        .modal-backdrop {
          position: fixed; inset: 0; background: rgba(0, 0, 0, 0.72); backdrop-filter: blur(6px);
          z-index: 200; display: flex; align-items: center; justify-content: center; padding: 1rem;
        }
        .confirm-card {
          background: var(--modal-bg); border: 1px solid var(--border-medium);
          border-radius: var(--radius-xl); padding: 1.75rem; max-width: 440px; width: 100%; text-align: center;
        }
        .confirm-sub { color: var(--text-secondary); font-size: 0.9rem; margin: 0.5rem 0 1.25rem; }
        .confirm-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.65rem; margin-bottom: 1.5rem; }
        .confirm-grid div { background: var(--bg-card); padding: 0.75rem 0.5rem; border-radius: var(--radius-md); border: 1px solid var(--border-subtle); }
        .confirm-grid strong { display: block; font-size: 1.35rem; }
        .confirm-grid span { font-size: 0.72rem; color: var(--text-muted); }
        .confirm-actions { display: flex; justify-content: center; gap: 0.75rem; flex-wrap: wrap; }

        @media (max-width: 960px) {
          .cbt-body { grid-template-columns: 1fr; }
          .cbt-palette-pane {
            position: fixed; top: 0; right: -100%; bottom: 0; height: 100vh; width: min(320px, 90vw);
            z-index: 120; transition: right 0.25s ease; box-shadow: var(--shadow-lg);
          }
          .cbt-palette-pane.open { right: 0; }
          .mobile-close { display: block; }
          .mobile-palette-fab { display: inline-flex; align-items: center; gap: 0.35rem; }
          .cbt-question-pane { padding: 1rem 0.95rem 5.5rem; gap: 0.9rem; }
        }
        @media (max-width: 600px) {
          .cbt-topbar { padding: 0.55rem 0.75rem; gap: 0.5rem; }
          .cbt-top-meta strong { max-width: 115px; font-size: 0.8rem; }
          .cbt-top-meta span { font-size: 0.64rem; max-width: 125px; }
          .cbt-timer { padding: 0.22rem 0.55rem; }
          .timer-val { font-size: 0.84rem; }
          .cbt-submit-top { display: none; }
          .q-stem-card { padding: 1rem; }
          .q-stem-en, .q-stem-hi { font-size: 0.95rem; line-height: 1.55; }
          .mcq-opt { padding: 0.78rem 0.85rem; gap: 0.65rem; }
          .opt-text-en, .opt-text-hi { font-size: 0.88rem; }
          .cbt-action-bar { flex-direction: column; align-items: stretch; }
          .action-left, .action-right { width: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem; }
          .action-left :global(.btn), .action-right :global(.btn) { width: 100%; justify-content: center; padding: 0.68rem 0.65rem; font-size: 0.84rem; }
          .confirm-card { padding: 1.35rem 1rem; }
          .confirm-actions { flex-direction: column-reverse; }
          .confirm-actions :global(.btn) { width: 100%; justify-content: center; }
        }
      `}</style>
    </div>
  );
}
