'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';

function countWords(txt: string): number {
  const c = String(txt || '').trim();
  return c ? c.split(/\s+/).filter(Boolean).length : 0;
}

function fmtClock(sec: number): string {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export default function SebiEnglishSimulatorPage() {
  const params = useParams<{ submissionId: string }>();
  const submissionId = params?.submissionId || '';

  const [doc, setDoc] = useState<any>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [err, setErr] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(3600);
  const autoSubmitRef = useRef(false);
  const tasksRef = useRef<any[]>([]);
  tasksRef.current = tasks;

  const loadSubmission = useCallback(async () => {
    if (!submissionId) return;
    try {
      const res = await fetch(`/api/sebi/english/${submissionId}`, { cache: 'no-store' });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'Failed to load submission');
      setDoc(j);
      setTasks(j.tasks || []);
      if (j.expiresAt && j.serverNow) {
        const diff = Math.floor((new Date(j.expiresAt).getTime() - new Date(j.serverNow).getTime()) / 1000);
        setSecondsLeft(Math.max(0, diff));
      }
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setIsLoading(false);
    }
  }, [submissionId]);

  useEffect(() => { loadSubmission(); }, [loadSubmission]);

  const buildPayload = useCallback(() => ({
    tasks: tasksRef.current.map((t) => ({
      taskIndex: t.taskIndex,
      responseText: t.responseText || '',
      titleInput: t.titleInput || '',
      mcqAnswers: (t.mcqQuestions || []).map((m: any) => ({ idx: m.idx, selectedAnswer: m.selectedAnswer || '' })),
      subAnswers: (t.subQuestions || []).map((s: any) => ({ idx: s.idx, responseText: s.responseText || '' })),
    })),
  }), []);

  const saveDraft = useCallback(async (silent = true) => {
    if (!doc || doc.status !== 'IN_PROGRESS') return;
    try {
      const res = await fetch(`/api/sebi/english/${submissionId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildPayload()),
      });
      if (res.ok) setSavedMsg(`Saved ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
      else if (!silent) setErr('Autosave failed.');
    } catch {
      if (!silent) setErr('Network issue while saving.');
    }
  }, [doc, submissionId, buildPayload]);

  const submitFinal = useCallback(async () => {
    if (isSubmitting || !doc || doc.status !== 'IN_PROGRESS') return;
    setIsSubmitting(true);
    setConfirmOpen(false);
    setErr('');
    try {
      const res = await fetch(`/api/sebi/english/${submissionId}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildPayload()),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'Evaluation failed');
      await loadSubmission();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setIsSubmitting(false);
    }
  }, [isSubmitting, doc, submissionId, buildPayload, loadSubmission]);

  // Countdown timer + auto-submit on zero
  useEffect(() => {
    if (!doc || doc.status !== 'IN_PROGRESS') return;
    const t = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (!autoSubmitRef.current) {
            autoSubmitRef.current = true;
            submitFinal();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [doc, submitFinal]);

  // Autosave every 15s
  useEffect(() => {
    if (!doc || doc.status !== 'IN_PROGRESS') return;
    const a = setInterval(() => saveDraft(true), 15000);
    return () => clearInterval(a);
  }, [doc, saveDraft]);

  const updateTask = (idx: number, patch: Record<string, any>) => {
    setTasks((prev) => prev.map((t) => (t.taskIndex === idx ? { ...t, ...patch } : t)));
  };

  if (isLoading) return <div className="sim-shell"><p className="sim-msg">Loading English Descriptive Studio...</p></div>;
  if (!doc) return <div className="sim-shell"><p className="sim-msg err">⚠️ {err || 'Not found'}</p></div>;

  const isActive = doc.status === 'IN_PROGRESS';
  const task = tasks[activeIdx] || tasks[0];

  /* ─────────────────────── ACTIVE DISTRACTION-FREE SIMULATOR ─────────────────────── */
  if (isActive && task) {
    const wc = countWords(task.responseText || '');
    const inBand =
      task.targetMinWords > 0 && task.targetMaxWords > 0
        ? wc >= task.targetMinWords && wc <= task.targetMaxWords
        : wc > 0;
    const wcClass = wc === 0 ? '' : inBand ? 'ok' : wc > task.targetMaxWords ? 'over' : 'under';

    return (
      <div className="sim-shell">
        <header className="sim-bar">
          <div>
            <span className="sb-tag">SEBI PHASE II · PAPER 1 ENGLISH</span>
            <strong>{doc.mode.replace(/_/g, ' ').toUpperCase()} ({doc.totalMaxMarks}M)</strong>
          </div>
          <div className="sb-right">
            {savedMsg && <span className="save-pill">{savedMsg}</span>}
            <button type="button" onClick={() => saveDraft(false)} className="btn-save">Save Draft</button>
            <div className={`timer ${secondsLeft <= 300 ? 'warn' : ''}`}>{fmtClock(secondsLeft)}</div>
            <button type="button" onClick={() => setConfirmOpen(true)} disabled={isSubmitting} className="btn-sub">
              {isSubmitting ? 'Evaluating...' : 'Submit Paper'}
            </button>
          </div>
        </header>

        {tasks.length > 1 && (
          <div className="task-tabs">
            {tasks.map((t) => (
              <button key={t.taskIndex} type="button" onClick={() => setActiveIdx(t.taskIndex)} className={`tt ${t.taskIndex === activeIdx ? 'active' : ''}`}>
                {t.taskIndex + 1}. {t.taskType.toUpperCase()} ({t.maxMarks}M)
              </button>
            ))}
          </div>
        )}

        {err && <p className="sim-err">⚠️ {err}</p>}

        <main className="sim-body">
          <div className="prompt-pane">
            <span className="pp-type">{task.taskType.toUpperCase()} · {task.maxMarks} Marks</span>
            <h2>{task.title}</h2>
            <p className="pp-inst">{task.promptText}</p>
            {task.passageText && (
              <div className="passage-box">
                <h4>Original Passage</h4>
                <p>{task.passageText}</p>
              </div>
            )}
          </div>

          <div className="write-pane">
            {(task.taskType === 'essay' || task.taskType === 'precis') && (
              <>
                {task.taskType === 'precis' && (
                  <label className="title-lbl">
                    <span>Proposed Précis Title (4–7 words)</span>
                    <input
                      type="text"
                      value={task.titleInput || ''}
                      onChange={(e) => updateTask(task.taskIndex, { titleInput: e.target.value })}
                      placeholder="Enter concise thematic title..."
                    />
                  </label>
                )}
                <div className="wc-bar">
                  <span className={`wc-pill ${wcClass}`}>
                    {wc} words{task.targetMinWords ? ` · Target ${task.targetMinWords}–${task.targetMaxWords}w` : ''}
                  </span>
                  {task.taskType === 'precis' && (
                    <span className="wc-hint">{inBand ? 'Within ~1/3rd band' : wc > task.targetMaxWords ? 'Trim excess words!' : 'Keep paraphrasing central points'}</span>
                  )}
                </div>
                <textarea
                  className="editor"
                  value={task.responseText || ''}
                  onChange={(e) => updateTask(task.taskIndex, { responseText: e.target.value })}
                  placeholder={task.taskType === 'precis' ? 'Write your third-person précis strictly from the passage...' : 'Type your structured analytical essay here...'}
                />
              </>
            )}

            {task.taskType === 'comprehension' && (
              <div className="comp-box">
                {(task.mcqQuestions || []).length > 0 && (
                  <div>
                    <h3>Part A — Passage-Based MCQs</h3>
                    {task.mcqQuestions.map((m: any) => (
                      <div key={m.idx} className="cmcq">
                        <p><strong>Q{m.idx + 1}.</strong> {m.question}</p>
                        <div className="cmcq-opts">
                          {m.options.map((o: string) => {
                            const letter = o.trim().slice(0, 1).toUpperCase();
                            return (
                              <button
                                key={o}
                                type="button"
                                onClick={() => {
                                  const nextMcqs = task.mcqQuestions.map((x: any) => x.idx === m.idx ? { ...x, selectedAnswer: letter } : x);
                                  updateTask(task.taskIndex, { mcqQuestions: nextMcqs });
                                }}
                                className={`copt ${m.selectedAnswer === letter ? 'picked' : ''}`}
                              >
                                {o}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {(task.subQuestions || []).length > 0 && (
                  <div>
                    <h3>Part B — Descriptive Comprehension Questions</h3>
                    {task.subQuestions.map((sq: any) => (
                      <div key={sq.idx} className="csq">
                        <p><strong>Q{sq.idx + 1} ({sq.skillTag} · {sq.marks}M):</strong> {sq.question}</p>
                        <textarea
                          rows={4}
                          value={sq.responseText || ''}
                          onChange={(e) => {
                            const nextSq = task.subQuestions.map((x: any) => x.idx === sq.idx ? { ...x, responseText: e.target.value } : x);
                            updateTask(task.taskIndex, { subQuestions: nextSq });
                          }}
                          placeholder="Answer concisely in your own words using only facts from the passage..."
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </main>

        {confirmOpen && (
          <div className="modal-bg">
            <div className="modal">
              <h3>Submit for AI Diagnostic Evaluation?</h3>
              <p>Once submitted, you cannot edit answers. Model answers, comparison notes, and 7-criterion diagnostic scores will unlock immediately after evaluation (~15–30s).</p>
              <div className="m-btns">
                <button type="button" onClick={() => setConfirmOpen(false)} className="btn-save">Continue Writing</button>
                <button type="button" onClick={submitFinal} className="btn-sub">Confirm Submit</button>
              </div>
            </div>
          </div>
        )}

        <style jsx>{`
          .sim-shell { min-height: 100vh; background: var(--bg-primary); color: var(--text-primary); display: flex; flex-direction: column; padding-bottom: env(safe-area-inset-bottom, 0px); overflow-x: clip; }
          .sim-bar { position: sticky; top: 0; z-index: 20; display: flex; justify-content: space-between; align-items: center; gap: 0.65rem; flex-wrap: wrap; padding: 0.7rem 1rem; background: var(--bg-card); border-bottom: 1px solid var(--border-subtle); backdrop-filter: blur(12px); }
          .sb-tag { display: block; font-size: 0.65rem; font-weight: 800; letter-spacing: 0.08em; color: #10b981; }
          .sb-right { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
          .save-pill { font-size: 0.72rem; color: var(--text-muted); }
          .timer { font-family: ui-monospace, monospace; font-weight: 800; font-size: 0.96rem; padding: 0.35rem 0.65rem; border-radius: 8px; background: rgba(99,102,241,0.14); color: #818cf8; }
          .timer.warn { background: rgba(239,68,68,0.18); color: #ef4444; }
          .btn-save { padding: 0.48rem 0.8rem; min-height: 40px; border-radius: 8px; border: 1px solid var(--border-subtle); background: var(--bg-secondary); color: var(--text-primary); cursor: pointer; font-weight: 600; font-size: 0.82rem; }
          .btn-sub { padding: 0.48rem 0.95rem; min-height: 40px; border-radius: 8px; border: none; background: linear-gradient(135deg, #10b981, #059669); color: #fff; cursor: pointer; font-weight: 700; font-size: 0.84rem; }
          .task-tabs { display: flex; gap: 0.4rem; padding: 0.55rem 0.9rem; background: var(--bg-secondary); border-bottom: 1px solid var(--border-subtle); overflow-x: auto; -webkit-overflow-scrolling: touch; }
          .tt { padding: 0.45rem 0.8rem; min-height: 38px; border-radius: 8px; border: 1px solid var(--border-subtle); background: var(--bg-card); color: var(--text-secondary); font-weight: 700; font-size: 0.78rem; cursor: pointer; white-space: nowrap; flex-shrink: 0; }
          .tt.active { background: #6366f1; color: #fff; border-color: transparent; }
          .sim-err { margin: 0.6rem 1rem; color: #ef4444; font-size: 0.85rem; }
          .sim-body { flex: 1; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); gap: 1rem; padding: 1rem 1.25rem 2rem; max-width: 1400px; width: 100%; margin: 0 auto; min-width: 0; }
          .prompt-pane, .write-pane { background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: 12px; padding: 1.15rem; display: flex; flex-direction: column; gap: 0.7rem; min-width: 0; }
          .pp-type { font-size: 0.72rem; font-weight: 800; color: #818cf8; }
          .prompt-pane h2 { margin: 0; font-size: 1.18rem; }
          .pp-inst { margin: 0; font-size: 0.88rem; color: var(--text-secondary); line-height: 1.5; white-space: pre-wrap; }
          .passage-box { padding: 0.9rem; border-radius: 10px; background: var(--bg-secondary); font-size: 0.88rem; line-height: 1.65; min-width: 0; }
          .passage-box h4 { margin: 0 0 0.4rem 0; font-size: 0.8rem; color: var(--text-muted); text-transform: uppercase; }
          .passage-box p { margin: 0; white-space: pre-wrap; }
          .title-lbl { display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.78rem; color: var(--text-secondary); min-width: 0; }
          .title-lbl input { width: 100%; padding: 0.6rem 0.75rem; border-radius: 8px; background: var(--bg-secondary); border: 1px solid var(--border-subtle); color: var(--text-primary); }
          .wc-bar { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
          .wc-pill { font-size: 0.78rem; font-weight: 700; padding: 0.22rem 0.6rem; border-radius: 99px; background: var(--bg-secondary); }
          .wc-pill.ok { background: rgba(16,185,129,0.16); color: #10b981; }
          .wc-pill.under { background: rgba(245,158,11,0.16); color: #f59e0b; }
          .wc-pill.over { background: rgba(239,68,68,0.16); color: #ef4444; }
          .wc-hint { font-size: 0.75rem; color: var(--text-muted); }
          .editor { flex: 1; min-height: 360px; width: 100%; resize: vertical; padding: 0.95rem; border-radius: 10px; background: var(--bg-secondary); border: 1px solid var(--border-subtle); color: var(--text-primary); font-size: 16px; line-height: 1.65; font-family: inherit; }
          .comp-box { display: flex; flex-direction: column; gap: 1rem; min-width: 0; }
          .comp-box h3 { margin: 0 0 0.5rem 0; font-size: 0.95rem; }
          .cmcq { padding: 0.75rem; border-radius: 9px; background: var(--bg-secondary); margin-bottom: 0.65rem; min-width: 0; }
          .cmcq p { margin: 0 0 0.45rem 0; font-size: 0.87rem; }
          .cmcq-opts { display: flex; flex-direction: column; gap: 0.35rem; }
          .copt { text-align: left; padding: 0.6rem 0.75rem; min-height: 44px; border-radius: 7px; border: 1px solid var(--border-subtle); background: var(--bg-card); color: var(--text-primary); cursor: pointer; font-size: 0.83rem; overflow-wrap: anywhere; }
          .copt.picked { border-color: #6366f1; background: rgba(99,102,241,0.16); }
          .csq { margin-bottom: 0.75rem; }
          .csq p { margin: 0 0 0.35rem 0; font-size: 0.86rem; }
          .csq textarea { width: 100%; padding: 0.65rem; border-radius: 8px; background: var(--bg-secondary); border: 1px solid var(--border-subtle); color: var(--text-primary); font-family: inherit; font-size: 16px; }
          .modal-bg { position: fixed; inset: 0; background: rgba(0,0,0,0.65); display: flex; align-items: center; justify-content: center; padding: 1rem; z-index: 50; }
          .modal { max-width: 440px; width: 100%; background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: 14px; padding: 1.3rem; }
          .modal h3 { margin: 0 0 0.5rem 0; }
          .modal p { margin: 0 0 1rem 0; font-size: 0.88rem; color: var(--text-secondary); }
          .m-btns { display: flex; justify-content: flex-end; gap: 0.5rem; flex-wrap: wrap; }
          .sim-msg { padding: 2rem; text-align: center; }
          .sim-msg.err { color: #ef4444; }
          @media (max-width: 900px) {
            .sim-body { grid-template-columns: minmax(0, 1fr); padding: 0.8rem 0.75rem 2.5rem; gap: 0.8rem; }
            .prompt-pane, .write-pane { padding: 0.9rem; }
            .editor { min-height: 260px; }
          }
          @media (max-width: 600px) {
            .sim-bar { padding: 0.6rem 0.75rem; }
            .sim-bar > div:first-child { flex: 1 1 100%; display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; }
            .sb-right { width: 100%; display: grid; grid-template-columns: auto 1fr 1fr; align-items: center; }
            .save-pill { display: none; }
            .timer { text-align: center; font-size: 0.88rem; }
            .btn-save, .btn-sub { width: 100%; text-align: center; font-size: 0.8rem; padding: 0.48rem 0.5rem; }
            .m-btns { flex-direction: column-reverse; }
            .m-btns button { width: 100%; }
          }
        `}</style>
      </div>
    );
  }

  /* ─────────────────────── POST-SUBMISSION DIAGNOSTIC REPORT ─────────────────────── */
  return (
    <div className="container page-wrapper rep-wrap">
      <div className="rep-head glass-card">
        <div>
          <span className="sb-tag">EVALUATION REPORT · {doc.status}</span>
          <h1>{doc.totalScore} / {doc.totalMaxMarks} ({doc.percentage}%)</h1>
          <p className="eh-muted">
            {doc.mode.replace(/_/g, ' ').toUpperCase()}
            {typeof doc.essayScore === 'number' ? ` • Essay: ${doc.essayScore}` : ''}
            {typeof doc.precisScore === 'number' ? ` • Précis: ${doc.precisScore}` : ''}
            {typeof doc.comprehensionScore === 'number' ? ` • Comp: ${doc.comprehensionScore}` : ''}
            {typeof doc.grammarScoreOutOf10 === 'number' ? ` • Grammar: ${doc.grammarScoreOutOf10}/10` : ''}
          </p>
          {(doc.recurringWeaknesses || []).length > 0 && (
            <div className="tags-row">
              {doc.recurringWeaknesses.map((w: string) => <span key={w} className="wtag">{w}</span>)}
            </div>
          )}
        </div>
        <div className="rep-links">
          <Link href="/sebi/english" className="btn-save">← English Studio</Link>
          <Link href="/sebi/dashboard" className="btn-sub">Dashboard</Link>
        </div>
      </div>

      {doc.status === 'EVALUATION_FAILED' && (
        <div className="glass-card rep-card"><p style={{ color: '#ef4444' }}>⚠️ {doc.evaluationError || 'Evaluation failed.'}</p></div>
      )}

      {tasks.map((t) => {
        const ev = t.evaluation;
        return (
          <section key={t.taskIndex} className="glass-card rep-card">
            <div className="rt-head">
              <div>
                <span className="pp-type">{t.taskType.toUpperCase()}</span>
                <h2>{t.title}</h2>
              </div>
              {ev && <strong className="rt-score">{ev.score} / {ev.maxMarks}</strong>}
            </div>
            {ev?.rubricDisclaimer && <p className="disc">{ev.rubricDisclaimer}</p>}
            {ev?.overallSummary && <p className="sum">{ev.overallSummary}</p>}

            {/* ESSAY REPORT */}
            {t.taskType === 'essay' && ev && (
              <>
                <div className="param-grid">
                  {(ev.parameters || []).map((p: any) => (
                    <div key={p.key} className="pbox">
                      <div className="pbox-top"><strong>{p.label} ({p.weight}%)</strong><span>{p.scoreOutOf10}/10</span></div>
                      <small><strong>Weakness:</strong> {p.whatWasWeak}</small>
                      <small><strong>Why it matters:</strong> {p.whyItWasWeak}</small>
                      <small className="fix"><strong>How to improve:</strong> {p.howToImprove}</small>
                    </div>
                  ))}
                </div>
                {ev.grammarCorrections?.length > 0 && (
                  <div className="sub-sec"><h4>Grammar &amp; Punctuation Corrections</h4><ul>{ev.grammarCorrections.map((g: any, i: number) => <li key={i}><s>{g.original}</s> → <strong>{g.corrected}</strong> <em>({g.reason})</em></li>)}</ul></div>
                )}
                {ev.weakConstructions?.length > 0 && <div className="sub-sec"><h4>Weak Sentence Constructions</h4><ul>{ev.weakConstructions.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>}
                {ev.repetitivePhrases?.length > 0 && <div className="sub-sec"><h4>Repetitive Phrases</h4><ul>{ev.repetitivePhrases.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>}
                {ev.weakArguments?.length > 0 && <div className="sub-sec"><h4>Weak Arguments</h4><ul>{ev.weakArguments.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>}
                {ev.missingPerspectives?.length > 0 && <div className="sub-sec"><h4>Missing Perspectives</h4><ul>{ev.missingPerspectives.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>}
                {ev.factualInaccuracies?.length > 0 && <div className="sub-sec"><h4>Factual Inaccuracies Flagged</h4><ul>{ev.factualInaccuracies.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>}
                {ev.vocabularyUpgrades?.length > 0 && <div className="sub-sec"><h4>Vocabulary Upgrades</h4><ul>{ev.vocabularyUpgrades.map((v: any, i: number) => <li key={i}><code>{v.original}</code> → <strong>{v.suggested}</strong> ({v.context})</li>)}</ul></div>}
                {ev.betterSentenceAlternatives?.length > 0 && <div className="sub-sec"><h4>Stronger Sentence Alternatives</h4><ul>{ev.betterSentenceAlternatives.map((b: any, i: number) => <li key={i}><em>{b.original}</em> → <strong>{b.improved}</strong> ({b.note})</li>)}</ul></div>}
                <div className="cmp-grid">
                  <div className="cmp-box"><h4>Improved Introduction</h4><p>{ev.improvedIntroduction}</p></div>
                  <div className="cmp-box"><h4>Improved Conclusion</h4><p>{ev.improvedConclusion}</p></div>
                </div>
                {ev.nextAttemptRecommendations?.length > 0 && <div className="sub-sec"><h4>Next Attempt Checklist</h4><ul>{ev.nextAttemptRecommendations.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>}
                <div className="cmp-grid">
                  <div className="cmp-box"><h4>Your Submitted Response ({countWords(t.responseText || '')}w)</h4><p className="ws">{t.responseText}</p></div>
                  <div className="cmp-box model"><h4>Model Essay Comparison</h4><p className="ws">{t.modelAnswer || ev.modelEssay}</p></div>
                </div>
              </>
            )}

            {/* PRECIS REPORT */}
            {t.taskType === 'precis' && ev && (
              <>
                <p className="sum"><strong>Word Count:</strong> {ev.wordCount}w (Target {ev.targetMinWords}–{ev.targetMaxWords}w) — {ev.withinWordLimit ? '✅ Compliant' : '⚠️ Out of target band'} · <strong>Title Feedback:</strong> {ev.titleFeedback}</p>
                <div className="param-grid">
                  {(ev.parameters || []).map((p: any) => (
                    <div key={p.key} className="pbox">
                      <div className="pbox-top"><strong>{p.label} ({p.weight}%)</strong><span>{p.scoreOutOf10}/10</span></div>
                      <small>{p.feedback}</small>
                    </div>
                  ))}
                </div>
                {ev.copiedPhrases?.length > 0 && <div className="sub-sec"><h4>Copied Phrases (Paraphrase These!)</h4><ul>{ev.copiedPhrases.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>}
                {ev.omittedCoreIdeas?.length > 0 && <div className="sub-sec"><h4>Omitted Core Ideas</h4><ul>{ev.omittedCoreIdeas.map((x: string, i: number) => <li key={i}>{x}</li>)}</ul></div>}
                <div className="cmp-grid three">
                  <div className="cmp-box"><h4>Original Passage</h4><p className="ws">{t.passageText}</p></div>
                  <div className="cmp-box"><h4>Your Précis ({t.titleInput || 'No Title'})</h4><p className="ws">{t.responseText}</p></div>
                  <div className="cmp-box model"><h4>Model Précis ({t.modelTitle})</h4><p className="ws">{t.modelAnswer}</p></div>
                </div>
              </>
            )}

            {/* COMPREHENSION REPORT */}
            {t.taskType === 'comprehension' && ev && (
              <>
                {(ev.mcqResults || []).length > 0 && (
                  <div className="sub-sec">
                    <h4>Part A — MCQ Results ({ev.mcqScore}/{ev.mcqMax})</h4>
                    {ev.mcqResults.map((m: any) => (
                      <div key={m.idx} className={`pbox ${m.isCorrect ? 'ok' : 'bad'}`}>
                        <strong>Q{m.idx + 1}. {m.isCorrect ? '✅' : '❌'} You: {m.selectedAnswer || '—'} · Ans: {m.correctAnswer}</strong>
                        <small>{m.question}</small>
                        <small className="fix">{m.explanation}</small>
                      </div>
                    ))}
                  </div>
                )}
                {(ev.descriptiveResults || []).length > 0 && (
                  <div className="sub-sec">
                    <h4>Part B — Descriptive Results ({ev.descriptiveScore}/{ev.descriptiveMax})</h4>
                    {ev.descriptiveResults.map((d: any) => (
                      <div key={d.idx} className="pbox">
                        <div className="pbox-top"><strong>Q{d.idx + 1} · {d.skillTag}</strong><span>{d.marksAwarded}/{d.maxMarks}</span></div>
                        <small>{d.question}</small>
                        <small><strong>Feedback:</strong> {d.feedback}</small>
                        <small className="fix"><strong>Key Model Point:</strong> {d.modelPoint}</small>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        );
      })}

      <style jsx>{`
        .rep-wrap { max-width: 1120px; display: flex; flex-direction: column; gap: 1rem; min-width: 0; }
        .rep-head { padding: 1.25rem; display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap; min-width: 0; }
        .sb-tag { font-size: 0.72rem; font-weight: 800; color: #10b981; letter-spacing: 0.06em; }
        .rep-head h1 { margin: 0.2rem 0; font-size: clamp(1.5rem, 5vw, 2rem); }
        .eh-muted { color: var(--text-secondary); margin: 0; font-size: 0.88rem; }
        .tags-row { display: flex; gap: 0.35rem; flex-wrap: wrap; margin-top: 0.5rem; }
        .wtag { font-size: 0.72rem; font-weight: 700; padding: 0.18rem 0.55rem; border-radius: 6px; background: rgba(245,158,11,0.14); color: #f59e0b; }
        .rep-links { display: flex; gap: 0.5rem; flex-wrap: wrap; }
        .btn-save { padding: 0.5rem 0.9rem; min-height: 40px; display: inline-flex; align-items: center; justify-content: center; border-radius: 8px; border: 1px solid var(--border-subtle); background: var(--bg-secondary); color: var(--text-primary); text-decoration: none; font-weight: 600; font-size: 0.84rem; }
        .btn-sub { padding: 0.5rem 0.9rem; min-height: 40px; display: inline-flex; align-items: center; justify-content: center; border-radius: 8px; background: #6366f1; color: #fff; text-decoration: none; font-weight: 700; font-size: 0.84rem; }
        .rep-card { padding: 1.25rem; display: flex; flex-direction: column; gap: 0.9rem; min-width: 0; }
        .rt-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 0.75rem; flex-wrap: wrap; }
        .pp-type { font-size: 0.72rem; font-weight: 800; color: #818cf8; }
        .rt-head h2 { margin: 0.15rem 0 0 0; font-size: 1.2rem; }
        .rt-score { font-size: 1.25rem; color: #10b981; }
        .disc { margin: 0; font-size: 0.78rem; color: var(--text-muted); font-style: italic; }
        .sum { margin: 0; font-size: 0.9rem; color: var(--text-primary); line-height: 1.5; }
        .param-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.7rem; }
        .pbox { padding: 0.8rem; border-radius: 9px; background: var(--bg-secondary); border: 1px solid var(--border-subtle); display: flex; flex-direction: column; gap: 0.3rem; min-width: 0; }
        .pbox.ok { border-color: rgba(16,185,129,0.4); }
        .pbox.bad { border-color: rgba(239,68,68,0.4); }
        .pbox-top { display: flex; justify-content: space-between; gap: 0.4rem; flex-wrap: wrap; font-size: 0.84rem; }
        .pbox small { font-size: 0.8rem; color: var(--text-secondary); line-height: 1.45; overflow-wrap: anywhere; }
        .pbox small.fix { color: #10b981; }
        .sub-sec h4 { margin: 0 0 0.4rem 0; font-size: 0.92rem; }
        .sub-sec ul { margin: 0; padding-left: 1.2rem; display: flex; flex-direction: column; gap: 0.3rem; font-size: 0.84rem; color: var(--text-secondary); }
        .cmp-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0.8rem; }
        .cmp-grid.three { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        .cmp-box { padding: 0.9rem; border-radius: 10px; background: var(--bg-secondary); border: 1px solid var(--border-subtle); min-width: 0; }
        .cmp-box.model { border-color: rgba(16,185,129,0.4); background: rgba(16,185,129,0.06); }
        .cmp-box h4 { margin: 0 0 0.4rem 0; font-size: 0.84rem; color: var(--text-primary); }
        .cmp-box p { margin: 0; font-size: 0.84rem; line-height: 1.6; color: var(--text-secondary); overflow-wrap: anywhere; }
        .ws { white-space: pre-wrap; }
        @media (max-width: 900px) {
          .param-grid, .cmp-grid, .cmp-grid.three { grid-template-columns: minmax(0, 1fr); }
          .rep-head, .rep-card { padding: 0.95rem; }
          .rep-links { width: 100%; display: grid; grid-template-columns: 1fr 1fr; }
          .btn-save, .btn-sub { width: 100%; }
        }
      `}</style>
    </div>
  );
}
