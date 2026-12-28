'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useTheme } from '@/lib/context/theme-context';
import SebiStemRenderer, { SebiInlineText } from '@/components/sebi/SebiStemRenderer';

interface P2Question {
  number: number;
  id: string;
  subjectCode: string;
  subjectName: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard';
  text: string;
  options: string[];
  marks: number;
}

interface P2AttemptPayload {
  attemptId: string;
  quizTitle: string;
  quizDate: string;
  isUntimed?: boolean;
  isCustomQuiz?: boolean;
  expiresAt: string;
  serverNow: string;
  totalQuestions: number;
  draftAnswers: Record<string, string>;
  timeSpentByQuestion?: Record<string, number>;
  markedQuestionNumbers: number[];
  visitedQuestionNumbers: number[];
  questions: P2Question[];
}

function fmtClock(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export default function SebiPhase2ExamPage() {
  const params = useParams();
  const attemptId = params.attemptId as string;
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();

  const [attempt, setAttempt] = useState<P2AttemptPayload | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [timeSpent, setTimeSpent] = useState<Record<string, number>>({});
  const [markedSet, setMarkedSet] = useState<Set<number>>(new Set());
  const [visitedSet, setVisitedSet] = useState<Set<number>>(new Set([1]));
  const [secondsLeft, setSecondsLeft] = useState(180 * 60);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);
  const [saveLabel, setSaveLabel] = useState('Saved');
  const [error, setError] = useState<string | null>(null);

  const answersRef = useRef(answers);
  const timeSpentRef = useRef(timeSpent);
  const markedRef = useRef(markedSet);
  const currentIdxRef = useRef(currentIdx);
  const deadlineRef = useRef(0);
  const autoRef = useRef(false);
  useEffect(() => { answersRef.current = answers; }, [answers]);
  useEffect(() => { timeSpentRef.current = timeSpent; }, [timeSpent]);
  useEffect(() => { markedRef.current = markedSet; }, [markedSet]);
  useEffect(() => { currentIdxRef.current = currentIdx; }, [currentIdx]);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/sebi/attempts/${attemptId}`, { cache: 'no-store' });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load Phase II exam');
        if (data.redirectToResult) { router.replace(data.redirectToResult); return; }
        const skew = new Date(data.serverNow).getTime() - Date.now();
        deadlineRef.current = new Date(data.expiresAt).getTime() - skew;
        setSecondsLeft(Math.max(0, Math.floor((deadlineRef.current - Date.now()) / 1000)));
        setAttempt(data);
        setAnswers(data.draftAnswers || {});
        setTimeSpent(data.timeSpentByQuestion || {});
        setMarkedSet(new Set(data.markedQuestionNumbers || []));
        setVisitedSet(new Set(data.visitedQuestionNumbers || [1]));
      } catch (e: any) {
        setError(e.message);
      } finally {
        setIsLoading(false);
      }
    })();
  }, [attemptId, router]);

  const submitQuiz = useCallback(async (isAuto = false) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setShowConfirm(false);
    try {
      const res = await fetch(`/api/sebi/attempts/${attemptId}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          answers: answersRef.current,
          timeSpentByQuestion: timeSpentRef.current,
          markedQuestionNumbers: Array.from(markedRef.current),
          autoSubmitted: isAuto,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Submit failed');
      router.replace(json.redirectToResult || `/sebi/phase2/${attemptId}/result`);
    } catch (e: any) {
      setError(e.message);
      setIsSubmitting(false);
      autoRef.current = false;
    }
  }, [attemptId, isSubmitting, router]);

  useEffect(() => {
    if (!attempt || isSubmitting) return;
    const id = setInterval(() => {
      const qNum = attempt.questions[currentIdxRef.current]?.number;
      if (qNum) {
        setTimeSpent((prev) => ({ ...prev, [String(qNum)]: (prev[String(qNum)] || 0) + 1 }));
      }
      if (!attempt.isUntimed) {
        const rem = Math.max(0, Math.floor((deadlineRef.current - Date.now()) / 1000));
        setSecondsLeft(rem);
        if (rem <= 0 && !autoRef.current) { autoRef.current = true; submitQuiz(true); }
      }
    }, 1000);
    return () => clearInterval(id);
  }, [attempt, isSubmitting, submitQuiz]);

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const persist = useCallback((a: Record<string, string>, m: Set<number>, v: Set<number>) => {
    setSaveLabel('Saving...');
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        await fetch(`/api/sebi/attempts/${attemptId}/save`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            answers: a,
            timeSpentByQuestion: timeSpentRef.current,
            markedQuestionNumbers: Array.from(m),
            visitedQuestionNumbers: Array.from(v),
          }),
        });
        setSaveLabel('Saved');
      } catch { setSaveLabel('Offline'); }
    }, 350);
  }, [attemptId]);

  if (isLoading) return <div className="container" style={{ padding: '4rem 1rem', textAlign: 'center' }}><div className="spinner" style={{ margin: '0 auto 1rem' }} /><p>Loading SEBI Phase II Paper 2 (IT MCQs)...</p></div>;
  if (error || !attempt) return <div className="container" style={{ padding: '4rem 1rem', textAlign: 'center' }}><p style={{ color: 'var(--color-incorrect)', marginBottom: '1rem' }}>⚠️ {error || 'Exam not found'}</p><button type="button" className="btn btn-primary" onClick={() => router.push('/sebi/quiz?paper=SEBI_P2_P2')}>← Back to SEBI Quiz</button></div>;

  const q = attempt.questions[currentIdx];
  if (!q) return <div className="container" style={{ padding: '4rem 1rem', textAlign: 'center' }}><p>No questions found.</p><button type="button" className="btn btn-primary" onClick={() => router.push('/sebi/quiz?paper=SEBI_P2_P2')}>← Back</button></div>;

  const currentVal = answers[String(q.number)] || '';
  const isMarked = markedSet.has(q.number);
  const attemptedCount = Object.values(answers).filter(Boolean).length;
  const unattemptedCount = attempt.questions.length - attemptedCount;
  const isUrgent = secondsLeft <= 600;

  const goTo = (idx: number) => {
    const safe = Math.max(0, Math.min(attempt.questions.length - 1, idx));
    const nv = new Set(visitedSet); nv.add(attempt.questions[safe].number);
    setVisitedSet(nv); setCurrentIdx(safe); setMobilePaletteOpen(false);
    persist(answers, markedSet, nv);
  };

  const pick = (letter: string) => {
    const next = { ...answers };
    if (!letter) delete next[String(q.number)]; else next[String(q.number)] = letter;
    const nv = new Set(visitedSet); nv.add(q.number);
    setAnswers(next); setVisitedSet(nv); persist(next, markedSet, nv);
  };

  const toggleMark = () => {
    const nm = new Set(markedSet);
    if (nm.has(q.number)) nm.delete(q.number); else nm.add(q.number);
    setMarkedSet(nm); persist(answers, nm, visitedSet);
  };

  return (
    <div className="shell">
      <header className="topbar">
        <div className="tb-left">
          <span className="badge-sebi">SEBI P2</span>
          <div className="tb-meta">
            <strong>Phase II • Paper 2 – IT (MCQ)</strong>
            <span>Q{q.number}/{attempt.questions.length} • +1.0 / −0.25 • {saveLabel}</span>
          </div>
        </div>
        <div className="tb-right">
          <div className={`timer ${!attempt.isUntimed && isUrgent ? 'urgent' : ''}`}>
            <span>{attempt.isUntimed ? 'MODE' : 'TIME LEFT'}</span>
            <strong>{attempt.isUntimed ? 'UNTIMED' : fmtClock(secondsLeft)}</strong>
          </div>
          <button type="button" className="theme-toggle-btn" onClick={toggleTheme}>{theme === 'dark' ? '☀️' : '🌙'}</button>
          <button type="button" className="btn btn-primary sub-top" onClick={() => setShowConfirm(true)}>Submit</button>
        </div>
      </header>

      <div className="body">
        <main className="q-pane">
          <div className="q-meta">
            <span className="pill">Q{q.number} of {attempt.questions.length}</span>
            <span className="subj">{q.subjectName} — {q.topic}</span>
            <span className="marks">+1.0 | −0.25</span>
            <span className={`diff d-${q.difficulty}`}>{q.difficulty.toUpperCase()}</span>
          </div>

          <div className="stem-card">
            <SebiStemRenderer text={q.text} />
          </div>

          <div className="opts">
            {q.options.map((opt, idx) => {
              const letter = String.fromCharCode(65 + idx);
              const body = opt.replace(/^[(\s]*[A-Ea-e][).:\s]+\s*/, '').trim();
              const sel = currentVal === letter;
              return (
                <button key={letter} type="button" className={`opt ${sel ? 'sel' : ''}`} onClick={() => pick(letter)}>
                  <span className="ol">{letter}</span>
                  <span className="ot"><SebiInlineText text={body || opt} /></span>
                </button>
              );
            })}
          </div>

          <div className="actions">
            <div className="ag">
              <button type="button" className={`btn btn-secondary ${isMarked ? 'mrk' : ''}`} onClick={toggleMark}>
                {isMarked ? '★ Marked' : '☆ Mark for Review'}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => pick('')}>Clear</button>
            </div>
            <div className="ag">
              <button type="button" className="btn btn-secondary" disabled={currentIdx === 0} onClick={() => goTo(currentIdx - 1)}>← Prev</button>
              {currentIdx < attempt.questions.length - 1 ? (
                <button type="button" className="btn btn-primary" onClick={() => goTo(currentIdx + 1)}>Save &amp; Next →</button>
              ) : (
                <button type="button" className="btn btn-primary" onClick={() => setShowConfirm(true)}>Submit Paper</button>
              )}
            </div>
          </div>
        </main>

        <aside className={`palette ${mobilePaletteOpen ? 'open' : ''}`}>
          <div className="pal-head">
            <strong>Phase II Palette ({attempt.questions.length} Qs)</strong>
            <button type="button" className="m-close" onClick={() => setMobilePaletteOpen(false)}>✕</button>
          </div>
          <div className="pal-stats">
            <div className="ps ok"><strong>{attemptedCount}</strong><span>Answered</span></div>
            <div className="ps"><strong>{unattemptedCount}</strong><span>Left</span></div>
            <div className="ps mk"><strong>{markedSet.size}</strong><span>Marked</span></div>
          </div>
          <div className="pal-grid">
            {attempt.questions.map((item, idx) => {
              const has = Boolean(answers[String(item.number)]);
              const mk = markedSet.has(item.number);
              const vis = visitedSet.has(item.number);
              const cls = has && mk ? 'am' : mk ? 'mk' : has ? 'ans' : vis ? 'vis' : 'nv';
              return (
                <button key={item.id} type="button" className={`pb ${cls} ${idx === currentIdx ? 'cur' : ''}`} onClick={() => goTo(idx)}>
                  {item.number}
                </button>
              );
            })}
          </div>
          <button type="button" className="btn btn-primary pal-sub" onClick={() => setShowConfirm(true)}>
            Submit ({attemptedCount}/{attempt.questions.length})
          </button>
        </aside>
      </div>

      {mobilePaletteOpen && <div className="pal-scrim" onClick={() => setMobilePaletteOpen(false)} aria-hidden="true" />}

      <button type="button" className="fab" onClick={() => setMobilePaletteOpen(true)}>
        Palette ({attemptedCount}/{attempt.questions.length})
      </button>

      {showConfirm && (
        <div className="modal-bg">
          <div className="modal">
            <h3>Submit Phase II – Paper 2 (IT)?</h3>
            <p className="m-sub">Time remaining: <strong>{fmtClock(secondsLeft)}</strong> • Marking: +1.0 / −0.25</p>
            <div className="m-grid">
              <div><strong>{attemptedCount}</strong><span>Answered</span></div>
              <div><strong>{unattemptedCount}</strong><span>Skipped</span></div>
              <div><strong>{markedSet.size}</strong><span>Marked</span></div>
            </div>
            <div className="m-acts">
              <button type="button" className="btn btn-secondary" onClick={() => setShowConfirm(false)} disabled={isSubmitting}>Continue</button>
              <button type="button" className="btn btn-primary" onClick={() => submitQuiz(false)} disabled={isSubmitting}>
                {isSubmitting ? 'Submitting...' : 'Confirm & Submit'}
              </button>
            </div>
          </div>
        </div>
      )}

      <style jsx>{`
        .shell { min-height: 100vh; display: flex; flex-direction: column; background: var(--bg-primary); }
        .topbar { position: sticky; top: 0; z-index: 50; display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; padding: 0.65rem 1.2rem; background: var(--header-bg); border-bottom: 1px solid var(--border-medium); backdrop-filter: blur(14px); }
        .tb-left { display: flex; align-items: center; gap: 0.7rem; min-width: 0; }
        .badge-sebi { background: #7c3aed; color: #fff; font-size: 0.7rem; font-weight: 800; padding: 0.25rem 0.55rem; border-radius: 6px; flex-shrink: 0; }
        .tb-meta { display: flex; flex-direction: column; min-width: 0; }
        .tb-meta strong { font-size: 0.9rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .tb-meta span { font-size: 0.72rem; color: var(--text-muted); white-space: nowrap; }
        .tb-right { display: flex; align-items: center; gap: 0.55rem; flex-shrink: 0; }
        .timer { display: flex; flex-direction: column; align-items: center; padding: 0.24rem 0.8rem; border-radius: 6px; background: #2e1065; border: 1px solid #8b5cf6; color: #fff; }
        .timer.urgent { background: #7f1d1d; border-color: #ef4444; }
        .timer span { font-size: 0.54rem; font-weight: 700; opacity: 0.8; }
        .timer strong { font-family: monospace; font-size: 0.96rem; }
        .sub-top { padding: 0.45rem 0.9rem; font-size: 0.84rem; }

        .body { flex: 1; display: grid; grid-template-columns: 1fr 312px; max-width: 1420px; width: 100%; margin: 0 auto; }
        .q-pane { padding: 1.4rem 1.6rem 3rem; display: flex; flex-direction: column; gap: 1rem; min-width: 0; }
        .q-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 0.45rem; }
        .pill { font-size: 0.76rem; font-weight: 800; padding: 0.22rem 0.65rem; border-radius: 999px; background: rgba(139, 92, 246, 0.16); color: #c4b5fd; }
        .subj { font-size: 0.82rem; color: var(--text-secondary); font-weight: 600; flex: 1; min-width: 120px; }
        .marks { font-size: 0.72rem; font-weight: 800; color: #fbbf24; background: rgba(245, 158, 11, 0.14); padding: 0.18rem 0.5rem; border-radius: 4px; }
        .diff { font-size: 0.66rem; font-weight: 800; padding: 0.16rem 0.45rem; border-radius: 4px; }
        .d-easy { background: rgba(34, 197, 94, 0.15); color: #4ade80; }
        .d-medium { background: rgba(245, 158, 11, 0.15); color: #fbbf24; }
        .d-hard { background: rgba(239, 68, 68, 0.15); color: #f87171; }

        .stem-card { background: var(--exam-card-bg); border: 1px solid var(--border-medium); border-radius: var(--radius-lg); padding: 1.25rem 1.4rem; font-size: 0.98rem; line-height: 1.6; min-width: 0; }
        .opts { display: flex; flex-direction: column; gap: 0.6rem; }
        .opt { display: flex; align-items: flex-start; gap: 0.8rem; text-align: left; padding: 0.85rem 1rem; min-height: 48px; background: var(--bg-card); border: 1.5px solid var(--border-medium); border-radius: var(--radius-md); color: var(--text-primary); cursor: pointer; font-family: inherit; min-width: 0; }
        .opt:hover { border-color: #8b5cf6; }
        .opt.sel { border-color: #8b5cf6; background: rgba(139, 92, 246, 0.14); }
        .ol { width: 26px; height: 26px; border-radius: 50%; background: var(--bg-glass-strong); display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 0.8rem; flex-shrink: 0; }
        .opt.sel .ol { background: #8b5cf6; color: #fff; }
        .ot { font-size: 0.93rem; line-height: 1.48; white-space: pre-wrap; word-break: break-word; min-width: 0; }

        .actions { margin-top: auto; padding-top: 1rem; border-top: 1px solid var(--border-subtle); display: flex; justify-content: space-between; gap: 0.6rem; flex-wrap: wrap; }
        .ag { display: flex; gap: 0.5rem; flex-wrap: wrap; }
        :global(.mrk) { border-color: #a855f7 !important; color: #c084fc !important; background: rgba(168, 85, 247, 0.15) !important; }

        .palette { background: var(--nav-panel-bg); border-left: 1px solid var(--border-medium); padding: 1.05rem; display: flex; flex-direction: column; gap: 0.8rem; position: sticky; top: 58px; height: calc(100vh - 58px); overflow-y: auto; }
        .pal-head { display: flex; justify-content: space-between; align-items: center; }
        .m-close { display: none; background: none; border: none; color: var(--text-primary); font-size: 1.2rem; cursor: pointer; }
        .pal-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.4rem; }
        .ps { padding: 0.45rem 0.25rem; border-radius: 6px; text-align: center; background: var(--bg-card); border: 1px solid var(--border-subtle); display: flex; flex-direction: column; }
        .ps strong { font-size: 1rem; } .ps span { font-size: 0.64rem; color: var(--text-muted); }
        .ps.ok strong { color: #22c55e; } .ps.mk strong { color: #a855f7; }
        .pal-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 0.34rem; }
        .pb { height: 32px; border-radius: 6px; border: 1px solid var(--nav-bubble-default-border); background: var(--nav-bubble-default-bg); color: var(--nav-bubble-default-text); font-size: 0.74rem; font-weight: 700; cursor: pointer; }
        .pb.ans { background: #16a34a; border-color: #22c55e; color: #fff; }
        .pb.mk { background: #7e22ce; border-color: #a855f7; color: #fff; }
        .pb.am { background: #7e22ce; border: 2px solid #22c55e; color: #fff; }
        .pb.vis { background: rgba(239, 68, 68, 0.2); border-color: rgba(239, 68, 68, 0.4); color: #fca5a5; }
        .pb.cur { outline: 2px solid #a78bfa; outline-offset: 1px; }
        .pal-sub { margin-top: auto; width: 100%; }

        .fab { display: none; position: fixed; bottom: calc(16px + env(safe-area-inset-bottom, 0px)); right: 14px; z-index: 60; padding: 0.72rem 1.05rem; min-height: 44px; align-items: center; border-radius: 999px; background: #7c3aed; color: #fff; font-weight: 800; font-size: 0.84rem; border: none; box-shadow: var(--shadow-lg); cursor: pointer; }
        .pal-scrim { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.55); z-index: 110; }
        .modal-bg { position: fixed; inset: 0; background: rgba(0, 0, 0, 0.72); z-index: 200; display: flex; align-items: center; justify-content: center; padding: 1rem; }
        .modal { background: var(--modal-bg); border: 1px solid var(--border-medium); border-radius: var(--radius-xl); padding: 1.65rem; max-width: 440px; width: 100%; text-align: center; }
        .m-sub { color: var(--text-secondary); font-size: 0.88rem; margin: 0.45rem 0 1.15rem; }
        .m-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.6rem; margin-bottom: 1.35rem; }
        .m-grid div { background: var(--bg-card); padding: 0.7rem 0.4rem; border-radius: var(--radius-md); border: 1px solid var(--border-subtle); }
        .m-grid strong { display: block; font-size: 1.3rem; } .m-grid span { font-size: 0.72rem; color: var(--text-muted); }
        .m-acts { display: flex; gap: 0.7rem; justify-content: center; flex-wrap: wrap; }

        @media (max-width: 960px) {
          .body { grid-template-columns: 1fr; }
          .palette { position: fixed; top: 0; right: -100%; bottom: 0; height: 100dvh; width: min(320px, 90vw); z-index: 120; transition: right 0.25s ease; padding-bottom: calc(1.05rem + env(safe-area-inset-bottom, 0px)); }
          .pb { height: 38px; }
          .palette.open { right: 0; }
          .m-close { display: block; min-width: 36px; min-height: 36px; }
          .fab { display: inline-flex; }
          .q-pane { padding: 1rem 0.85rem calc(5.5rem + env(safe-area-inset-bottom, 0px)); }
        }
        @media (max-width: 600px) {
          .topbar { padding: 0.5rem 0.7rem; }
          .tb-meta strong { max-width: 118px; font-size: 0.78rem; }
          .tb-meta span { font-size: 0.62rem; }
          .sub-top { display: none; }
          .actions { flex-direction: column; align-items: stretch; }
          .ag { width: 100%; display: grid; grid-template-columns: 1fr 1fr; }
          .ag :global(.btn) { width: 100%; justify-content: center; font-size: 0.82rem; padding: 0.65rem 0.5rem; }
          .m-acts { flex-direction: column-reverse; }
          .m-acts :global(.btn) { width: 100%; }
        }
      `}</style>
    </div>
  );
}
