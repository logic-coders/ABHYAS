'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { GATE_CS_SUBJECTS } from '@/lib/types';
import { formatReadableMath } from '@/lib/utils/math-format';
import PointWiseExplanation from '@/components/gate/PointWiseExplanation';

type PracticeSection = 'history' | 'solved' | 'incorrect' | 'bookmarked';
type SolvedFilter = 'unsolved' | 'solved' | 'all';

interface PracticeQuestion {
  id: string;
  subjectCode: string;
  subjectName: string;
  topic: string;
  questionType: 'MCQ' | 'NAT';
  difficulty: 'easy' | 'medium' | 'hard';
  text: string;
  options: string[];
  correctAnswer: string;
  natRange: { min: number; max: number } | null;
  explanation: string;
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
  latestPracticeAnswer: {
    selectedAnswer: string;
    isCorrect: boolean;
    practicedAt: string;
  } | null;
}

interface PracticeStats {
  totalPractised: number;
  uniqueQuestionsPractised: number;
  practiceModeAttempts: number;
  solvedCount: number;
  unsolvedCount: number;
  correct: number;
  incorrect: number;
  accuracy: number;
  incorrectCount: number;
  bookmarksCount: number;
  totalHistoricalQuestions: number;
  subjectPerformance: {
    code: string;
    name: string;
    shortName: string;
    icon: string;
    color: string;
    attempted: number;
    correct: number;
    incorrect: number;
    solvedCount: number;
    accuracy: number;
  }[];
}

function GatePracticeContent() {
  const searchParams = useSearchParams();
  const rawMode = (searchParams.get('mode') || 'history').toLowerCase();
  const initialSection: PracticeSection =
    rawMode === 'solved' || rawMode === 'incorrect' || rawMode === 'bookmarked'
      ? (rawMode as PracticeSection)
      : 'history';
  const initialSubject = searchParams.get('subject')?.toUpperCase() || 'ALL';

  // Unified dropdown-driven filters (clean & uncluttered — no box grid!)
  const [section, setSection] = useState<PracticeSection>(initialSection);
  const [solvedFilter, setSolvedFilter] = useState<SolvedFilter>(
    initialSection === 'solved' ? 'solved' : initialSection === 'bookmarked' ? 'all' : 'unsolved'
  );
  const [subjectFilter, setSubjectFilter] = useState<string>(initialSubject);
  const [dateFilter, setDateFilter] = useState<string>('');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [practiceMode, setPracticeMode] = useState<boolean>(true);
  const [page, setPage] = useState<number>(1);

  const [stats, setStats] = useState<PracticeStats | null>(null);
  const [questions, setQuestions] = useState<PracticeQuestion[]>([]);
  const [availableDates, setAvailableDates] = useState<{ date: string; title: string; totalQuestions: number }[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Interactive Practice Mode state per questionId
  const [draftInputs, setDraftInputs] = useState<Record<string, string>>({});
  const [submittedFeedback, setSubmittedFeedback] = useState<
    Record<string, { selectedAnswer: string; correctAnswer: string; isCorrect: boolean; explanation: string }>
  >({});

  const loadStats = useCallback(async () => {
    try {
      const res = await fetch('/api/gate/practice/stats', { cache: 'no-store' });
      if (res.ok) setStats(await res.json());
    } catch (e) {
      console.error(e);
    }
  }, []);

  const loadQuestions = useCallback(async () => {
    setIsLoading(true);
    try {
      const qs = new URLSearchParams();
      qs.set('mode', section);
      qs.set('solvedStatus', section === 'solved' ? 'solved' : solvedFilter);
      qs.set('page', String(page));
      qs.set('limit', '20');
      if (dateFilter) qs.set('date', dateFilter);
      if (subjectFilter && subjectFilter !== 'ALL') qs.set('subject', subjectFilter);
      if (difficultyFilter) qs.set('difficulty', difficultyFilter);
      if (typeFilter) qs.set('type', typeFilter);

      const res = await fetch(`/api/gate/practice/questions?${qs.toString()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to load practice questions');
      const data = await res.json();
      setQuestions(data.questions || []);
      setAvailableDates(data.availableDates || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
      setExpandedId(null);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  }, [section, solvedFilter, page, dateFilter, subjectFilter, difficultyFilter, typeFilter]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  const handleSectionChange = (next: PracticeSection) => {
    setSection(next);
    setPage(1);
    if (next === 'solved') setSolvedFilter('solved');
    else if (next === 'bookmarked') setSolvedFilter('all');
    else setSolvedFilter('unsolved');
  };

  const handleToggleBookmark = async (questionId: string) => {
    const res = await fetch('/api/gate/bookmarks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionId, action: 'toggle' }),
    });
    if (!res.ok) return;
    const { bookmarked } = await res.json();
    setQuestions((prev) =>
      section === 'bookmarked' && !bookmarked
        ? prev.filter((q) => q.id !== questionId)
        : prev.map((q) => (q.id === questionId ? { ...q, isBookmarked: bookmarked } : q))
    );
    loadStats();
  };

  const handlePracticeSubmit = async (q: PracticeQuestion) => {
    const selected = draftInputs[q.id];
    if (!selected || !selected.trim()) return;

    const source =
      section === 'incorrect'
        ? 'incorrect_review'
        : section === 'bookmarked'
        ? 'bookmark_review'
        : section === 'history'
        ? 'daily_history'
        : 'practice_mode';

    const res = await fetch('/api/gate/practice/answer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        questionId: q.id,
        selectedAnswer: selected.trim(),
        source,
      }),
    });
    if (!res.ok) return;
    const data = await res.json();
    setSubmittedFeedback((prev) => ({ ...prev, [q.id]: data }));

    // Keep row visible so candidate can read the point-wise explanation, while updating its Solved badge live!
    setQuestions((prev) =>
      prev.map((item) =>
        item.id === q.id
          ? {
              ...item,
              isSolved: data.isCorrect ? true : item.isSolved,
              hasWrongAttempt: data.isCorrect ? item.hasWrongAttempt : true,
            }
          : item
      )
    );
    loadStats();
  };

  const subjectPerfMap = new Map(
    (stats?.subjectPerformance || []).map((s) => [s.code, s])
  );

  return (
    <div className="container page-wrapper gate-prac">
      {/* Header */}
      <div className="prac-header">
        <div>
          <span className="prac-pill">🎯 REVISION &amp; PRACTICE HUB</span>
          <h1 className="prac-title">GATE CS/IT Practice</h1>
          <p className="prac-desc">
            Solved questions are automatically hidden from the active queue so they never repeat — switch the <strong>Solved Status</strong> dropdown anytime to review them.
          </p>
        </div>

        <label className="mode-toggle">
          <input
            type="checkbox"
            checked={practiceMode}
            onChange={(e) => setPracticeMode(e.target.checked)}
          />
          <span>
            <strong>Practice Mode</strong> ({practiceMode ? 'Hide answers until submit' : 'Show explanations'})
          </span>
        </label>
      </div>

      {/* Compact Performance Summary Strip */}
      {stats && (
        <section className="stats-strip">
          <div className="glass-card stat-tile">
            <span>Solved</span>
            <strong style={{ color: '#22c55e' }}>{stats.solvedCount}</strong>
            <small>of {stats.totalHistoricalQuestions} total</small>
          </div>
          <div className="glass-card stat-tile">
            <span>Unsolved</span>
            <strong style={{ color: '#60a5fa' }}>{stats.unsolvedCount}</strong>
            <small>Active queue</small>
          </div>
          <div className="glass-card stat-tile">
            <span>Incorrect</span>
            <strong style={{ color: '#ef4444' }}>{stats.incorrectCount}</strong>
            <small>Need review</small>
          </div>
          <div className="glass-card stat-tile">
            <span>Bookmarked</span>
            <strong style={{ color: '#f59e0b' }}>{stats.bookmarksCount}</strong>
            <small>Saved Qs</small>
          </div>
          <div className="glass-card stat-tile">
            <span>Accuracy</span>
            <strong>{stats.accuracy}%</strong>
            <small>{stats.totalPractised} responses</small>
          </div>
        </section>
      )}

      {/* Single Clean Dropdown Filter Bar (replaces messy tabs + 12-box subject grid) */}
      <div className="filter-card glass-card">
        <div className="filter-field">
          <label htmlFor="f-section">Section</label>
          <select
            id="f-section"
            className="form-input"
            value={section}
            onChange={(e) => handleSectionChange(e.target.value as PracticeSection)}
          >
            <option value="history">All Daily Quiz Questions ({stats?.totalHistoricalQuestions || 0})</option>
            <option value="solved">Solved Questions ({stats?.solvedCount || 0})</option>
            <option value="incorrect">Incorrect Questions ({stats?.incorrectCount || 0})</option>
            <option value="bookmarked">Bookmarked Questions ({stats?.bookmarksCount || 0})</option>
          </select>
        </div>

        <div className="filter-field">
          <label htmlFor="f-status">Solved Status</label>
          <select
            id="f-status"
            className="form-input"
            value={section === 'solved' ? 'solved' : solvedFilter}
            disabled={section === 'solved'}
            onChange={(e) => {
              setSolvedFilter(e.target.value as SolvedFilter);
              setPage(1);
            }}
          >
            <option value="unsolved">Unsolved Only (No Repeat)</option>
            <option value="solved">Solved Only</option>
            <option value="all">All (Solved + Unsolved)</option>
          </select>
        </div>

        <div className="filter-field">
          <label htmlFor="f-subject">Subject</label>
          <select
            id="f-subject"
            className="form-input"
            value={subjectFilter}
            onChange={(e) => {
              setSubjectFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="ALL">All 11 CS/IT Subjects</option>
            {GATE_CS_SUBJECTS.map((s) => {
              const sp = subjectPerfMap.get(s.code);
              const meta = sp && sp.attempted > 0 ? ` (${sp.accuracy}% acc, ${sp.solvedCount} solved)` : '';
              return (
                <option key={s.code} value={s.code}>
                  {s.name}{meta}
                </option>
              );
            })}
          </select>
        </div>

        <div className="filter-field">
          <label htmlFor="f-date">Quiz Date</label>
          <select
            id="f-date"
            className="form-input"
            value={dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Dates</option>
            {availableDates.map((d) => (
              <option key={d.date} value={d.date}>
                {d.date} ({d.totalQuestions} Qs)
              </option>
            ))}
          </select>
        </div>

        <div className="filter-field compact">
          <label htmlFor="f-diff">Difficulty</label>
          <select
            id="f-diff"
            className="form-input"
            value={difficultyFilter}
            onChange={(e) => {
              setDifficultyFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>

        <div className="filter-field compact">
          <label htmlFor="f-type">Type</label>
          <select
            id="f-type"
            className="form-input"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">MCQ + NAT</option>
            <option value="MCQ">MCQ</option>
            <option value="NAT">NAT</option>
          </select>
        </div>

        <button
          type="button"
          className="btn btn-ghost btn-sm reset-btn"
          onClick={() => {
            setSection('history');
            setSolvedFilter('unsolved');
            setSubjectFilter('ALL');
            setDateFilter('');
            setDifficultyFilter('');
            setTypeFilter('');
            setPage(1);
          }}
        >
          Reset
        </button>
      </div>

      {/* Results Count */}
      <div className="results-meta">
        <span>
          Showing <strong>{questions.length}</strong> of <strong>{total}</strong> question(s)
          {section !== 'solved' && solvedFilter === 'unsolved' && (
            <span className="no-repeat-chip"> • Solved questions hidden</span>
          )}
        </span>
        {section !== 'solved' && solvedFilter === 'unsolved' && (stats?.solvedCount || 0) > 0 && (
          <button
            type="button"
            className="link-inline"
            onClick={() => {
              setSolvedFilter('solved');
              setPage(1);
            }}
          >
            View {stats?.solvedCount} Solved Question(s) →
          </button>
        )}
      </div>

      {/* Clean Scannable Table with dedicated Solved Column */}
      {isLoading ? (
        <div className="skeleton" style={{ height: '320px', borderRadius: 'var(--radius-lg)' }} />
      ) : questions.length === 0 ? (
        <div className="glass-card empty-box">
          <div style={{ fontSize: '2rem', marginBottom: '0.45rem' }}>📭</div>
          <h3>No questions match these filters</h3>
          <p>
            {solvedFilter === 'unsolved' && (stats?.solvedCount || 0) > 0
              ? 'Great work! You have solved every question in this filter. Switch Solved Status to "Solved Only" to revise them.'
              : section === 'incorrect'
              ? 'No unresolved incorrect questions right now.'
              : section === 'bookmarked'
              ? 'Bookmark any question while reviewing or practising to save it here.'
              : 'Published daily quiz questions stay available here permanently.'}
          </p>
        </div>
      ) : (
        <div className="glass-card table-shell">
          <table className="prac-table">
            <thead>
              <tr>
                <th style={{ width: '50px' }}>#</th>
                <th>Question</th>
                <th style={{ width: '110px' }}>Subject</th>
                <th style={{ width: '125px' }}>Type / Diff</th>
                <th style={{ width: '120px' }}>Solved</th>
                <th style={{ width: '130px', textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {questions.map((q, idx) => {
                const isOpen = expandedId === q.id;
                const feedback = submittedFeedback[q.id];
                const showSolution = !practiceMode || Boolean(feedback) || (section === 'solved' && q.isSolved);
                const selectedInput = draftInputs[q.id] || '';
                const cleanStem = formatReadableMath(q.text);
                const previewText = cleanStem.length > 105 ? cleanStem.slice(0, 105) + '…' : cleanStem;

                return (
                  <FragmentRow
                    key={q.id}
                    isOpen={isOpen}
                    row={
                      <tr
                        className={`q-row ${isOpen ? 'row-open' : ''}`}
                        onClick={() => setExpandedId(isOpen ? null : q.id)}
                      >
                        <td className="num-cell">{(page - 1) * 20 + idx + 1}</td>
                        <td className="stem-cell">
                          <div className="stem-title">{previewText}</div>
                          <div className="stem-sub">
                            {q.topic} • {q.generatedDate}
                          </div>
                          <div className="mobile-row-chips">
                            <span className="chip-subj">{q.subjectCode}</span>
                            <span className="chip-type">{q.questionType}</span>
                            <span className={`chip-diff ${q.difficulty}`}>{q.difficulty.toUpperCase()}</span>
                          </div>
                        </td>
                        <td>
                          <span className="chip-subj">{q.subjectCode}</span>
                        </td>
                        <td>
                          <div className="type-diff-cell">
                            <span className="chip-type">{q.questionType}</span>
                            <span className={`chip-diff ${q.difficulty}`}>{q.difficulty.toUpperCase()}</span>
                          </div>
                        </td>
                        <td>
                          {q.isSolved ? (
                            <span className="solved-badge yes">✓ Solved</span>
                          ) : q.hasWrongAttempt ? (
                            <span className="solved-badge wrong">✗ Wrong</span>
                          ) : (
                            <span className="solved-badge no">○ Unsolved</span>
                          )}
                        </td>
                        <td className="action-cell" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            className={`btn-bm ${q.isBookmarked ? 'on' : ''}`}
                            title={q.isBookmarked ? 'Remove Bookmark' : 'Bookmark Question'}
                            onClick={() => handleToggleBookmark(q.id)}
                          >
                            {q.isBookmarked ? '★' : '☆'}
                          </button>
                          <button
                            type="button"
                            className="btn-row-open"
                            onClick={() => setExpandedId(isOpen ? null : q.id)}
                          >
                            {isOpen ? 'Close ▴' : q.isSolved ? 'Review ▾' : 'Solve ▾'}
                          </button>
                        </td>
                      </tr>
                    }
                    detail={
                      <tr className="detail-row">
                        <td colSpan={6}>
                          <div className="solver-panel">
                            <div className="solver-meta">
                              <span><strong>{q.subjectName}</strong> — {q.topic}</span>
                              <span>Date: {q.generatedDate}</span>
                            </div>

                            <pre className="solver-question">{cleanStem}</pre>

                            {q.previousQuizAnswer && (
                              <div className={`prev-banner ${q.previousQuizAnswer.isCorrect ? 'ok' : q.previousQuizAnswer.isAttempted ? 'bad' : 'skip'}`}>
                                Previous Daily Quiz ({q.previousQuizAnswer.quizDate}):{' '}
                                <strong>
                                  {q.previousQuizAnswer.isAttempted
                                    ? `${q.previousQuizAnswer.selectedAnswer} (${q.previousQuizAnswer.isCorrect ? 'Correct' : 'Incorrect'})`
                                    : 'Skipped'}
                                </strong>
                              </div>
                            )}

                            {/* MCQ Options / NAT Input */}
                            {q.questionType === 'MCQ' ? (
                              <div className="solver-options">
                                {q.options.map((opt, oIdx) => {
                                  const letter = String.fromCharCode(65 + oIdx);
                                  const isChosen = selectedInput === letter;
                                  const isRight = showSolution && letter === q.correctAnswer;
                                  const isWrong =
                                    showSolution &&
                                    Boolean(feedback) &&
                                    letter === feedback.selectedAnswer &&
                                    !feedback.isCorrect;

                                  return (
                                    <button
                                      key={oIdx}
                                      type="button"
                                      className={`s-opt ${isChosen ? 'chosen' : ''} ${isRight ? 'right' : ''} ${isWrong ? 'wrong' : ''}`}
                                      onClick={() => {
                                        if (!showSolution) {
                                          setDraftInputs((prev) => ({ ...prev, [q.id]: letter }));
                                        }
                                      }}
                                    >
                                      <span>{formatReadableMath(opt)}</span>
                                      {isRight && <strong>✓ Correct</strong>}
                                      {isWrong && <strong>✗ Your Choice</strong>}
                                    </button>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="solver-nat">
                                {!showSolution ? (
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    className="form-input"
                                    style={{ maxWidth: '240px' }}
                                    placeholder="Enter numeric value"
                                    value={selectedInput}
                                    onChange={(e) => {
                                      if (/^-?\d*\.?\d*$/.test(e.target.value)) {
                                        setDraftInputs((prev) => ({ ...prev, [q.id]: e.target.value }));
                                      }
                                    }}
                                  />
                                ) : null}
                              </div>
                            )}

                            {!showSolution && (
                              <div className="solver-submit-row">
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  disabled={!selectedInput}
                                  onClick={() => handlePracticeSubmit(q)}
                                >
                                  Check Answer (No Streak Impact)
                                </button>
                              </div>
                            )}

                            {showSolution && (
                              <PointWiseExplanation
                                explanation={q.explanation}
                                correctAnswer={q.correctAnswer}
                                natRange={q.natRange}
                                questionType={q.questionType}
                                feedback={
                                  feedback
                                    ? {
                                        selectedAnswer: feedback.selectedAnswer,
                                        isCorrect: feedback.isCorrect,
                                        markedSolved: feedback.isCorrect,
                                      }
                                    : null
                                }
                              />
                            )}
                          </div>
                        </td>
                      </tr>
                    }
                  />
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="pagination-row">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            ← Prev
          </button>
          <span>Page {page} of {totalPages}</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next →
          </button>
        </div>
      )}

      <style jsx>{`
        .gate-prac { max-width: 1180px; margin: 0 auto; }
        .prac-header { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 1rem; margin-bottom: 1.35rem; }
        .prac-pill { display: inline-block; font-size: 0.72rem; font-weight: 800; letter-spacing: 0.08em; color: #60a5fa; background: rgba(59, 130, 246, 0.14); border: 1px solid rgba(59, 130, 246, 0.3); padding: 0.22rem 0.65rem; border-radius: 999px; margin-bottom: 0.45rem; }
        .prac-title { font-size: 1.9rem; font-weight: 800; margin-bottom: 0.25rem; }
        .prac-desc { font-size: 0.9rem; color: var(--text-secondary); max-width: 650px; }
        .mode-toggle { display: inline-flex; align-items: center; gap: 0.5rem; padding: 0.6rem 0.95rem; border-radius: var(--radius-md); background: var(--bg-card); border: 1px solid var(--border-medium); font-size: 0.84rem; cursor: pointer; }

        .stats-strip { display: grid; grid-template-columns: repeat(5, 1fr); gap: 0.8rem; margin-bottom: 1.25rem; }
        .stat-tile { padding: 0.95rem 1.05rem; display: flex; flex-direction: column; gap: 0.15rem; }
        .stat-tile span { font-size: 0.68rem; font-weight: 700; text-transform: uppercase; color: var(--text-muted); letter-spacing: 0.04em; }
        .stat-tile strong { font-size: 1.55rem; line-height: 1.1; }
        .stat-tile small { font-size: 0.72rem; color: var(--text-secondary); }

        .filter-card {
          padding: 1rem 1.15rem;
          display: flex;
          flex-wrap: wrap;
          gap: 0.75rem;
          align-items: flex-end;
          margin-bottom: 0.85rem;
        }
        .filter-field {
          display: flex;
          flex-direction: column;
          gap: 0.25rem;
          flex: 1 1 165px;
          min-width: 145px;
        }
        .filter-field.compact { flex: 0 1 120px; min-width: 110px; }
        .filter-field label {
          font-size: 0.68rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: var(--text-muted);
        }
        .filter-field select { width: 100%; cursor: pointer; }
        .reset-btn { height: 42px; align-self: flex-end; }

        .results-meta {
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 0.5rem;
          font-size: 0.82rem;
          color: var(--text-muted);
          margin-bottom: 0.75rem;
        }
        .no-repeat-chip { color: #4ade80; font-weight: 600; }
        .link-inline { background: none; border: none; color: #60a5fa; font-weight: 700; font-size: 0.82rem; cursor: pointer; padding: 0; }

        .empty-box { padding: 3rem 1.5rem; text-align: center; color: var(--text-secondary); }

        .table-shell { overflow-x: auto; padding: 0; }
        .prac-table { width: 100%; border-collapse: collapse; text-align: left; }
        .prac-table th {
          padding: 0.85rem 1rem;
          font-size: 0.72rem;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: var(--text-muted);
          background: rgba(255, 255, 255, 0.02);
          border-bottom: 1px solid var(--border-subtle);
        }
        :global(.q-row) {
          cursor: pointer;
          transition: background 0.15s ease;
          border-bottom: 1px solid var(--border-subtle);
        }
        :global(.q-row:hover),
        :global(.q-row.row-open) { background: rgba(255, 255, 255, 0.04); }
        :global(.q-row td) { padding: 0.9rem 1rem; vertical-align: middle; }
        :global(.num-cell) { font-size: 0.82rem; font-weight: 700; color: var(--text-muted); }
        :global(.stem-title) { font-size: 0.92rem; font-weight: 600; color: var(--text-primary); line-height: 1.4; }
        :global(.stem-sub) { font-size: 0.74rem; color: var(--text-muted); margin-top: 0.2rem; }
        :global(.chip-subj),
        :global(.chip-type),
        :global(.chip-diff) {
          display: inline-block;
          font-size: 0.68rem;
          font-weight: 800;
          padding: 0.18rem 0.5rem;
          border-radius: 999px;
          background: var(--bg-glass-strong);
          color: var(--text-secondary);
        }
        :global(.type-diff-cell) { display: flex; gap: 0.35rem; flex-wrap: wrap; }
        :global(.chip-diff.easy) { background: rgba(34, 197, 94, 0.15); color: #4ade80; }
        :global(.chip-diff.medium) { background: rgba(245, 158, 11, 0.15); color: #fbbf24; }
        :global(.chip-diff.hard) { background: rgba(239, 68, 68, 0.15); color: #f87171; }

        :global(.solved-badge) {
          display: inline-flex;
          align-items: center;
          gap: 0.25rem;
          font-size: 0.74rem;
          font-weight: 800;
          padding: 0.22rem 0.6rem;
          border-radius: 999px;
          white-space: nowrap;
        }
        :global(.solved-badge.yes) { background: rgba(34, 197, 94, 0.16); color: #4ade80; border: 1px solid rgba(34, 197, 94, 0.3); }
        :global(.solved-badge.wrong) { background: rgba(239, 68, 68, 0.16); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.3); }
        :global(.solved-badge.no) { background: rgba(148, 163, 184, 0.12); color: var(--text-muted); border: 1px solid var(--border-subtle); }

        :global(.action-cell) { text-align: right; white-space: nowrap; }
        :global(.btn-bm) {
          background: none;
          border: 1px solid var(--border-subtle);
          color: var(--text-muted);
          border-radius: var(--radius-sm);
          width: 30px;
          height: 30px;
          font-size: 0.95rem;
          cursor: pointer;
          margin-right: 0.4rem;
        }
        :global(.btn-bm.on) { color: #f59e0b; border-color: rgba(245, 158, 11, 0.45); background: rgba(245, 158, 11, 0.12); }
        :global(.btn-row-open) {
          background: rgba(59, 130, 246, 0.14);
          border: 1px solid rgba(59, 130, 246, 0.35);
          color: #60a5fa;
          border-radius: var(--radius-sm);
          padding: 0.35rem 0.65rem;
          font-size: 0.76rem;
          font-weight: 800;
          cursor: pointer;
        }

        :global(.detail-row td) {
          padding: 0;
          border-bottom: 1px solid var(--border-medium);
          background: rgba(0, 0, 0, 0.16);
        }
        :global(.solver-panel) { padding: 1.25rem 1.35rem; }
        :global(.solver-meta) {
          display: flex;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 0.5rem;
          font-size: 0.78rem;
          color: var(--text-muted);
          margin-bottom: 0.6rem;
        }
        :global(.solver-question) {
          white-space: pre-wrap;
          font-family: inherit;
          font-size: 0.98rem;
          font-weight: 600;
          line-height: 1.62;
          color: var(--text-primary);
          margin: 0 0 0.9rem 0;
        }
        :global(.prev-banner) { font-size: 0.76rem; padding: 0.35rem 0.7rem; border-radius: var(--radius-sm); margin-bottom: 0.75rem; display: inline-block; }
        :global(.prev-banner.ok) { background: rgba(34, 197, 94, 0.14); color: #4ade80; }
        :global(.prev-banner.bad) { background: rgba(239, 68, 68, 0.14); color: #f87171; }
        :global(.prev-banner.skip) { background: var(--bg-glass-strong); color: var(--text-muted); }
        :global(.solver-options) { display: flex; flex-direction: column; gap: 0.45rem; }
        :global(.s-opt) {
          display: flex;
          justify-content: space-between;
          gap: 0.5rem;
          text-align: left;
          padding: 0.65rem 0.9rem;
          border-radius: var(--radius-sm);
          background: var(--bg-card);
          border: 1.5px solid var(--border-subtle);
          color: var(--text-primary);
          font-family: inherit;
          cursor: pointer;
        }
        :global(.s-opt.chosen) { border-color: #3b82f6; background: rgba(59, 130, 246, 0.14); }
        :global(.s-opt.right) { border-color: #22c55e; background: rgba(34, 197, 94, 0.14); }
        :global(.s-opt.wrong) { border-color: #ef4444; background: rgba(239, 68, 68, 0.14); }
        :global(.solver-nat) { margin-bottom: 0.5rem; }
        :global(.solver-submit-row) { margin-top: 0.85rem; }

        :global(.mobile-row-chips) { display: none; gap: 0.3rem; flex-wrap: wrap; margin-top: 0.35rem; }
        .pagination-row { display: flex; justify-content: center; align-items: center; gap: 1rem; margin-top: 1.5rem; }

        @media (max-width: 960px) {
          .stats-strip { grid-template-columns: repeat(3, 1fr); }
        }
        @media (max-width: 680px) {
          .prac-header { margin-bottom: 1rem; }
          .prac-title { font-size: 1.55rem; }
          .mode-toggle { width: 100%; font-size: 0.8rem; padding: 0.55rem 0.75rem; }
          .stats-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.55rem; }
          .stats-strip .stat-tile:last-child { grid-column: span 2; }
          .filter-card {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 0.6rem;
            padding: 0.85rem;
          }
          .filter-field,
          .filter-field.compact { min-width: 0; }
          .filter-field:nth-child(1),
          .filter-field:nth-child(3) { grid-column: span 2; }
          .reset-btn { grid-column: span 2; width: 100%; justify-content: center; height: 38px; }
          .prac-table th:nth-child(1),
          :global(.q-row td:nth-child(1)),
          .prac-table th:nth-child(3),
          :global(.q-row td:nth-child(3)),
          .prac-table th:nth-child(4),
          :global(.q-row td:nth-child(4)) { display: none; }
          :global(.q-row td) { padding: 0.75rem 0.6rem; vertical-align: top; }
          .prac-table th { padding: 0.7rem 0.6rem; }
          :global(.stem-title) { font-size: 0.85rem; line-height: 1.38; }
          :global(.mobile-row-chips) { display: flex; }
          :global(.action-cell) { text-align: right; min-width: 78px; }
          :global(.btn-bm) { margin-right: 0; margin-bottom: 0.35rem; }
          :global(.btn-row-open) { display: block; width: 100%; padding: 0.3rem 0.45rem; font-size: 0.7rem; }
          :global(.solver-panel) { padding: 0.9rem 0.75rem; }
          :global(.solver-question) { font-size: 0.9rem; }
          :global(.s-opt) { flex-wrap: wrap; padding: 0.6rem 0.7rem; font-size: 0.85rem; }
          :global(.solver-submit-row .btn) { width: 100%; justify-content: center; }
        }
      `}</style>
    </div>
  );
}

function FragmentRow({
  isOpen,
  row,
  detail,
}: {
  isOpen: boolean;
  row: React.ReactNode;
  detail: React.ReactNode;
}) {
  return (
    <>
      {row}
      {isOpen && detail}
    </>
  );
}

export default function GatePracticePage() {
  return (
    <Suspense fallback={<div className="container page-wrapper">Loading GATE Practice Hub...</div>}>
      <GatePracticeContent />
    </Suspense>
  );
}
