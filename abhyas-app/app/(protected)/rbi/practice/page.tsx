'use client';

import { useState, useEffect, useCallback } from 'react';
import { RBI_SUBJECTS } from '@/lib/types/rbi';
import PointWiseExplanation from '@/components/gate/PointWiseExplanation';

export default function RbiPracticePage() {
  const [mode, setMode] = useState<'history' | 'incorrect' | 'solved' | 'bookmarked'>('history');
  const [solvedStatus, setSolvedStatus] = useState<'unsolved' | 'solved' | 'all'>('unsolved');
  const [subject, setSubject] = useState('ALL');
  const [difficulty, setDifficulty] = useState('');
  const [page, setPage] = useState(1);
  const [stats, setStats] = useState<any>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<Record<string, any>>({});

  const loadStats = useCallback(async () => {
    const res = await fetch('/api/rbi/practice/stats', { cache: 'no-store' });
    if (res.ok) setStats(await res.json());
  }, []);

  const loadQuestions = useCallback(async () => {
    setIsLoading(true);
    const qs = new URLSearchParams({ mode, solvedStatus, page: String(page), limit: '20' });
    if (subject !== 'ALL') qs.set('subject', subject);
    if (difficulty) qs.set('difficulty', difficulty);
    const res = await fetch(`/api/rbi/practice/questions?${qs.toString()}`, { cache: 'no-store' });
    if (res.ok) {
      const j = await res.json();
      setQuestions(j.questions || []);
      setTotal(j.total || 0);
      setTotalPages(j.totalPages || 1);
    }
    setIsLoading(false);
  }, [mode, solvedStatus, subject, difficulty, page]);

  useEffect(() => { loadStats(); }, [loadStats]);
  useEffect(() => { loadQuestions(); }, [loadQuestions]);

  const toggleBm = async (id: string) => {
    const res = await fetch('/api/rbi/bookmarks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionId: id }),
    });
    if (!res.ok) return;
    const j = await res.json();
    setQuestions((p) => p.map((q) => (q.id === id ? { ...q, isBookmarked: j.bookmarked } : q)));
    loadStats();
  };

  const checkAns = async (q: any) => {
    const sel = picks[q.id];
    if (!sel) return;
    const res = await fetch('/api/rbi/practice/answer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionId: q.id, selectedAnswer: sel }),
    });
    if (!res.ok) return;
    const j = await res.json();
    setFeedback((p) => ({ ...p, [q.id]: j }));
    if (j.isCorrect) setQuestions((p) => p.map((x) => (x.id === q.id ? { ...x, isSolved: true } : x)));
    loadStats();
  };

  return (
    <div className="container page-wrapper wrap">
      <div className="head">
        <span className="badge">📝 RBI PAPER I QUESTION BANK</span>
        <h1>Practice Hub (No-Repeat Solved Filter)</h1>
        <p className="sub">Revise historical mock &amp; topic-drill questions by subject, difficulty, solved status, or bookmarks without affecting official streaks.</p>
      </div>

      {stats && (
        <div className="stats">
          <div className="sc"><span>Unsolved</span><strong>{stats.unsolvedCount}</strong></div>
          <div className="sc ok"><span>Solved</span><strong>{stats.solvedCount}</strong></div>
          <div className="sc bad"><span>Wrong</span><strong>{stats.incorrectCount}</strong></div>
          <div className="sc info"><span>Bookmarks</span><strong>{stats.bookmarksCount}</strong></div>
          <div className="sc acc"><span>Accuracy</span><strong>{stats.accuracy}%</strong></div>
        </div>
      )}

      <div className="filters">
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
            <option value="unsolved">Unsolved Only</option>
            <option value="solved">Solved Only</option>
            <option value="all">All</option>
          </select>
        </div>
        <div className="ff">
          <label>Subject</label>
          <select className="form-select" value={subject} onChange={(e) => { setSubject(e.target.value); setPage(1); }}>
            <option value="ALL">All Subjects (QA / ENG / REAS / GA)</option>
            {RBI_SUBJECTS.map((s) => <option key={s.code} value={s.code}>{s.icon} {s.name}</option>)}
          </select>
        </div>
        <div className="ff">
          <label>Difficulty</label>
          <select className="form-select" value={difficulty} onChange={(e) => { setDifficulty(e.target.value); setPage(1); }}>
            <option value="">All Levels</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Advanced / Hard</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="skeleton" style={{ height: '220px' }} />
      ) : questions.length === 0 ? (
        <div className="empty">No RBI questions match these filters yet. Launch a 170-Q mock or custom drill from the Mock Arena.</div>
      ) : (
        <>
          <div className="twrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th style={{ width: '58px' }}>Solved</th>
                  <th>Question</th>
                  <th className="hm" style={{ width: '100px' }}>Subject</th>
                  <th className="hm" style={{ width: '90px' }}>Diff</th>
                  <th style={{ width: '100px', textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {questions.map((q) => {
                  const isOpen = openId === q.id;
                  const fb = feedback[q.id];
                  return (
                    <>
                      <tr key={q.id}>
                        <td className="c"><span className={`sp ${q.isSolved ? 'y' : ''}`}>{q.isSolved ? '✓' : '○'}</span></td>
                        <td>
                          <button type="button" className="sbtn" onClick={() => setOpenId(isOpen ? null : q.id)}>{q.text}</button>
                          <div className="mchips"><span>{q.subjectCode}</span><span>{q.difficulty}</span><span>{q.isSolved ? 'Solved' : 'Unsolved'}</span></div>
                        </td>
                        <td className="hm">{q.subjectCode}</td>
                        <td className="hm">{q.difficulty}</td>
                        <td className="ac">
                          <button type="button" className="bm" onClick={() => toggleBm(q.id)}>{q.isBookmarked ? '★' : '☆'}</button>
                          <button type="button" className="op" onClick={() => setOpenId(isOpen ? null : q.id)}>{isOpen ? 'Close' : 'Solve'}</button>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr key={`${q.id}-open`}>
                          <td colSpan={5} className="std">
                            <p className="stem">{q.text}</p>
                            <div className="opts">
                              {(q.options || []).map((opt: string, idx: number) => {
                                const letter = String.fromCharCode(65 + idx);
                                const body = opt.replace(/^[(\s]*[A-Da-d][).:\s]+\s*/, '').trim();
                                const picked = picks[q.id] === letter;
                                const right = fb && letter === q.correctAnswer;
                                const wrong = fb && !fb.isCorrect && fb.selectedAnswer === letter;
                                return (
                                  <button key={letter} type="button" className={`opb ${picked ? 'p' : ''} ${right ? 'r' : ''} ${wrong ? 'w' : ''}`} onClick={() => !fb && setPicks((p) => ({ ...p, [q.id]: letter }))}>
                                    <strong>{letter}.</strong> <span>{body || opt}</span>
                                  </button>
                                );
                              })}
                            </div>
                            {!fb && (
                              <button type="button" className="btn btn-primary" disabled={!picks[q.id]} onClick={() => checkAns(q)}>
                                Check Answer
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
        .badge { display: inline-block; font-size: 0.7rem; font-weight: 800; color: #f59e0b; background: rgba(245, 158, 11, 0.14); border: 1px solid rgba(245, 158, 11, 0.35); padding: 0.18rem 0.6rem; border-radius: 999px; margin-bottom: 0.45rem; }
        h1 { font-size: clamp(1.4rem, 4vw, 1.9rem); font-weight: 800; margin-bottom: 0.25rem; }
        .sub { font-size: 0.88rem; color: var(--text-secondary); margin-bottom: 1rem; }
        .stats { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 0.6rem; margin-bottom: 1rem; }
        .sc { background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: 8px; padding: 0.7rem; text-align: center; }
        .sc span { display: block; font-size: 0.64rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; }
        .sc strong { font-size: 1.25rem; }
        .sc.ok strong { color: #4ade80; } .sc.bad strong { color: #f87171; } .sc.info strong { color: #60a5fa; } .sc.acc strong { color: #f59e0b; }
        .filters { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.6rem; padding: 0.9rem; background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: 10px; margin-bottom: 1rem; }
        .ff { display: flex; flex-direction: column; gap: 0.2rem; }
        .ff label { font-size: 0.66rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; }
        .empty { padding: 2rem; text-align: center; background: var(--bg-card); border: 1px dashed var(--border-medium); border-radius: 10px; color: var(--text-secondary); }
        .twrap { background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: 10px; overflow-x: auto; -webkit-overflow-scrolling: touch; max-width: 100%; }
        .tbl { width: 100%; border-collapse: collapse; text-align: left; }
        .tbl th { font-size: 0.7rem; text-transform: uppercase; color: var(--text-muted); padding: 0.7rem 0.8rem; border-bottom: 1px solid var(--border-subtle); }
        .tbl td { padding: 0.7rem 0.8rem; border-bottom: 1px solid var(--border-subtle); font-size: 0.84rem; vertical-align: middle; }
        .c { text-align: center; }
        .sp { display: inline-flex; width: 22px; height: 22px; border-radius: 50%; align-items: center; justify-content: center; background: var(--bg-glass-strong); color: var(--text-muted); font-weight: 800; font-size: 0.76rem; }
        .sp.y { background: rgba(34, 197, 94, 0.2); color: #4ade80; }
        .sbtn { background: none; border: none; color: var(--text-primary); text-align: left; font-family: inherit; font-weight: 600; cursor: pointer; padding: 0; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        .mchips { display: none; gap: 0.3rem; flex-wrap: wrap; margin-top: 0.3rem; }
        .mchips span { font-size: 0.64rem; font-weight: 700; padding: 0.1rem 0.4rem; border-radius: 4px; background: var(--bg-glass-strong); color: var(--text-secondary); }
        .ac { text-align: right; white-space: nowrap; }
        .bm { background: none; border: none; color: #f59e0b; font-size: 1rem; cursor: pointer; margin-right: 0.3rem; }
        .op { padding: 0.3rem 0.65rem; border-radius: 6px; border: 1px solid rgba(245, 158, 11, 0.4); background: rgba(245, 158, 11, 0.14); color: #fbbf24; font-size: 0.75rem; font-weight: 700; cursor: pointer; }
        .std { padding: 1rem !important; background: rgba(255, 255, 255, 0.015); }
        .stem { white-space: pre-wrap; font-size: 0.92rem; line-height: 1.55; margin-bottom: 0.7rem; }
        .opts { display: flex; flex-direction: column; gap: 0.4rem; margin-bottom: 0.75rem; }
        .opb { display: flex; gap: 0.5rem; text-align: left; padding: 0.6rem 0.8rem; border-radius: 6px; border: 1.5px solid var(--border-subtle); background: var(--bg-glass); color: var(--text-primary); font-family: inherit; cursor: pointer; }
        .opb.p { border-color: #f59e0b; background: rgba(245, 158, 11, 0.14); } .opb.r { border-color: #22c55e; background: rgba(34, 197, 94, 0.14); } .opb.w { border-color: #ef4444; background: rgba(239, 68, 68, 0.12); }
        .pager { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.6rem; margin-top: 1rem; font-size: 0.82rem; color: var(--text-muted); }
        .pager div { display: flex; gap: 0.45rem; }

        @media (max-width: 768px) {
          .stats { grid-template-columns: repeat(2, minmax(0, 1fr)); } .sc.acc { grid-column: span 2; }
          .filters { grid-template-columns: repeat(2, minmax(0, 1fr)); padding: 0.7rem; }
          .ff { min-width: 0; }
          .ff :global(.form-select) { width: 100%; min-width: 0; }
          .hm, .tbl th:first-child, .tbl td.c { display: none; }
          .tbl td { padding: 0.65rem 0.6rem; }
          .mchips { display: flex; }
          .opb { min-height: 44px; overflow-wrap: anywhere; }
          .pager { flex-direction: column; align-items: stretch; text-align: center; }
          .pager div { width: 100%; display: grid; grid-template-columns: 1fr 1fr; }
          .pager :global(.btn) { width: 100%; justify-content: center; }
        }
      `}</style>
    </div>
  );
}
