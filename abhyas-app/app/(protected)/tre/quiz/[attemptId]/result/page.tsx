'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { formatReadableMath } from '@/lib/utils/math-format';
import PointWiseExplanation from '@/components/gate/PointWiseExplanation';

interface TreResultPayload {
  attempt: {
    id: string;
    quizTitle: string;
    quizDate: string;
    mode: string;
    status: string;
    durationMinutes: number;
    totalQuestions: number;
    attemptedCount: number;
    correctCount: number;
    incorrectCount: number;
    unansweredCount: number;
    score: number;
    percentage: number;
    streakUpdated: boolean;
    subjectBreakdown: {
      subjectCode: string;
      subjectName: string;
      total: number;
      attempted: number;
      correct: number;
      incorrect: number;
      unanswered: number;
      accuracy: number;
    }[];
  };
  streak: {
    currentStreak: number;
    longestStreak: number;
    totalCompletedDays: number;
  };
  breakdown: {
    questionId: string;
    questionNumber: number;
    subjectCode: string;
    subjectName: string;
    topic: string;
    difficulty: string;
    text: string;
    options: string[];
    textHi: string;
    optionsHi: string[];
    selectedAnswer: string;
    correctAnswer: string;
    isAttempted: boolean;
    isCorrect: boolean;
    isBookmarked: boolean;
    explanation: string;
    explanationHi: string;
  }[];
}

export default function TreQuizResultPage() {
  const params = useParams();
  const attemptId = params.attemptId as string;
  const [data, setData] = useState<TreResultPayload | null>(null);
  const [filter, setFilter] = useState<'all' | 'correct' | 'incorrect' | 'unanswered'>('all');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/tre/attempts/${attemptId}/result`, { cache: 'no-store' });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to load result');
        setData(json);
      } catch (e: any) {
        setError(e.message || 'Could not load result');
      } finally {
        setIsLoading(false);
      }
    })();
  }, [attemptId]);

  const toggleBookmark = async (questionId: string) => {
    const res = await fetch('/api/tre/bookmarks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionId, action: 'toggle' }),
    });
    if (!res.ok || !data) return;
    const json = await res.json();
    setData({
      ...data,
      breakdown: data.breakdown.map((b) =>
        b.questionId === questionId ? { ...b, isBookmarked: json.bookmarked } : b
      ),
    });
  };

  if (isLoading) {
    return (
      <div className="container page-wrapper">
        <div className="skeleton" style={{ height: '180px', marginBottom: '1rem' }} />
        <div className="skeleton" style={{ height: '240px' }} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="container page-wrapper" style={{ textAlign: 'center' }}>
        <p style={{ color: 'var(--color-incorrect)', marginBottom: '1rem' }}>⚠️ {error || 'Result not found'}</p>
        <Link href="/tre/quiz" className="btn btn-primary">← Back to TRE Daily Quiz</Link>
      </div>
    );
  }

  const { attempt, streak, breakdown } = data;
  const filtered = breakdown.filter((b) => {
    if (filter === 'correct') return b.isAttempted && b.isCorrect;
    if (filter === 'incorrect') return b.isAttempted && !b.isCorrect;
    if (filter === 'unanswered') return !b.isAttempted;
    return true;
  });

  return (
    <div className="container page-wrapper tre-result-wrap">
      <div className="glass-card hero-score">
        <div className="score-ring">
          <strong className="score-num">{attempt.score}</strong>
          <span className="score-tot">/{attempt.totalQuestions}</span>
          <span className="score-pct">{attempt.percentage}%</span>
        </div>

        <div className="hero-meta">
          <div className="meta-pills">
            <span className="pill pill-purple">{attempt.mode === 'official' ? 'Official Streak Attempt' : 'Retake / Archive'}</span>
            {attempt.status === 'AUTO_SUBMITTED' && <span className="pill pill-warn">Auto-Submitted</span>}
            {attempt.streakUpdated && <span className="pill pill-ok">🔥 Streak: {streak.currentStreak} days</span>}
          </div>
          <h1 className="res-title">{attempt.quizTitle}</h1>
          <div className="mini-stats">
            <div className="ms-box ok"><strong>{attempt.correctCount}</strong><span>Correct</span></div>
            <div className="ms-box bad"><strong>{attempt.incorrectCount}</strong><span>Wrong</span></div>
            <div className="ms-box muted"><strong>{attempt.unansweredCount}</strong><span>Skipped</span></div>
            <div className="ms-box info"><strong>{attempt.attemptedCount}</strong><span>Attempted</span></div>
          </div>
          <div className="hero-actions">
            <Link href="/tre/quiz" className="btn btn-primary">← Daily Streak Arena</Link>
            <Link href="/tre/practice" className="btn btn-secondary">Open Practice Hub</Link>
          </div>
        </div>
      </div>

      {/* Subject-Wise Performance (2-col aligned cards) */}
      <section className="glass-card subj-card">
        <h2 className="subj-heading">Subject-Wise Performance</h2>
        <div className="subj-grid">
          {attempt.subjectBreakdown.map((s) => (
            <div key={s.subjectCode} className="subj-row">
              <div className="subj-row-top">
                <strong className="subj-name">{s.subjectName}</strong>
                <span className="subj-stat">{s.correct}/{s.total} correct ({s.accuracy}%)</span>
              </div>
              <div className="subj-bar">
                <div className="subj-fill" style={{ width: `${s.accuracy}%` }} />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Filter Bar */}
      <div className="filter-row">
        {(['all', 'correct', 'incorrect', 'unanswered'] as const).map((f) => (
          <button
            key={f}
            type="button"
            className={`f-btn ${filter === f ? 'active' : ''}`}
            onClick={() => setFilter(f)}
          >
            {f === 'all' ? `All (${breakdown.length})` : f === 'correct' ? `Correct (${attempt.correctCount})` : f === 'incorrect' ? `Wrong (${attempt.incorrectCount})` : `Skipped (${attempt.unansweredCount})`}
          </button>
        ))}
      </div>

      {/* Expandable Bilingual Q&A Review */}
      <div className="q-review-list">
        {filtered.map((item) => {
          const isOpen = Boolean(expanded[item.questionId]);
          const statusClass = !item.isAttempted ? 'skipped' : item.isCorrect ? 'ok' : 'bad';
          const hasHiStem = Boolean(item.textHi && item.textHi.trim() !== item.text.trim());

          return (
            <div key={item.questionId} className={`q-card st-${statusClass}`}>
              <button
                type="button"
                className="q-summary"
                onClick={() => setExpanded((p) => ({ ...p, [item.questionId]: !isOpen }))}
              >
                <span className={`q-badge ${statusClass}`}>
                  {!item.isAttempted ? '—' : item.isCorrect ? '✓' : '✕'}
                </span>
                <span className="q-num">Q{item.questionNumber}</span>
                <span className="q-subj-chip">{item.subjectName}</span>
                <span className="q-preview">{formatReadableMath(item.text)}</span>
                <span className="q-ans-meta">
                  You: {item.selectedAnswer || '—'} | Ans: {item.correctAnswer} {isOpen ? '▲' : '▼'}
                </span>
              </button>

              {isOpen && (
                <div className="q-detail">
                  <div className="qd-top">
                    <span className="qd-meta">{item.subjectName} • {item.topic} • {item.difficulty.toUpperCase()}</span>
                    <button type="button" className="btn-bm" onClick={() => toggleBookmark(item.questionId)}>
                      {item.isBookmarked ? '★ Bookmarked' : '☆ Bookmark'}
                    </button>
                  </div>

                  <p className="qd-stem-en">{formatReadableMath(item.text)}</p>
                  {hasHiStem && <p className="qd-stem-hi">{formatReadableMath(item.textHi)}</p>}

                  <div className="qd-opts">
                    {item.options.map((opt, idx) => {
                      const letter = String.fromCharCode(65 + idx);
                      const cleanEn = opt.replace(/^[(\s]*[A-Da-d][).:\s]+\s*/, '').trim();
                      const rawHi = item.optionsHi?.[idx] || '';
                      const cleanHi = rawHi.replace(/^[(\s]*[A-Da-d][).:\s]+\s*/, '').trim();
                      const isCorrectOpt = letter === item.correctAnswer;
                      const isUserWrong = item.isAttempted && letter === item.selectedAnswer && !item.isCorrect;

                      return (
                        <div key={letter} className={`qd-opt ${isCorrectOpt ? 'is-correct' : ''} ${isUserWrong ? 'is-wrong' : ''}`}>
                          <strong>{letter}.</strong>
                          <div className="qd-opt-copy">
                            <span>{formatReadableMath(cleanEn || opt)}</span>
                            {cleanHi && cleanHi !== cleanEn && <span className="qd-opt-hi">{formatReadableMath(cleanHi)}</span>}
                          </div>
                          {isCorrectOpt && <span className="tag-ok">✓ Correct</span>}
                          {isUserWrong && <span className="tag-bad">Your Pick</span>}
                        </div>
                      );
                    })}
                  </div>

                  <PointWiseExplanation
                    explanation={item.explanation}
                    explanationHi={item.explanationHi}
                    correctAnswer={item.correctAnswer}
                    questionType="MCQ"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      <style jsx>{`
        .tre-result-wrap { max-width: 980px; margin: 0 auto; display: flex; flex-direction: column; gap: 1.25rem; }
        .hero-score { padding: 1.65rem; display: flex; align-items: center; gap: 1.75rem; flex-wrap: wrap; }
        .hero-score:hover { transform: none; }
        .score-ring {
          width: 132px; height: 132px; border-radius: 50%; border: 6px solid #8b5cf6;
          display: flex; flex-direction: column; align-items: center; justify-content: center; flex-shrink: 0;
          background: rgba(139, 92, 246, 0.08);
        }
        .score-num { font-size: 2.3rem; font-weight: 800; line-height: 1; }
        .score-tot { font-size: 0.9rem; color: var(--text-muted); }
        .score-pct { font-size: 0.85rem; font-weight: 800; color: #a78bfa; margin-top: 0.15rem; }
        .hero-meta { flex: 1; min-width: 240px; }
        .meta-pills { display: flex; gap: 0.45rem; flex-wrap: wrap; margin-bottom: 0.5rem; }
        .pill { font-size: 0.7rem; font-weight: 800; padding: 0.18rem 0.6rem; border-radius: 999px; }
        .pill-purple { background: rgba(139, 92, 246, 0.16); color: #c084fc; }
        .pill-warn { background: rgba(245, 158, 11, 0.16); color: #fbbf24; }
        .pill-ok { background: rgba(34, 197, 94, 0.16); color: #4ade80; }
        .res-title { font-size: 1.35rem; font-weight: 800; margin-bottom: 0.85rem; }
        .mini-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.55rem; margin-bottom: 1rem; }
        .ms-box { padding: 0.55rem 0.4rem; border-radius: var(--radius-sm); background: var(--bg-glass); border: 1px solid var(--border-subtle); text-align: center; }
        .ms-box strong { display: block; font-size: 1.2rem; }
        .ms-box span { font-size: 0.68rem; color: var(--text-muted); }
        .ms-box.ok strong { color: #4ade80; }
        .ms-box.bad strong { color: #f87171; }
        .ms-box.info strong { color: #a78bfa; }
        .hero-actions { display: flex; gap: 0.65rem; flex-wrap: wrap; }

        .subj-card { padding: 1.35rem 1.5rem; }
        .subj-card:hover { transform: none; }
        .subj-heading { font-size: 1.1rem; font-weight: 800; margin-bottom: 1rem; }
        .subj-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.85rem; }
        .subj-row { padding: 0.8rem 0.95rem; border-radius: var(--radius-md); background: var(--bg-glass); border: 1px solid var(--border-subtle); display: flex; flex-direction: column; gap: 0.5rem; }
        .subj-row-top { display: flex; justify-content: space-between; align-items: baseline; gap: 0.5rem; }
        .subj-name { font-size: 0.88rem; color: var(--text-primary); }
        .subj-stat { font-size: 0.78rem; color: var(--text-secondary); white-space: nowrap; }
        .subj-bar { height: 7px; border-radius: 999px; background: var(--bg-glass-strong); overflow: hidden; }
        .subj-fill { height: 100%; background: linear-gradient(90deg, #8b5cf6, #22c55e); border-radius: 999px; }

        .filter-row { display: flex; gap: 0.45rem; flex-wrap: wrap; }
        .f-btn {
          padding: 0.45rem 0.9rem; border-radius: 999px; border: 1px solid var(--border-medium);
          background: var(--bg-card); color: var(--text-secondary); font-size: 0.82rem; font-weight: 700; cursor: pointer;
        }
        .f-btn.active { background: #8b5cf6; border-color: #8b5cf6; color: #fff; }

        .q-review-list { display: flex; flex-direction: column; gap: 0.6rem; }
        .q-card { border-radius: var(--radius-md); background: var(--bg-card); border: 1px solid var(--border-subtle); overflow: hidden; }
        .q-summary {
          width: 100%; display: flex; align-items: center; gap: 0.65rem; padding: 0.85rem 1rem;
          background: none; border: none; color: inherit; cursor: pointer; text-align: left; font-family: inherit;
        }
        .q-badge {
          width: 24px; height: 24px; border-radius: 6px; display: inline-flex; align-items: center; justify-content: center;
          font-size: 0.76rem; font-weight: 800; flex-shrink: 0;
        }
        .q-badge.ok { background: rgba(34, 197, 94, 0.2); color: #4ade80; }
        .q-badge.bad { background: rgba(239, 68, 68, 0.2); color: #f87171; }
        .q-badge.skipped { background: var(--bg-glass-strong); color: var(--text-muted); }
        .q-num { font-weight: 800; font-size: 0.85rem; flex-shrink: 0; }
        .q-subj-chip { font-size: 0.7rem; font-weight: 700; color: #c084fc; background: rgba(139, 92, 246, 0.14); padding: 0.14rem 0.45rem; border-radius: 4px; flex-shrink: 0; }
        .q-preview { flex: 1; font-size: 0.86rem; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
        .q-ans-meta { font-size: 0.76rem; color: var(--text-muted); white-space: nowrap; flex-shrink: 0; }

        .q-detail { padding: 1rem 1.15rem 1.15rem; border-top: 1px solid var(--border-subtle); background: rgba(255, 255, 255, 0.015); }
        .qd-top { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.7rem; }
        .qd-meta { font-size: 0.76rem; color: var(--text-muted); font-weight: 700; }
        .btn-bm { padding: 0.3rem 0.65rem; border-radius: var(--radius-sm); border: 1px solid var(--border-medium); background: var(--bg-glass); color: var(--text-primary); font-size: 0.76rem; font-weight: 700; cursor: pointer; }
        .qd-stem-en { font-size: 0.96rem; line-height: 1.55; margin-bottom: 0.4rem; }
        .qd-stem-hi { font-size: 0.93rem; line-height: 1.6; color: var(--text-secondary); margin-bottom: 0.8rem; }
        .qd-opts { display: flex; flex-direction: column; gap: 0.45rem; }
        .qd-opt { display: flex; align-items: flex-start; gap: 0.6rem; padding: 0.6rem 0.8rem; border-radius: var(--radius-sm); border: 1px solid var(--border-subtle); background: var(--bg-glass); font-size: 0.88rem; }
        .qd-opt.is-correct { border-color: #22c55e; background: rgba(34, 197, 94, 0.12); }
        .qd-opt.is-wrong { border-color: #ef4444; background: rgba(239, 68, 68, 0.1); }
        .qd-opt-copy { flex: 1; display: flex; flex-direction: column; gap: 0.15rem; min-width: 0; }
        .qd-opt-hi { font-size: 0.84rem; color: var(--text-secondary); }
        .tag-ok { font-size: 0.72rem; font-weight: 800; color: #4ade80; flex-shrink: 0; }
        .tag-bad { font-size: 0.72rem; font-weight: 800; color: #f87171; flex-shrink: 0; }

        @media (max-width: 700px) {
          .hero-score { flex-direction: column; text-align: center; padding: 1.25rem 1rem; gap: 1rem; }
          .meta-pills, .hero-actions { justify-content: center; }
          .hero-actions :global(.btn) { width: 100%; justify-content: center; }
          .subj-grid { grid-template-columns: 1fr; }
          .q-summary { flex-wrap: wrap; gap: 0.45rem; padding: 0.75rem 0.85rem; }
          .q-preview { flex-basis: 100%; white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
          .q-ans-meta { margin-left: auto; }
          .qd-opt { flex-wrap: wrap; }
        }
      `}</style>
    </div>
  );
}
