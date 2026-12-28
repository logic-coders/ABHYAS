'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  isValidSebiPaperCode,
  SEBI_P1_SUBJECTS,
  SEBI_P2_SUBJECTS,
  SebiCodingLanguage,
  SebiPaperCode,
} from '@/lib/types';
import PointWiseExplanation from '@/components/gate/PointWiseExplanation';
import SebiStemRenderer, { SebiInlineText } from '@/components/sebi/SebiStemRenderer';
import { formatPlainPreviewText } from '@/lib/utils/math-format';

function SebiPracticeContent() {
  const sp = useSearchParams();
  const initPaper = (sp.get('paper') || '').toUpperCase();
  const initMode = sp.get('mode') || 'history';

  const [paperCode, setPaperCode] = useState<SebiPaperCode>(
    isValidSebiPaperCode(initPaper) ? initPaper : 'SEBI_P1_P2'
  );
  const [mode, setMode] = useState<'history' | 'incorrect' | 'solved' | 'bookmarked'>(
    ['history', 'incorrect', 'solved', 'bookmarked'].includes(initMode) ? (initMode as any) : 'history'
  );
  const [solvedStatus, setSolvedStatus] = useState<'unsolved' | 'solved' | 'all'>(
    initMode === 'solved' ? 'solved' : initMode === 'bookmarked' ? 'all' : 'unsolved'
  );
  const [date, setDate] = useState('');
  const [subject, setSubject] = useState('ALL');
  const [difficulty, setDifficulty] = useState('');
  const [tier, setTier] = useState('');
  const [page, setPage] = useState(1);

  const [stats, setStats] = useState<any>(null);
  const [dates, setDates] = useState<any[]>([]);
  const [questions, setQuestions] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [openId, setOpenId] = useState<string | null>(null);
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [codeLangs, setCodeLangs] = useState<Record<string, SebiCodingLanguage>>({});
  const [feedback, setFeedback] = useState<Record<string, any>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const subjects = paperCode === 'SEBI_P2_P2' ? SEBI_P2_SUBJECTS : SEBI_P1_SUBJECTS;

  const loadStats = useCallback(async () => {
    const res = await fetch(`/api/sebi/practice/stats?paper=${paperCode}`, { cache: 'no-store' });
    if (res.ok) setStats(await res.json());
  }, [paperCode]);

  const loadQuestions = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ paper: paperCode, mode, solvedStatus, page: String(page), limit: '20' });
      if (date) qs.set('date', date);
      if (subject && subject !== 'ALL') qs.set('subject', subject);
      if (difficulty) qs.set('difficulty', difficulty);
      if (tier && paperCode === 'SEBI_P2_P2') qs.set('tier', tier);
      const res = await fetch(`/api/sebi/practice/questions?${qs.toString()}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load questions');
      setQuestions(json.questions || []);
      setTotal(json.total || 0);
      setTotalPages(json.totalPages || 1);
      setDates(json.availableDates || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsLoading(false);
    }
  }, [paperCode, mode, solvedStatus, date, subject, difficulty, tier, page]);

  useEffect(() => { loadStats(); }, [loadStats]);
  useEffect(() => { loadQuestions(); }, [loadQuestions]);

  const switchPaper = (next: SebiPaperCode) => {
    setPaperCode(next);
    setSubject('ALL');
    setDate('');
    setTier('');
    setPage(1);
    setOpenId(null);
  };

  const toggleBm = async (id: string) => {
    const res = await fetch('/api/sebi/bookmarks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionId: id, action: 'toggle' }),
    });
    if (!res.ok) return;
    const j = await res.json();
    setQuestions((p) => p.map((q) => (q.id === id ? { ...q, isBookmarked: j.bookmarked } : q)));
    loadStats();
  };

  const submitAnswer = async (q: any) => {
    const isCoding = q.questionType === 'CODING';
    const lang: SebiCodingLanguage = codeLangs[q.id] || 'python';
    const ans = isCoding ? (picks[q.id] ?? q.codingSpec?.starterCode?.[lang] ?? '') : picks[q.id];
    if (!ans) return;
    setBusyId(q.id);
    try {
      const res = await fetch('/api/sebi/practice/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId: q.id, selectedAnswer: ans, language: lang }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to check answer');
      setFeedback((p) => ({ ...p, [q.id]: json }));
      if (json.isCorrect) setQuestions((p) => p.map((x) => (x.id === q.id ? { ...x, isSolved: true } : x)));
      loadStats();
    } catch (e: any) {
      alert(e.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="container page-wrapper wrap">
      <div className="head">
        <span className="badge">🎯 SEBI GRADE A – IT • SEPARATE QUESTION BANKS</span>
        <h1>SEBI IT Practice Hub</h1>
        <p className="sub">Practice Phase I (50-MCQ banks, +2/−0.5) and Phase II (100-MCQ banks, +1/−0.25) completely independently without affecting daily streaks. Questions shown here are modelled practice items unless marked official.</p>
        <div style={{ marginTop: '0.6rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <a href={`/sebi/quiz?paper=${paperCode}`} className="btn btn-secondary" style={{ fontSize: '0.8rem', padding: '0.42rem 0.75rem', textDecoration: 'none' }}>
            🎯 Launch Custom / Adaptive Drill →
          </a>
          <a href="/sebi/dashboard" className="btn btn-ghost" style={{ fontSize: '0.8rem', padding: '0.42rem 0.75rem', textDecoration: 'none' }}>
            ← 3-Module Dashboard
          </a>
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="stats">
          <div className="sc"><span>Unsolved</span><strong>{stats.unsolvedCount}</strong></div>
          <div className="sc ok"><span>Solved</span><strong>{stats.solvedCount}</strong></div>
          <div className="sc bad"><span>Wrong</span><strong>{stats.incorrectCount}</strong></div>
          <div className="sc info"><span>Bookmarks</span><strong>{stats.bookmarksCount}</strong></div>
          <div className="sc acc"><span>Accuracy</span><strong>{stats.accuracy}%</strong></div>
        </div>
      )}

      {/* Dropdown-only filter bar */}
      <div className="filters">
        <div className="ff span2">
          <label>IT Paper (Separate Bank)</label>
          <select className="form-select" value={paperCode} onChange={(e) => switchPaper(e.target.value as SebiPaperCode)}>
            <option value="SEBI_P1_P2">Phase I • Paper 2 (50 IT MCQs, +2/−0.5)</option>
            <option value="SEBI_P2_P2">Phase II • Paper 2 (100 IT MCQs, +1/−0.25)</option>
          </select>
        </div>
        <div className="ff">
          <label>Section</label>
          <select className="form-select" value={mode} onChange={(e) => { setMode(e.target.value as any); setPage(1); }}>
            <option value="history">All Historical</option>
            <option value="incorrect">Incorrect ({stats?.incorrectCount ?? 0})</option>
            <option value="solved">Solved ({stats?.solvedCount ?? 0})</option>
            <option value="bookmarked">Bookmarked ({stats?.bookmarksCount ?? 0})</option>
          </select>
        </div>
        <div className="ff">
          <label>Solved Status</label>
          <select className="form-select" value={solvedStatus} onChange={(e) => { setSolvedStatus(e.target.value as any); setPage(1); }}>
            <option value="unsolved">Unsolved Only (No Repeats)</option>
            <option value="solved">Solved Only</option>
            <option value="all">All</option>
          </select>
        </div>
        <div className="ff span2">
          <label>Subject (Official Weightage)</label>
          <select className="form-select" value={subject} onChange={(e) => { setSubject(e.target.value); setPage(1); }}>
            <option value="ALL">All Subjects</option>
            {subjects.map((s) => <option key={s.code} value={s.code}>{s.icon} {s.name} ({s.weightPercent}%)</option>)}
          </select>
        </div>
        <div className="ff">
          <label>Date</label>
          <select className="form-select" value={date} onChange={(e) => { setDate(e.target.value); setPage(1); }}>
            <option value="">All Dates</option>
            {dates.map((d) => <option key={d.date} value={d.date}>{d.date} ({d.totalQuestions})</option>)}
          </select>
        </div>
        <div className="ff">
          <label>Difficulty</label>
          <select className="form-select" value={difficulty} onChange={(e) => { setDifficulty(e.target.value); setPage(1); }}>
            <option value="">All Levels</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>
      </div>

      {error && <div className="err">⚠️ {error}</div>}
      {isLoading ? (
        <div className="skeleton" style={{ height: '220px' }} />
      ) : questions.length === 0 ? (
        <div className="empty">No published questions match these filters yet for <strong>{paperCode === 'SEBI_P2_P2' ? 'Phase II IT MCQs' : 'Phase I IT MCQs'}</strong>.</div>
      ) : (
        <>
          <div className="twrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th style={{ width: '60px' }}>Solved</th>
                  <th>Question / Problem</th>
                  <th className="hm" style={{ width: '140px' }}>Subject</th>
                  <th className="hm" style={{ width: '90px' }}>{paperCode === 'SEBI_P2_P2' ? 'Tier' : 'Diff'}</th>
                  <th className="hm" style={{ width: '100px' }}>Date</th>
                  <th style={{ width: '100px', textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {questions.map((q) => {
                  const isOpen = openId === q.id;
                  const fb = feedback[q.id];
                  const isCoding = q.questionType === 'CODING';
                  const activeLang: SebiCodingLanguage = codeLangs[q.id] || 'python';
                  return (
                    <>
                      <tr key={q.id}>
                        <td className="c"><span className={`sp ${q.isSolved ? 'y' : ''}`}>{q.isSolved ? '✓' : '○'}</span></td>
                        <td>
                          <button type="button" className="sbtn" onClick={() => setOpenId(isOpen ? null : q.id)}>
                            {isCoding ? `${q.topic} (${q.codingSpec?.maxMarks}M)` : formatPlainPreviewText(q.text)}
                          </button>
                          <div className="mchips">
                            <span>{q.subjectCode}</span>
                            <span>{isCoding ? q.codingSpec?.tier : q.difficulty}</span>
                            <span>{q.isSolved ? 'Solved' : 'Unsolved'}</span>
                          </div>
                        </td>
                        <td className="hm">{q.subjectCode}</td>
                        <td className="hm">{isCoding ? q.codingSpec?.tier : q.difficulty}</td>
                        <td className="hm">{q.generatedDate}</td>
                        <td className="ac">
                          <button type="button" className="bm" onClick={() => toggleBm(q.id)}>{q.isBookmarked ? '★' : '☆'}</button>
                          <button type="button" className="op" onClick={() => setOpenId(isOpen ? null : q.id)}>{isOpen ? 'Close' : 'Solve'}</button>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr key={`${q.id}-open`}>
                          <td colSpan={6} className="std">
                            <div className="stem"><SebiStemRenderer text={q.text} /></div>
                            {isCoding ? (
                              <div className="coding-prac">
                                <div className="ltabs">
                                  {(['python', 'java', 'cpp'] as SebiCodingLanguage[]).map((l) => (
                                    <button key={l} type="button" className={`lt ${activeLang === l ? 'on' : ''}`} onClick={() => setCodeLangs((p) => ({ ...p, [q.id]: l }))}>
                                      {l.toUpperCase()}
                                    </button>
                                  ))}
                                </div>
                                <textarea
                                  className="ca"
                                  value={picks[q.id] ?? q.codingSpec?.starterCode?.[activeLang] ?? ''}
                                  onChange={(e) => setPicks((p) => ({ ...p, [q.id]: e.target.value }))}
                                  spellCheck={false}
                                />
                                <button type="button" className="btn btn-primary" disabled={busyId === q.id} onClick={() => submitAnswer(q)}>
                                  {busyId === q.id ? 'Grading...' : 'Run AI Judge'}
                                </button>
                                {fb?.evaluation && (
                                  <div className="ev">
                                    <strong>{fb.evaluation.verdict}: {fb.evaluation.marksAwarded}/{fb.evaluation.maxMarks}M ({fb.evaluation.passedCases}/{fb.evaluation.totalCases} cases)</strong>
                                    <p>{fb.evaluation.feedback}</p>
                                  </div>
                                )}
                                {fb && <PointWiseExplanation explanation={q.explanation} />}
                                {fb && (
                                  <pre className="ref">{q.codingSpec?.referenceCode?.[activeLang] || ''}</pre>
                                )}
                              </div>
                            ) : (
                              <>
                                <div className="opts">
                                  {(q.options || []).map((opt: string, idx: number) => {
                                    const letter = String.fromCharCode(65 + idx);
                                    const body = opt.replace(/^[(\s]*[A-Ea-e][).:\s]+\s*/, '').trim();
                                    const picked = picks[q.id] === letter;
                                    const right = fb && letter === q.correctAnswer;
                                    const wrong = fb && !fb.isCorrect && fb.selectedAnswer === letter;
                                    return (
                                      <button key={letter} type="button" className={`opb ${picked ? 'p' : ''} ${right ? 'r' : ''} ${wrong ? 'w' : ''}`} onClick={() => !fb && setPicks((p) => ({ ...p, [q.id]: letter }))}>
                                        <strong>{letter}.</strong> <span><SebiInlineText text={body || opt} /></span>
                                      </button>
                                    );
                                  })}
                                </div>
                                {!fb && (
                                  <button type="button" className="btn btn-primary" disabled={!picks[q.id] || busyId === q.id} onClick={() => submitAnswer(q)}>
                                    {busyId === q.id ? 'Checking...' : paperCode === 'SEBI_P1_P2' ? 'Check Answer (+2 / −0.5)' : 'Check Answer (+1 / −0.25)'}
                                  </button>
                                )}
                                {fb && (
                                  <PointWiseExplanation
                                    explanation={fb.explanation || q.explanation}
                                    correctAnswer={q.correctAnswer}
                                    questionType="MCQ"
                                    feedback={{ selectedAnswer: fb.selectedAnswer, isCorrect: fb.isCorrect, markedSolved: fb.isCorrect }}
                                  />
                                )}
                              </>
                            )}
                          </td>
                        </tr>
                      )}
                    </>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="pager">
            <span>Page {page} / {totalPages} ({total} total)</span>
            <div>
              <button type="button" className="btn btn-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Prev</button>
              <button type="button" className="btn btn-secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next →</button>
            </div>
          </div>
        </>
      )}

      <style jsx>{`
        .wrap { max-width: 1120px; margin: 0 auto; }
        .head { margin-bottom: 1.15rem; }
        .badge { display: inline-block; font-size: 0.7rem; font-weight: 800; color: #10b981; background: rgba(16, 185, 129, 0.14); border: 1px solid rgba(16, 185, 129, 0.35); padding: 0.18rem 0.6rem; border-radius: 999px; margin-bottom: 0.45rem; }
        h1 { font-size: clamp(1.45rem, 4vw, 1.9rem); font-weight: 800; margin-bottom: 0.25rem; }
        .sub { font-size: 0.88rem; color: var(--text-secondary); }
        .stats { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 0.6rem; margin-bottom: 1rem; }
        .sc { background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: 8px; padding: 0.7rem; text-align: center; }
        .sc span { display: block; font-size: 0.66rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; }
        .sc strong { font-size: 1.25rem; }
        .sc.ok strong { color: #4ade80; } .sc.bad strong { color: #f87171; } .sc.info strong { color: #60a5fa; } .sc.acc strong { color: #10b981; }
        .filters { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.6rem; padding: 0.9rem; background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: 10px; margin-bottom: 1rem; }
        .ff { display: flex; flex-direction: column; gap: 0.22rem; min-width: 0; }
        .ff label { font-size: 0.66rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; }
        .ff :global(.form-select) { width: 100%; min-width: 0; padding: 0.55rem 2rem 0.55rem 0.7rem; font-size: 0.82rem; }
        .err { padding: 0.8rem; border-radius: 8px; background: var(--color-incorrect-bg); color: var(--color-incorrect); margin-bottom: 1rem; }
        .empty { padding: 2rem; text-align: center; background: var(--bg-card); border: 1px dashed var(--border-medium); border-radius: 10px; color: var(--text-secondary); }
        .twrap { background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: 10px; overflow-x: auto; -webkit-overflow-scrolling: touch; max-width: 100%; }
        .tbl { width: 100%; border-collapse: collapse; text-align: left; }
        .tbl th { font-size: 0.7rem; text-transform: uppercase; color: var(--text-muted); padding: 0.7rem 0.8rem; border-bottom: 1px solid var(--border-subtle); }
        .tbl td { padding: 0.7rem 0.8rem; border-bottom: 1px solid var(--border-subtle); font-size: 0.84rem; vertical-align: middle; }
        .c { text-align: center; }
        .sp { display: inline-flex; width: 22px; height: 22px; border-radius: 50%; align-items: center; justify-content: center; background: var(--bg-glass-strong); color: var(--text-muted); font-weight: 800; font-size: 0.76rem; }
        .sp.y { background: rgba(34, 197, 94, 0.2); color: #4ade80; }
        .sbtn { background: none; border: none; color: var(--text-primary); text-align: left; font-family: inherit; font-weight: 600; font-size: 0.86rem; cursor: pointer; padding: 0; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        .mchips { display: none; gap: 0.3rem; flex-wrap: wrap; margin-top: 0.3rem; }
        .mchips span { font-size: 0.64rem; font-weight: 700; padding: 0.1rem 0.4rem; border-radius: 4px; background: var(--bg-glass-strong); color: var(--text-secondary); }
        .ac { text-align: right; white-space: nowrap; }
        .bm { background: none; border: none; color: #f59e0b; font-size: 1rem; cursor: pointer; margin-right: 0.3rem; }
        .op { padding: 0.32rem 0.65rem; border-radius: 6px; border: 1px solid rgba(16, 185, 129, 0.4); background: rgba(16, 185, 129, 0.14); color: #34d399; font-size: 0.75rem; font-weight: 700; cursor: pointer; }
        .std { padding: 1rem !important; background: rgba(255, 255, 255, 0.015); max-width: 100%; }
        .stem { white-space: pre-wrap; font-size: 0.92rem; line-height: 1.55; margin-bottom: 0.75rem; min-width: 0; overflow-wrap: anywhere; }
        .opts { display: flex; flex-direction: column; gap: 0.4rem; margin-bottom: 0.75rem; min-width: 0; }
        .opb { display: flex; gap: 0.5rem; text-align: left; padding: 0.65rem 0.8rem; min-height: 44px; border-radius: 6px; border: 1.5px solid var(--border-subtle); background: var(--bg-glass); color: var(--text-primary); font-family: inherit; cursor: pointer; min-width: 0; overflow-wrap: anywhere; }
        .opb.p { border-color: #10b981; background: rgba(16, 185, 129, 0.14); }
        .opb.r { border-color: #22c55e; background: rgba(34, 197, 94, 0.14); }
        .opb.w { border-color: #ef4444; background: rgba(239, 68, 68, 0.12); }
        .coding-prac { display: flex; flex-direction: column; gap: 0.65rem; }
        .ltabs { display: flex; gap: 0.35rem; }
        .lt { padding: 0.3rem 0.65rem; border-radius: 5px; border: 1px solid var(--border-medium); background: var(--bg-card); color: var(--text-secondary); font-size: 0.74rem; font-weight: 700; cursor: pointer; }
        .lt.on { background: #7c3aed; border-color: #7c3aed; color: #fff; }
        .ca { width: 100%; min-height: 220px; background: #0d1117; color: #e6edf3; border: 1px solid var(--border-medium); border-radius: 8px; padding: 0.75rem; font-family: monospace; font-size: 0.82rem; }
        .ev { padding: 0.75rem; border-radius: 6px; background: var(--bg-glass); border: 1px solid var(--border-medium); font-size: 0.84rem; }
        .ref { background: #0d1117; color: #e6edf3; padding: 0.75rem; border-radius: 8px; overflow-x: auto; font-size: 0.78rem; }
        .pager { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.6rem; margin-top: 1rem; font-size: 0.82rem; color: var(--text-muted); }
        .pager div { display: flex; gap: 0.45rem; }

        @media (max-width: 768px) {
          .stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .sc.acc { grid-column: span 2; }
          .filters { grid-template-columns: repeat(2, minmax(0, 1fr)); padding: 0.7rem; }
          .span2 { grid-column: span 2; }
          .hm, .tbl th:first-child, .tbl td.c { display: none; }
          .tbl td { padding: 0.65rem 0.6rem; }
          .mchips { display: flex; }
          .ac { display: flex; flex-direction: column; align-items: flex-end; gap: 0.35rem; }
          .op { min-height: 36px; padding: 0.35rem 0.7rem; }
          .bm { margin-right: 0; min-width: 32px; min-height: 32px; }
          .std { padding: 0.8rem 0.65rem !important; }
          .pager { flex-direction: column; align-items: stretch; text-align: center; }
          .pager div { width: 100%; display: grid; grid-template-columns: 1fr 1fr; }
          .pager :global(.btn) { width: 100%; justify-content: center; }
        }
      `}</style>
    </div>
  );
}

export default function SebiPracticePage() {
  return (
    <Suspense fallback={<div className="container page-wrapper">Loading SEBI IT Practice...</div>}>
      <SebiPracticeContent />
    </Suspense>
  );
}
