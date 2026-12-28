'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { TRE_SUBJECTS } from '@/lib/types';
import { TRE_MUSIC_CATEGORIES, TRE_MUSIC_UNITS } from '@/lib/data/tre-music-syllabus';
import { formatReadableMath } from '@/lib/utils/math-format';
import PointWiseExplanation from '@/components/gate/PointWiseExplanation';

interface TrePracticeQuestion {
  id: string;
  subjectCode: string;
  subjectName: string;
  topic: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'advanced';
  source?: string;
  syllabusUnit?: string;
  questionCategory?: string;
  academicBasis?: string;
  isModelledPractice?: boolean;
  layerVerifiedCount?: number;
  text: string;
  options: string[];
  textHi: string;
  optionsHi: string[];
  correctAnswer: string;
  explanation: string;
  explanationHi: string;
  generatedDate: string;
  isBookmarked: boolean;
  isSolved: boolean;
  solvedAt: string | null;
  hasWrongAttempt: boolean;
  previousQuizAnswer: {
    selectedAnswer: string;
    isAttempted: boolean;
    isCorrect: boolean;
    quizDate: string;
  } | null;
}

interface TrePracticeStats {
  totalPractised: number;
  uniqueQuestionsPractised: number;
  solvedCount: number;
  unsolvedCount: number;
  correct: number;
  incorrect: number;
  accuracy: number;
  incorrectCount: number;
  bookmarksCount: number;
  totalHistoricalQuestions: number;
}

type SectionMode = 'history' | 'incorrect' | 'solved' | 'bookmarked';
type SolvedFilter = 'unsolved' | 'solved' | 'all';

function TrePracticeContent() {
  const searchParams = useSearchParams();
  const initialMode = (searchParams.get('mode') as SectionMode) || 'history';
  const initialSubject = searchParams.get('subject') || 'ALL';
  const initialUnit = searchParams.get('unit') || 'ALL';
  const initialCategory = searchParams.get('category') || '';

  const [mode, setMode] = useState<SectionMode>(
    ['history', 'incorrect', 'solved', 'bookmarked'].includes(initialMode) ? initialMode : 'history'
  );
  const [solvedStatus, setSolvedStatus] = useState<SolvedFilter>(
    initialMode === 'solved' ? 'solved' : initialMode === 'bookmarked' ? 'all' : 'unsolved'
  );
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSubject, setSelectedSubject] = useState(initialSubject.toUpperCase());
  const [selectedUnit, setSelectedUnit] = useState(initialUnit.toUpperCase());
  const [selectedCategory, setSelectedCategory] = useState(initialCategory.toLowerCase());
  const [selectedDifficulty, setSelectedDifficulty] = useState('');
  const [page, setPage] = useState(1);

  const [stats, setStats] = useState<TrePracticeStats | null>(null);
  const [availableDates, setAvailableDates] = useState<{ date: string; title: string; totalQuestions: number }[]>([]);
  const [questions, setQuestions] = useState<TrePracticeQuestion[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [practiceMode, setPracticeMode] = useState(true);
  const [openQuestionId, setOpenQuestionId] = useState<string | null>(null);
  const [draftSelections, setDraftSelections] = useState<Record<string, string>>({});
  const [practiceFeedback, setPracticeFeedback] = useState<
    Record<string, { selectedAnswer: string; isCorrect: boolean; correctAnswer: string; explanation: string; explanationHi?: string }>
  >({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    try {
      const res = await fetch('/api/tre/practice/stats', { cache: 'no-store' });
      if (res.ok) setStats(await res.json());
    } catch {}
  }, []);

  const loadQuestions = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        mode,
        solvedStatus,
        page: String(page),
        limit: '20',
      });
      if (selectedDate) qs.set('date', selectedDate);
      if (selectedSubject && selectedSubject !== 'ALL') qs.set('subject', selectedSubject);
      if (selectedUnit && selectedUnit !== 'ALL') qs.set('unit', selectedUnit);
      if (selectedCategory) qs.set('category', selectedCategory);
      if (selectedDifficulty) qs.set('difficulty', selectedDifficulty);

      const res = await fetch(`/api/tre/practice/questions?${qs.toString()}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load practice questions');
      setQuestions(json.questions || []);
      setTotal(json.total || 0);
      setTotalPages(json.totalPages || 1);
      setAvailableDates(json.availableDates || []);
    } catch (e: any) {
      setError(e.message || 'Could not load questions');
    } finally {
      setIsLoading(false);
    }
  }, [mode, solvedStatus, selectedDate, selectedSubject, selectedUnit, selectedCategory, selectedDifficulty, page]);

  useEffect(() => { loadStats(); }, [loadStats]);
  useEffect(() => { loadQuestions(); }, [loadQuestions]);

  const handleModeChange = (nextMode: SectionMode) => {
    setMode(nextMode);
    setPage(1);
    setOpenQuestionId(null);
    if (nextMode === 'solved') setSolvedStatus('solved');
    else if (nextMode === 'bookmarked') setSolvedStatus('all');
    else setSolvedStatus('unsolved');
  };

  const resetFilters = () => {
    setMode('history');
    setSolvedStatus('unsolved');
    setSelectedDate('');
    setSelectedSubject('ALL');
    setSelectedUnit('ALL');
    setSelectedCategory('');
    setSelectedDifficulty('');
    setPage(1);
  };

  const toggleBookmark = async (questionId: string) => {
    const res = await fetch('/api/tre/bookmarks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionId, action: 'toggle' }),
    });
    if (!res.ok) return;
    const json = await res.json();
    setQuestions((prev) => prev.map((q) => (q.id === questionId ? { ...q, isBookmarked: json.bookmarked } : q)));
    loadStats();
  };

  const handlePracticeSubmit = async (q: TrePracticeQuestion) => {
    const answer = draftSelections[q.id];
    if (!answer) return;
    setSubmittingId(q.id);
    try {
      const source =
        mode === 'incorrect'
          ? 'incorrect_review'
          : mode === 'bookmarked'
          ? 'bookmark_review'
          : mode === 'history'
          ? 'daily_history'
          : 'practice_mode';

      const res = await fetch('/api/tre/practice/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questionId: q.id, selectedAnswer: answer, source }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to check answer');

      setPracticeFeedback((prev) => ({
        ...prev,
        [q.id]: {
          selectedAnswer: json.selectedAnswer,
          isCorrect: json.isCorrect,
          correctAnswer: json.correctAnswer,
          explanation: json.explanation,
          explanationHi: json.explanationHi || q.explanationHi,
        },
      }));
      if (json.isCorrect) {
        setQuestions((prev) => prev.map((item) => (item.id === q.id ? { ...item, isSolved: true } : item)));
      }
      loadStats();
    } catch (e: any) {
      alert(e.message || 'Could not submit answer');
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="container page-wrapper tre-practice-wrap">
      <div className="prac-head">
        <div>
          <span className="prac-badge">🎯 BILINGUAL PRACTICE &amp; REVISION HUB</span>
          <h1 className="prac-title">TRE Practice Hub</h1>
          <p className="prac-sub">
            All questions shown in both <strong>Hindi &amp; English</strong> (no forced language selector). Solved questions move to <strong>Solved</strong> so they don&apos;t repeat. Practising here never affects your streak.
          </p>
        </div>
        <label className="prac-mode-toggle">
          <input type="checkbox" checked={practiceMode} onChange={(e) => setPracticeMode(e.target.checked)} />
          <span>Practice Mode (Hide answer until submit)</span>
        </label>
      </div>

      {/* 5-stat strip (2-2-1 balanced grid on mobile!) */}
      {stats && (
        <div className="stats-strip">
          <div className="st-card"><span>Unsolved</span><strong>{stats.unsolvedCount}</strong></div>
          <div className="st-card ok"><span>Solved</span><strong>{stats.solvedCount}</strong></div>
          <div className="st-card bad"><span>Wrong</span><strong>{stats.incorrectCount}</strong></div>
          <div className="st-card info"><span>Bookmarked</span><strong>{stats.bookmarksCount}</strong></div>
          <div className="st-card acc"><span>Accuracy</span><strong>{stats.accuracy}%</strong></div>
        </div>
      )}

      {/* Dropdown-Only Filters (identical pattern to GATE!) */}
      <div className="filter-bar">
        <div className="f-field f-span-2">
          <label htmlFor="tre-mode">Section</label>
          <select id="tre-mode" className="form-select" value={mode} onChange={(e) => handleModeChange(e.target.value as SectionMode)}>
            <option value="history">All Historical Questions</option>
            <option value="incorrect">Incorrect Questions ({stats?.incorrectCount ?? 0})</option>
            <option value="solved">Solved Questions ({stats?.solvedCount ?? 0})</option>
            <option value="bookmarked">Bookmarked ({stats?.bookmarksCount ?? 0})</option>
          </select>
        </div>
        <div className="f-field">
          <label htmlFor="tre-solved">Solved Status</label>
          <select
            id="tre-solved"
            className="form-select"
            value={solvedStatus}
            onChange={(e) => { setSolvedStatus(e.target.value as SolvedFilter); setPage(1); }}
          >
            <option value="unsolved">Unsolved Only (No Repeats)</option>
            <option value="solved">Solved Only</option>
            <option value="all">All (Solved + Unsolved)</option>
          </select>
        </div>
        <div className="f-field">
          <label htmlFor="tre-date">Quiz Date</label>
          <select
            id="tre-date"
            className="form-select"
            value={selectedDate}
            onChange={(e) => { setSelectedDate(e.target.value); setPage(1); }}
          >
            <option value="">All Dates</option>
            {availableDates.map((d) => (
              <option key={d.date} value={d.date}>
                {d.date} ({d.totalQuestions} Qs)
              </option>
            ))}
          </select>
        </div>
        <div className="f-field f-span-2">
          <label htmlFor="tre-subj">Subject</label>
          <select
            id="tre-subj"
            className="form-select"
            value={selectedSubject}
            onChange={(e) => { setSelectedSubject(e.target.value); setPage(1); }}
          >
            <option value="ALL">All TRE Subjects</option>
            {TRE_SUBJECTS.map((s) => (
              <option key={s.code} value={s.code}>{s.icon} {s.name}</option>
            ))}
          </select>
        </div>
        <div className="f-field">
          <label htmlFor="tre-diff">Difficulty</label>
          <select
            id="tre-diff"
            className="form-select"
            value={selectedDifficulty}
            onChange={(e) => { setSelectedDifficulty(e.target.value); setPage(1); }}
          >
            <option value="">All Levels</option>
            <option value="easy">Easy</option>
            <option value="medium">Moderate (BPSC Level)</option>
            <option value="hard">Difficult</option>
            <option value="advanced">Advanced (+Above Avg)</option>
          </select>
        </div>
        <div className="f-field f-span-2">
          <label htmlFor="tre-unit">Music Syllabus Unit</label>
          <select
            id="tre-unit"
            className="form-select"
            value={selectedUnit}
            onChange={(e) => { setSelectedUnit(e.target.value); setPage(1); }}
          >
            <option value="ALL">All Music Units (10 Units)</option>
            {TRE_MUSIC_UNITS.map((u) => (
              <option key={u.code} value={u.code}>Unit {u.order}: {u.shortName} ({u.dailyQuota}/day)</option>
            ))}
          </select>
        </div>
        <div className="f-field">
          <label htmlFor="tre-cat">Question Type</label>
          <select
            id="tre-cat"
            className="form-select"
            value={selectedCategory}
            onChange={(e) => { setSelectedCategory(e.target.value); setPage(1); }}
          >
            <option value="">All Types</option>
            {TRE_MUSIC_CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>{c.label}</option>
            ))}
          </select>
        </div>
        <button type="button" className="btn btn-secondary reset-btn f-span-2" onClick={resetFilters}>
          Reset Filters
        </button>
      </div>

      {error && <div className="err-box">⚠️ {error}</div>}

      {isLoading ? (
        <div className="skeleton" style={{ height: '240px' }} />
      ) : questions.length === 0 ? (
        <div className="empty-state-box">
          <p>
            {total === 0 && stats?.totalHistoricalQuestions === 0
              ? 'No TRE daily quiz questions have been published yet. Start or generate today’s 80-Q TRE Daily Quiz to populate your Practice Hub.'
              : 'No questions match these filters. Try switching Solved Status to "All" or resetting filters.'}
          </p>
        </div>
      ) : (
        <>
          <div className="table-wrap">
            <table className="prac-table">
              <thead>
                <tr>
                  <th style={{ width: '64px' }}>Solved</th>
                  <th>Question (HI + EN)</th>
                  <th className="col-hide-mobile" style={{ width: '130px' }}>Subject</th>
                  <th className="col-hide-mobile" style={{ width: '90px' }}>Difficulty</th>
                  <th className="col-hide-mobile" style={{ width: '105px' }}>Date</th>
                  <th style={{ width: '100px', textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {questions.map((q) => {
                  const isOpen = openQuestionId === q.id;
                  const fb = practiceFeedback[q.id];
                  const reveal = !practiceMode || Boolean(fb);
                  const hasHiStem = Boolean(q.textHi && q.textHi.trim() !== q.text.trim());

                  return (
                    <>
                      <tr key={q.id} className={isOpen ? 'is-open-row' : ''}>
                        <td className="solved-cell">
                          <span className={`solved-pill ${q.isSolved ? 'yes' : 'no'}`}>
                            {q.isSolved ? '✓' : '○'}
                          </span>
                        </td>
                        <td className="stem-cell">
                          <button
                            type="button"
                            className="stem-btn"
                            onClick={() => setOpenQuestionId(isOpen ? null : q.id)}
                          >
                            <span className="stem-en">{formatReadableMath(q.text)}</span>
                            {hasHiStem && <span className="stem-hi">{formatReadableMath(q.textHi)}</span>}
                          </button>
                          <div className="mobile-row-chips">
                            <span className="m-chip">{q.subjectName}</span>
                            <span className={`m-chip diff-${q.difficulty}`}>{q.difficulty}</span>
                            <span className="m-chip">{q.isSolved ? 'Solved' : 'Unsolved'}</span>
                          </div>
                        </td>
                        <td className="col-hide-mobile">{q.subjectName}</td>
                        <td className="col-hide-mobile">
                          <span className={`diff-pill diff-${q.difficulty}`}>{q.difficulty}</span>
                        </td>
                        <td className="col-hide-mobile date-cell">{q.generatedDate}</td>
                        <td className="action-cell">
                          <button
                            type="button"
                            className="btn-bm-sm"
                            onClick={() => toggleBookmark(q.id)}
                            title={q.isBookmarked ? 'Remove bookmark' : 'Bookmark'}
                          >
                            {q.isBookmarked ? '★' : '☆'}
                          </button>
                          <button
                            type="button"
                            className="btn-open"
                            onClick={() => setOpenQuestionId(isOpen ? null : q.id)}
                          >
                            {isOpen ? 'Close' : 'Solve'}
                          </button>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr key={`${q.id}-panel`} className="solver-tr">
                          <td colSpan={6} className="solver-td">
                            <div className="solver-panel">
                              <div className="sp-head">
                                <span className="sp-meta">{q.subjectName} • {q.topic} • {q.generatedDate}</span>
                                <span className={`sp-solved ${q.isSolved ? 'yes' : 'no'}`}>
                                  {q.isSolved ? '✓ Solved' : 'Unsolved'}
                                </span>
                              </div>
                              <p className="sp-stem-en">{formatReadableMath(q.text)}</p>
                              {hasHiStem && <p className="sp-stem-hi">{formatReadableMath(q.textHi)}</p>}

                              <div className="sp-opts">
                                {q.options.map((opt, idx) => {
                                  const letter = String.fromCharCode(65 + idx);
                                  const cleanEn = opt.replace(/^[(\s]*[A-Da-d][).:\s]+\s*/, '').trim();
                                  const rawHi = q.optionsHi?.[idx] || '';
                                  const cleanHi = rawHi.replace(/^[(\s]*[A-Da-d][).:\s]+\s*/, '').trim();
                                  const picked = draftSelections[q.id] === letter;
                                  const isRight = reveal && letter === q.correctAnswer;
                                  const isWrongPick = Boolean(fb && !fb.isCorrect && fb.selectedAnswer === letter);

                                  return (
                                    <button
                                      key={letter}
                                      type="button"
                                      className={`sp-opt ${picked ? 'picked' : ''} ${isRight ? 'right' : ''} ${isWrongPick ? 'wrong' : ''}`}
                                      onClick={() => !fb && setDraftSelections((p) => ({ ...p, [q.id]: letter }))}
                                    >
                                      <strong>{letter}.</strong>
                                      <div className="sp-opt-copy">
                                        <span>{formatReadableMath(cleanEn || opt)}</span>
                                        {cleanHi && cleanHi !== cleanEn && <span className="sp-opt-hi">{formatReadableMath(cleanHi)}</span>}
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>

                              {!fb && practiceMode && (
                                <button
                                  type="button"
                                  className="btn btn-primary check-btn"
                                  disabled={!draftSelections[q.id] || submittingId === q.id}
                                  onClick={() => handlePracticeSubmit(q)}
                                >
                                  {submittingId === q.id ? 'Checking...' : 'Check Answer'}
                                </button>
                              )}

                              {reveal && (
                                <PointWiseExplanation
                                  explanation={fb?.explanation || q.explanation}
                                  explanationHi={fb?.explanationHi || q.explanationHi}
                                  correctAnswer={q.correctAnswer}
                                  questionType="MCQ"
                                  feedback={
                                    fb
                                      ? {
                                          selectedAnswer: fb.selectedAnswer,
                                          isCorrect: fb.isCorrect,
                                          markedSolved: fb.isCorrect,
                                        }
                                      : null
                                  }
                                />
                              )}
                            </div>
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
            <span>Showing page {page} of {totalPages} ({total} questions)</span>
            <div className="pager-btns">
              <button type="button" className="btn btn-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>← Prev</button>
              <button type="button" className="btn btn-secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next →</button>
            </div>
          </div>
        </>
      )}

      <style jsx>{`
        .tre-practice-wrap { max-width: 1120px; margin: 0 auto; }
        .prac-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; flex-wrap: wrap; margin-bottom: 1.25rem; }
        .prac-badge { display: inline-block; font-size: 0.72rem; font-weight: 800; letter-spacing: 0.06em; color: #a78bfa; background: rgba(139, 92, 246, 0.14); border: 1px solid rgba(139, 92, 246, 0.35); padding: 0.2rem 0.65rem; border-radius: 999px; margin-bottom: 0.45rem; }
        .prac-title { font-size: clamp(1.45rem, 4vw, 1.9rem); font-weight: 800; margin-bottom: 0.3rem; }
        .prac-sub { font-size: 0.88rem; color: var(--text-secondary); max-width: 640px; line-height: 1.5; }
        .prac-mode-toggle { display: inline-flex; align-items: center; gap: 0.5rem; padding: 0.55rem 0.85rem; border-radius: var(--radius-md); background: var(--bg-card); border: 1px solid var(--border-medium); font-size: 0.82rem; font-weight: 600; cursor: pointer; }

        .stats-strip { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 0.65rem; margin-bottom: 1rem; }
        .st-card { background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: var(--radius-md); padding: 0.75rem 0.85rem; text-align: center; }
        .st-card span { display: block; font-size: 0.68rem; font-weight: 700; text-transform: uppercase; color: var(--text-muted); }
        .st-card strong { font-size: 1.3rem; font-weight: 800; }
        .st-card.ok strong { color: #4ade80; }
        .st-card.bad strong { color: #f87171; }
        .st-card.info strong { color: #60a5fa; }
        .st-card.acc strong { color: #c084fc; }

        .filter-bar { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 0.6rem; align-items: end; padding: 0.95rem; background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: var(--radius-lg); margin-bottom: 1rem; }
        .f-field { display: flex; flex-direction: column; gap: 0.25rem; min-width: 0; }
        .f-field label { font-size: 0.68rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; }
        .f-field :global(.form-select) { width: 100%; min-width: 0; padding: 0.55rem 2rem 0.55rem 0.7rem; font-size: 0.84rem; }
        .reset-btn { height: 39px; padding: 0 0.9rem; font-size: 0.82rem; }

        .err-box { padding: 0.85rem 1rem; border-radius: var(--radius-md); background: var(--color-incorrect-bg); color: var(--color-incorrect); margin-bottom: 1rem; }
        .empty-state-box { padding: 2.5rem 1.25rem; text-align: center; background: var(--bg-card); border: 1px dashed var(--border-medium); border-radius: var(--radius-lg); color: var(--text-secondary); }

        .table-wrap { background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: var(--radius-lg); overflow: hidden; }
        .prac-table { width: 100%; border-collapse: collapse; text-align: left; }
        .prac-table th { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-muted); padding: 0.75rem 0.85rem; border-bottom: 1px solid var(--border-subtle); background: rgba(255, 255, 255, 0.02); }
        .prac-table td { padding: 0.75rem 0.85rem; border-bottom: 1px solid var(--border-subtle); vertical-align: middle; font-size: 0.86rem; }
        .solved-cell { text-align: center; }
        .solved-pill { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; border-radius: 50%; font-size: 0.8rem; font-weight: 800; }
        .solved-pill.yes { background: rgba(34, 197, 94, 0.18); color: #4ade80; }
        .solved-pill.no { background: var(--bg-glass-strong); color: var(--text-muted); }

        .stem-btn { background: none; border: none; color: inherit; text-align: left; cursor: pointer; font-family: inherit; display: flex; flex-direction: column; gap: 0.2rem; padding: 0; width: 100%; }
        .stem-en { font-size: 0.89rem; font-weight: 600; color: var(--text-primary); line-height: 1.4; }
        .stem-hi { font-size: 0.83rem; color: var(--text-secondary); line-height: 1.42; }
        .mobile-row-chips { display: none; gap: 0.3rem; flex-wrap: wrap; margin-top: 0.35rem; }
        .m-chip { font-size: 0.65rem; font-weight: 700; padding: 0.12rem 0.42rem; border-radius: 4px; background: var(--bg-glass-strong); color: var(--text-secondary); }
        .diff-pill { font-size: 0.7rem; font-weight: 800; padding: 0.15rem 0.45rem; border-radius: 4px; text-transform: uppercase; }
        .diff-easy { background: rgba(34, 197, 94, 0.14); color: #4ade80; }
        .diff-medium { background: rgba(245, 158, 11, 0.14); color: #fbbf24; }
        .diff-hard { background: rgba(239, 68, 68, 0.14); color: #f87171; }
        .date-cell { color: var(--text-muted); font-size: 0.8rem; }
        .action-cell { text-align: right; white-space: nowrap; }
        .btn-bm-sm { background: none; border: none; color: #f59e0b; font-size: 1rem; cursor: pointer; margin-right: 0.35rem; vertical-align: middle; }
        .btn-open { padding: 0.35rem 0.7rem; border-radius: var(--radius-sm); border: 1px solid var(--border-accent); background: rgba(139, 92, 246, 0.14); color: #c084fc; font-size: 0.76rem; font-weight: 700; cursor: pointer; }

        .solver-td { background: rgba(255, 255, 255, 0.015); padding: 1rem 1.15rem !important; }
        .solver-panel { display: flex; flex-direction: column; gap: 0.75rem; }
        .sp-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.4rem; }
        .sp-meta { font-size: 0.75rem; font-weight: 700; color: var(--text-muted); }
        .sp-solved { font-size: 0.72rem; font-weight: 800; padding: 0.15rem 0.5rem; border-radius: 999px; }
        .sp-solved.yes { background: rgba(34, 197, 94, 0.16); color: #4ade80; }
        .sp-solved.no { background: var(--bg-glass-strong); color: var(--text-muted); }
        .sp-stem-en { font-size: 0.98rem; line-height: 1.55; margin: 0; font-weight: 600; }
        .sp-stem-hi { font-size: 0.94rem; line-height: 1.6; color: var(--text-secondary); margin: 0; }
        .sp-opts { display: flex; flex-direction: column; gap: 0.45rem; }
        .sp-opt { display: flex; align-items: flex-start; gap: 0.6rem; padding: 0.68rem 0.85rem; text-align: left; font-family: inherit; background: var(--bg-glass); border: 1.5px solid var(--border-subtle); border-radius: var(--radius-sm); color: var(--text-primary); cursor: pointer; }
        .sp-opt.picked { border-color: #8b5cf6; background: rgba(139, 92, 246, 0.14); }
        .sp-opt.right { border-color: #22c55e; background: rgba(34, 197, 94, 0.14); }
        .sp-opt.wrong { border-color: #ef4444; background: rgba(239, 68, 68, 0.12); }
        .sp-opt-copy { display: flex; flex-direction: column; gap: 0.15rem; flex: 1; }
        .sp-opt-hi { font-size: 0.84rem; color: var(--text-secondary); }
        .check-btn { align-self: flex-start; }

        .pager { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.75rem; margin-top: 1rem; font-size: 0.84rem; color: var(--text-muted); }
        .pager-btns { display: flex; gap: 0.5rem; }

        @media (max-width: 768px) {
          .stats-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.5rem; }
          .st-card.acc { grid-column: span 2; }
          .filter-bar { grid-template-columns: repeat(2, minmax(0, 1fr)); padding: 0.75rem; gap: 0.5rem; }
          .f-span-2 { grid-column: span 2; }
          .col-hide-mobile, .prac-table th:first-child, .prac-table td.solved-cell { display: none; }
          .mobile-row-chips { display: flex; }
          .prac-table td { padding: 0.75rem 0.65rem; }
          .action-cell { display: flex; flex-direction: column; align-items: flex-end; gap: 0.35rem; }
          .btn-bm-sm { margin-right: 0; }
          .solver-td { padding: 0.85rem 0.7rem !important; }
          .check-btn { width: 100%; justify-content: center; }
        }
      `}</style>
    </div>
  );
}

export default function TrePracticePage() {
  return (
    <Suspense fallback={<div className="container page-wrapper">Loading TRE Practice Hub...</div>}>
      <TrePracticeContent />
    </Suspense>
  );
}
