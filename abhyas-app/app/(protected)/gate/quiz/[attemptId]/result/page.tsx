'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { formatReadableMath } from '@/lib/utils/math-format';
import PointWiseExplanation from '@/components/gate/PointWiseExplanation';

interface BreakdownItem {
  questionId: string;
  questionNumber: number;
  subjectCode: string;
  subjectName: string;
  topic: string;
  questionType: 'MCQ' | 'NAT';
  difficulty: 'easy' | 'medium' | 'hard';
  text: string;
  options: string[];
  selectedAnswer: string;
  correctAnswer: string;
  natRange: { min: number; max: number } | null;
  isAttempted: boolean;
  isCorrect: boolean;
  isMarkedForReview: boolean;
  isBookmarked: boolean;
  explanation: string;
}

interface ResultPayload {
  attempt: {
    id: string;
    quizTitle: string;
    quizDate: string;
    mode: string;
    status: string;
    submittedAt: string;
    totalQuestions: number;
    attemptedCount: number;
    correctCount: number;
    incorrectCount: number;
    unansweredCount: number;
    markedForReviewCount: number;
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
  typeStats: {
    MCQ: { total: number; attempted: number; correct: number };
    NAT: { total: number; attempted: number; correct: number };
  };
  streak: {
    currentStreak: number;
    longestStreak: number;
    totalCompletedDays: number;
  };
  breakdown: BreakdownItem[];
}

export default function GateQuizResultPage() {
  const params = useParams();
  const attemptId = params.attemptId as string;

  const [data, setData] = useState<ResultPayload | null>(null);
  const [filter, setFilter] = useState<'all' | 'correct' | 'incorrect' | 'unanswered'>('all');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/gate/attempts/${attemptId}/result`, { cache: 'no-store' })
      .then(async (res) => {
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || 'Could not load result');
        return j;
      })
      .then(setData)
      .catch((e) => setError(e.message));
  }, [attemptId]);

  const toggleBookmark = async (questionId: string) => {
    const res = await fetch('/api/gate/bookmarks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionId, action: 'toggle' }),
    });
    if (!res.ok) return;
    const { bookmarked } = await res.json();
    setData((prev) =>
      prev
        ? {
            ...prev,
            breakdown: prev.breakdown.map((item) =>
              item.questionId === questionId ? { ...item, isBookmarked: bookmarked } : item
            ),
          }
        : prev
    );
  };

  if (error) {
    return (
      <div className="container page-wrapper">
        <div className="empty-state">
          <p className="empty-state-text">⚠️ {error}</p>
          <Link href="/gate/quiz" className="btn btn-primary">← Back to Daily Quiz</Link>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="container page-wrapper" style={{ maxWidth: '960px' }}>
        <div className="skeleton" style={{ height: '240px', marginBottom: '1.5rem' }} />
        <div className="skeleton" style={{ height: '320px' }} />
      </div>
    );
  }

  const { attempt, typeStats, streak, breakdown } = data;
  const scoreColor = attempt.percentage >= 70 ? '#22c55e' : attempt.percentage >= 40 ? '#f59e0b' : '#ef4444';

  const filtered = breakdown.filter((b) => {
    if (filter === 'correct') return b.isCorrect;
    if (filter === 'incorrect') return b.isAttempted && !b.isCorrect;
    if (filter === 'unanswered') return !b.isAttempted;
    return true;
  });

  return (
    <div className="container page-wrapper result-wrap">
      <div className="top-nav-row">
        <Link href="/gate/quiz" className="btn btn-ghost">← Daily Quiz Arena</Link>
        <Link href="/gate/practice" className="btn btn-secondary">Revise in Practice Hub →</Link>
      </div>

      {/* Score Summary */}
      <div className="glass-card hero-score">
        <div>
          <span className="res-pill">
            {attempt.status === 'AUTO_SUBMITTED' ? '⏱ AUTO-SUBMITTED' : '✓ SUBMITTED'} • {attempt.mode.toUpperCase()}
          </span>
          <h1 className="res-title">{attempt.quizTitle}</h1>
          <p className="res-sub">
            {attempt.streakUpdated
              ? `🔥 Daily streak updated! Current streak: ${streak.currentStreak} day(s) | Longest: ${streak.longestStreak} day(s)`
              : `Attempt recorded (${attempt.mode} mode). Streak: ${streak.currentStreak} day(s).`}
          </p>

          <div className="mini-stats">
            <div className="ms ok"><strong>{attempt.correctCount}</strong><span>Correct</span></div>
            <div className="ms bad"><strong>{attempt.incorrectCount}</strong><span>Incorrect</span></div>
            <div className="ms skip"><strong>{attempt.unansweredCount}</strong><span>Skipped</span></div>
            <div className="ms"><strong>{attempt.totalQuestions}</strong><span>Total</span></div>
          </div>

          <div className="type-row">
            <span>MCQ: <strong>{typeStats.MCQ.correct}/{typeStats.MCQ.total}</strong></span>
            <span>•</span>
            <span>NAT: <strong>{typeStats.NAT.correct}/{typeStats.NAT.total}</strong></span>
          </div>
        </div>

        <div className="ring-box">
          <svg viewBox="0 0 120 120" width="136" height="136">
            <circle cx="60" cy="60" r="52" fill="none" stroke="var(--border-subtle)" strokeWidth="9" />
            <circle
              cx="60"
              cy="60"
              r="52"
              fill="none"
              stroke={scoreColor}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={`${(attempt.percentage / 100) * 327} 327`}
              transform="rotate(-90 60 60)"
            />
          </svg>
          <div className="ring-center">
            <strong style={{ color: scoreColor }}>{attempt.percentage}%</strong>
            <span>{attempt.score}/{attempt.totalQuestions}</span>
          </div>
        </div>
      </div>

      {/* Subject Breakdown */}
      <div className="glass-card subj-panel">
        <div className="subj-panel-head">
          <h2 className="panel-title" style={{ marginBottom: 0 }}>Subject-Wise Performance (11 CS/IT Subjects)</h2>
          <span className="subj-panel-hint">Accuracy = Correct ÷ Attempted</span>
        </div>
        <div className="subj-bars">
          {attempt.subjectBreakdown.map((s) => (
            <div key={s.subjectCode} className="sbar-item">
              <div className="sbar-top">
                <span className="sbar-name">{s.subjectName}</span>
                <span className="sbar-stats">
                  <span className="sbar-frac">
                    <strong>{s.correct}</strong>/{s.total} correct
                  </span>
                  <span className={`sbar-acc ${s.attempted === 0 ? 'empty' : s.accuracy >= 70 ? 'good' : s.accuracy >= 40 ? 'mid' : 'low'}`}>
                    {s.attempted > 0 ? `${s.accuracy}%` : '—'}
                  </span>
                </span>
              </div>
              <div className="sbar-track">
                <div
                  className="sbar-fill"
                  style={{
                    width: `${s.attempted > 0 ? s.accuracy : 0}%`,
                    background: s.accuracy >= 70 ? '#22c55e' : s.accuracy >= 40 ? '#f59e0b' : '#ef4444',
                  }}
                />
              </div>
              <div className="sbar-foot">
                <span>{s.attempted} attempted</span>
                <span>•</span>
                <span>{s.unanswered} skipped</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Question Breakdown */}
      <div className="breakdown-header">
        <h2 className="panel-title" style={{ marginBottom: 0 }}>Question Breakdown &amp; Solutions</h2>
        <div className="filter-row">
          {(['all', 'correct', 'incorrect', 'unanswered'] as const).map((f) => (
            <button
              key={f}
              type="button"
              className={`fbtn ${filter === f ? 'active' : ''}`}
              onClick={() => setFilter(f)}
            >
              {f.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div className="q-list">
        {filtered.map((q) => {
          const isOpen = expanded === q.questionId;
          return (
            <div
              key={q.questionId}
              className={`glass-card q-item ${q.isCorrect ? 'ok' : q.isAttempted ? 'bad' : 'skip'}`}
            >
              <button
                type="button"
                className="q-summary"
                onClick={() => setExpanded(isOpen ? null : q.questionId)}
              >
                <span>{q.isCorrect ? '✅' : q.isAttempted ? '❌' : '⬜'}</span>
                <strong>Q{q.questionNumber}</strong>
                <span className="qs-subj">{q.subjectCode} • {q.questionType}</span>
                <span className="qs-text">{formatReadableMath(q.text)}</span>
                <span className="qs-ans">
                  You: {q.selectedAnswer || '—'} | Ans: {q.correctAnswer}
                </span>
                <span>{isOpen ? '▴' : '▾'}</span>
              </button>

              {isOpen && (
                <div className="q-detail">
                  <div className="qd-head">
                    <span className="qd-meta">{q.subjectName} • {q.topic} • {q.difficulty.toUpperCase()}</span>
                    <button
                      type="button"
                      className={`btn btn-sm ${q.isBookmarked ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => toggleBookmark(q.questionId)}
                    >
                      {q.isBookmarked ? '★ Bookmarked' : '☆ Bookmark'}
                    </button>
                  </div>
                  <p className="qd-text">{formatReadableMath(q.text)}</p>
                  {q.questionType === 'MCQ' && q.options.length > 0 && (
                    <div className="qd-options">
                      {q.options.map((opt, idx) => {
                        const letter = String.fromCharCode(65 + idx);
                        const isRight = letter === q.correctAnswer;
                        const isUser = letter === q.selectedAnswer;
                        return (
                          <div key={idx} className={`qd-opt ${isRight ? 'right' : isUser && !isRight ? 'wrong' : ''}`}>
                            <span>{formatReadableMath(opt)}</span>
                            {isRight && <strong>✓ Correct</strong>}
                            {isUser && !isRight && <strong>✗ Your Choice</strong>}
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {q.questionType === 'NAT' && (
                    <div className="qd-nat">
                      Your answer: <strong>{q.selectedAnswer || 'Unanswered'}</strong> | Correct:{' '}
                      <strong>{q.correctAnswer}</strong>
                      {q.natRange ? ` (accepted: ${q.natRange.min} to ${q.natRange.max})` : ''}
                    </div>
                  )}
                  <PointWiseExplanation
                    explanation={q.explanation}
                    correctAnswer={q.correctAnswer}
                    natRange={q.natRange}
                    questionType={q.questionType}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      <style jsx>{`
        .result-wrap { max-width: 1000px; margin: 0 auto; }
        .top-nav-row { display: flex; justify-content: space-between; margin-bottom: 1.25rem; flex-wrap: wrap; gap: 0.5rem; }
        .hero-score { padding: 2rem; display: flex; justify-content: space-between; align-items: center; gap: 2rem; flex-wrap: wrap; margin-bottom: 1.5rem; }
        .res-pill { display: inline-block; font-size: 0.72rem; font-weight: 800; letter-spacing: 0.06em; color: #60a5fa; background: rgba(59, 130, 246, 0.14); padding: 0.22rem 0.65rem; border-radius: 999px; margin-bottom: 0.5rem; }
        .res-title { font-size: 1.5rem; font-weight: 800; margin-bottom: 0.35rem; }
        .res-sub { font-size: 0.9rem; color: var(--text-secondary); margin-bottom: 1.15rem; }
        .mini-stats { display: flex; gap: 0.75rem; flex-wrap: wrap; margin-bottom: 0.75rem; }
        .ms { background: var(--bg-glass); border: 1px solid var(--border-subtle); border-radius: var(--radius-md); padding: 0.5rem 0.9rem; min-width: 78px; display: flex; flex-direction: column; align-items: center; }
        .ms strong { font-size: 1.25rem; }
        .ms span { font-size: 0.68rem; color: var(--text-muted); text-transform: uppercase; font-weight: 700; }
        .ms.ok strong { color: #22c55e; }
        .ms.bad strong { color: #ef4444; }
        .type-row { display: flex; gap: 0.6rem; font-size: 0.86rem; color: var(--text-secondary); }
        .ring-box { position: relative; width: 136px; height: 136px; flex-shrink: 0; }
        .ring-center { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
        .ring-center strong { font-size: 1.7rem; line-height: 1; }
        .ring-center span { font-size: 0.8rem; color: var(--text-muted); margin-top: 0.2rem; }
        .subj-panel { padding: 1.5rem; margin-bottom: 1.75rem; }
        .subj-panel-head { display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 1.15rem; }
        .subj-panel-hint { font-size: 0.74rem; color: var(--text-muted); font-weight: 600; }
        .panel-title { font-size: 1.15rem; font-weight: 800; margin-bottom: 1rem; }
        .subj-bars { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.8rem; }
        .sbar-item { background: var(--bg-glass); border: 1px solid var(--border-subtle); border-radius: var(--radius-md); padding: 0.85rem 1rem; display: flex; flex-direction: column; gap: 0.45rem; min-width: 0; }
        .sbar-top { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; min-width: 0; }
        .sbar-name { font-size: 0.88rem; font-weight: 700; color: var(--text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .sbar-stats { display: inline-flex; align-items: center; gap: 0.5rem; flex-shrink: 0; white-space: nowrap; }
        .sbar-frac { font-size: 0.76rem; color: var(--text-secondary); }
        .sbar-frac strong { color: var(--text-primary); }
        .sbar-acc { font-size: 0.72rem; font-weight: 800; padding: 0.14rem 0.48rem; border-radius: 999px; min-width: 38px; text-align: center; }
        .sbar-acc.empty { background: var(--bg-glass-strong); color: var(--text-muted); }
        .sbar-acc.good { background: rgba(34, 197, 94, 0.16); color: #4ade80; }
        .sbar-acc.mid { background: rgba(245, 158, 11, 0.16); color: #fbbf24; }
        .sbar-acc.low { background: rgba(239, 68, 68, 0.16); color: #f87171; }
        .sbar-track { height: 7px; background: var(--bg-glass-strong); border-radius: 999px; overflow: hidden; }
        .sbar-fill { height: 100%; border-radius: 999px; transition: width 0.3s ease; }
        .sbar-foot { display: flex; gap: 0.4rem; font-size: 0.7rem; color: var(--text-muted); }
        @media (max-width: 720px) {
          .subj-bars { grid-template-columns: 1fr; }
        }
        .breakdown-header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.75rem; margin-bottom: 1rem; }
        .filter-row { display: flex; gap: 0.4rem; flex-wrap: wrap; }
        .fbtn { padding: 0.35rem 0.75rem; border-radius: 999px; border: 1px solid var(--border-subtle); background: var(--bg-glass); color: var(--text-secondary); font-size: 0.72rem; font-weight: 800; cursor: pointer; }
        .fbtn.active { background: #2563eb; color: #fff; border-color: #2563eb; }
        .q-list { display: flex; flex-direction: column; gap: 0.6rem; }
        .q-item { overflow: hidden; border-left: 4px solid var(--text-muted); }
        .q-item.ok { border-left-color: #22c55e; }
        .q-item.bad { border-left-color: #ef4444; }
        .q-summary { width: 100%; background: none; border: none; color: inherit; padding: 0.85rem 1rem; display: flex; align-items: center; gap: 0.65rem; text-align: left; cursor: pointer; font-family: inherit; font-size: 0.86rem; }
        .qs-subj { font-size: 0.72rem; font-weight: 700; color: var(--text-muted); flex-shrink: 0; }
        .qs-text { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--text-secondary); }
        .qs-ans { font-size: 0.75rem; font-weight: 700; flex-shrink: 0; }
        .q-detail { padding: 1.15rem; border-top: 1px solid var(--border-subtle); background: var(--bg-glass); }
        .qd-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.75rem; }
        .qd-meta { font-size: 0.78rem; color: var(--text-muted); font-weight: 700; }
        .qd-text { font-weight: 600; line-height: 1.6; margin-bottom: 0.85rem; white-space: pre-wrap; }
        .qd-options { display: flex; flex-direction: column; gap: 0.45rem; margin-bottom: 0.9rem; }
        .qd-opt { display: flex; justify-content: space-between; gap: 0.5rem; padding: 0.6rem 0.85rem; border-radius: var(--radius-sm); background: var(--bg-card); border: 1px solid var(--border-subtle); font-size: 0.88rem; }
        .qd-opt.right { border-color: #22c55e; background: rgba(34, 197, 94, 0.14); }
        .qd-opt.wrong { border-color: #ef4444; background: rgba(239, 68, 68, 0.14); }
        .qd-nat { padding: 0.75rem 0.95rem; border-radius: var(--radius-sm); background: var(--bg-card); margin-bottom: 0.9rem; font-size: 0.9rem; }
        .qd-exp { padding: 0.85rem 1rem; border-radius: var(--radius-sm); background: rgba(16, 185, 129, 0.08); border-left: 3px solid #10b981; font-size: 0.88rem; line-height: 1.55; }
        .qd-exp p { margin-top: 0.35rem; white-space: pre-wrap; }
        @media (max-width: 640px) {
          .hero-score {
            padding: 1.25rem;
            flex-direction: column;
            text-align: center;
            gap: 1.25rem;
          }
          .mini-stats {
            display: grid;
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 0.4rem;
            width: 100%;
          }
          .ms {
            min-width: 0;
            padding: 0.45rem 0.25rem;
          }
          .ms strong { font-size: 1.05rem; }
          .ms span { font-size: 0.58rem; }
          .type-row { justify-content: center; }
          .subj-panel { padding: 1.1rem; }
          .sbar-top { flex-wrap: wrap; gap: 0.35rem; }
          .sbar-name { white-space: normal; }
          .q-summary {
            flex-wrap: wrap;
            gap: 0.4rem;
            padding: 0.75rem 0.8rem;
          }
          .qs-text { display: none; }
          .qs-ans { margin-left: auto; font-size: 0.72rem; }
          .q-detail { padding: 0.9rem 0.8rem; }
          .qd-opt { flex-wrap: wrap; }
        }
      `}</style>
    </div>
  );
}
