'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import PointWiseExplanation from '@/components/gate/PointWiseExplanation';

export default function RbiResultPage() {
  const params = useParams();
  const attemptId = params.attemptId as string;
  const [data, setData] = useState<any>(null);
  const [filter, setFilter] = useState<'all' | 'correct' | 'incorrect' | 'unanswered'>('all');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/rbi/attempts/${attemptId}/result`, { cache: 'no-store' });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to load result');
        setData(json);
      } catch (e: any) { setError(e.message); }
      finally { setIsLoading(false); }
    })();
  }, [attemptId]);

  const toggleBm = async (questionId: string) => {
    const res = await fetch('/api/rbi/bookmarks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionId }),
    });
    if (!res.ok || !data) return;
    const j = await res.json();
    setData({ ...data, breakdown: data.breakdown.map((b: any) => (b.questionId === questionId ? { ...b, isBookmarked: j.bookmarked } : b)) });
  };

  if (isLoading) return <div className="container page-wrapper"><div className="skeleton" style={{ height: '180px' }} /></div>;
  if (error || !data) return <div className="container page-wrapper" style={{ textAlign: 'center' }}><p style={{ color: 'var(--color-incorrect)' }}>⚠️ {error}</p><Link href="/rbi/quiz" className="btn btn-primary">← Back</Link></div>;

  const { attempt, breakdown } = data;
  const filtered = breakdown.filter((b: any) =>
    filter === 'correct' ? b.isAttempted && b.isCorrect : filter === 'incorrect' ? b.isAttempted && !b.isCorrect : filter === 'unanswered' ? !b.isAttempted : true
  );

  return (
    <div className="container page-wrapper wrap">
      <div className="glass-card hero">
        <div className="ring">
          <strong>{attempt.score}</strong>
          <span>/ {attempt.maxScore}</span>
          <em>{attempt.percentage}%</em>
        </div>
        <div className="hmeta">
          <div className="pills">
            <span className="p-gold">RBI Grade A – Paper I</span>
            <span className="p-warn">Penalty: −{attempt.negativeMarks}</span>
            <span className="p-blue">Avg Time: {attempt.avgTimeSeconds}s / Q</span>
          </div>
          <h1>{attempt.quizTitle}</h1>
          <div className="mstats">
            <div className="ms ok"><strong>{attempt.correctCount}</strong><span>Correct</span></div>
            <div className="ms bad"><strong>{attempt.incorrectCount}</strong><span>Wrong</span></div>
            <div className="ms"><strong>{attempt.unansweredCount}</strong><span>Skipped</span></div>
            <div className="ms info"><strong>{attempt.attemptedCount}</strong><span>Attempted</span></div>
          </div>
          <div className="hacts">
            <Link href="/rbi/quiz" className="btn btn-primary">← RBI Mock Arena</Link>
            <Link href="/rbi/practice" className="btn btn-secondary">Practice Bank</Link>
            <Link href="/rbi/learn" className="btn btn-secondary">Revise Weak Topics</Link>
          </div>
        </div>
      </div>

      <section className="glass-card box">
        <h2>Section-Wise Performance</h2>
        <div className="sgrid">
          {attempt.subjectBreakdown.map((s: any) => (
            <div key={s.subjectCode} className="sr">
              <div className="sr-top"><strong>{s.subjectName}</strong><span>{s.correct}/{s.total} ({s.accuracy}%)</span></div>
              <div className="bar"><div className="fill" style={{ width: `${s.accuracy}%` }} /></div>
            </div>
          ))}
        </div>
        {attempt.weakTopics && attempt.weakTopics.length > 0 && (
          <div className="weak">
            <strong>Weak Topics Identified (&lt;60% accuracy):</strong>
            <div>{attempt.weakTopics.map((t: string) => <span key={t} className="wc">{t}</span>)}</div>
          </div>
        )}
      </section>

      <div className="filters">
        {(['all', 'correct', 'incorrect', 'unanswered'] as const).map((f) => (
          <button key={f} type="button" className={`fb ${filter === f ? 'on' : ''}`} onClick={() => setFilter(f)}>
            {f === 'all' ? `All (${breakdown.length})` : f === 'correct' ? `Correct (${attempt.correctCount})` : f === 'incorrect' ? `Wrong (${attempt.incorrectCount})` : `Skipped (${attempt.unansweredCount})`}
          </button>
        ))}
      </div>

      <div className="list">
        {filtered.map((item: any) => {
          const isOpen = Boolean(expanded[item.questionId]);
          return (
            <div key={item.questionId} className="card">
              <button type="button" className="csum" onClick={() => setExpanded((p) => ({ ...p, [item.questionId]: !isOpen }))}>
                <span className={`cb ${!item.isAttempted ? 'sk' : item.isCorrect ? 'ok' : 'bad'}`}>{!item.isAttempted ? '—' : item.isCorrect ? '✓' : '✕'}</span>
                <strong>Q{item.questionNumber}</strong>
                <span className="cs">{item.subjectCode}</span>
                <span className="cp">{item.text}</span>
                <span className="cm">{item.timeSpentSeconds}s • You: {item.selectedAnswer || '—'} | Ans: {item.correctAnswer}</span>
              </button>
              {isOpen && (
                <div className="cdet">
                  <div className="cd-top">
                    <span>{item.subjectName} • {item.topic} • {item.difficulty.toUpperCase()} • {item.timeSpentSeconds}s spent</span>
                    <button type="button" className="bm" onClick={() => toggleBm(item.questionId)}>{item.isBookmarked ? '★ Bookmarked' : '☆ Bookmark'}</button>
                  </div>
                  <p className="cstem">{item.text}</p>
                  <div className="copts">
                    {item.options.map((opt: string, idx: number) => {
                      const letter = String.fromCharCode(65 + idx);
                      const body = opt.replace(/^[(\s]*[A-Da-d][).:\s]+\s*/, '').trim();
                      const right = letter === item.correctAnswer;
                      const wrong = item.isAttempted && letter === item.selectedAnswer && !item.isCorrect;
                      return (
                        <div key={letter} className={`copt ${right ? 'r' : ''} ${wrong ? 'w' : ''}`}>
                          <strong>{letter}.</strong><span>{body || opt}</span>
                          {right && <em>✓ Correct</em>}{wrong && <em>Your Pick</em>}
                        </div>
                      );
                    })}
                  </div>
                  <PointWiseExplanation explanation={item.explanation} correctAnswer={item.correctAnswer} questionType="MCQ" />
                </div>
              )}
            </div>
          );
        })}
      </div>

      <style jsx>{`
        .wrap { max-width: 980px; margin: 0 auto; display: flex; flex-direction: column; gap: 1.15rem; }
        .hero { padding: 1.5rem; display: flex; align-items: center; gap: 1.5rem; flex-wrap: wrap; }
        .hero:hover, .box:hover { transform: none; }
        .ring { width: 136px; height: 136px; border-radius: 50%; border: 6px solid #f59e0b; display: flex; flex-direction: column; align-items: center; justify-content: center; flex-shrink: 0; }
        .ring strong { font-size: 2rem; line-height: 1; } .ring span { font-size: 0.78rem; color: var(--text-muted); } .ring em { font-style: normal; font-size: 0.72rem; font-weight: 800; color: #fbbf24; }
        .hmeta { flex: 1; min-width: 240px; }
        .pills { display: flex; gap: 0.4rem; flex-wrap: wrap; margin-bottom: 0.4rem; }
        .p-gold, .p-warn, .p-blue { font-size: 0.7rem; font-weight: 800; padding: 0.15rem 0.55rem; border-radius: 999px; }
        .p-gold { background: rgba(245, 158, 11, 0.18); color: #fbbf24; } .p-warn { background: rgba(239, 68, 68, 0.16); color: #f87171; } .p-blue { background: rgba(59, 130, 246, 0.16); color: #60a5fa; }
        .hmeta h1 { font-size: 1.25rem; font-weight: 800; margin-bottom: 0.7rem; }
        .mstats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.45rem; margin-bottom: 0.85rem; }
        .ms { background: var(--bg-glass); border: 1px solid var(--border-subtle); border-radius: 6px; padding: 0.5rem 0.3rem; text-align: center; }
        .ms strong { display: block; font-size: 1.15rem; } .ms span { font-size: 0.64rem; color: var(--text-muted); }
        .ms.ok strong { color: #4ade80; } .ms.bad strong { color: #f87171; } .ms.info strong { color: #60a5fa; }
        .hacts { display: flex; gap: 0.55rem; flex-wrap: wrap; }
        .box { padding: 1.3rem; } .box h2 { font-size: 1.05rem; font-weight: 800; margin-bottom: 0.8rem; }
        .sgrid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.7rem; }
        .sr { padding: 0.7rem 0.85rem; background: var(--bg-glass); border: 1px solid var(--border-subtle); border-radius: 8px; }
        .sr-top { display: flex; justify-content: space-between; font-size: 0.82rem; margin-bottom: 0.4rem; }
        .bar { height: 7px; border-radius: 999px; background: var(--bg-glass-strong); overflow: hidden; }
        .fill { height: 100%; background: linear-gradient(90deg, #f59e0b, #10b981); }
        .weak { margin-top: 0.9rem; font-size: 0.8rem; display: flex; flex-direction: column; gap: 0.4rem; }
        .weak > div { display: flex; flex-wrap: wrap; gap: 0.35rem; }
        .wc { padding: 0.16rem 0.5rem; border-radius: 999px; background: rgba(239, 68, 68, 0.16); color: #fca5a5; font-size: 0.72rem; font-weight: 700; }
        .filters { display: flex; gap: 0.45rem; flex-wrap: wrap; }
        .fb { padding: 0.4rem 0.8rem; border-radius: 999px; border: 1px solid var(--border-medium); background: var(--bg-card); color: var(--text-secondary); font-size: 0.78rem; font-weight: 700; cursor: pointer; }
        .fb.on { background: #f59e0b; border-color: #f59e0b; color: #1c1917; }
        .list { display: flex; flex-direction: column; gap: 0.5rem; }
        .card { background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: 8px; overflow: hidden; }
        .csum { width: 100%; display: flex; align-items: center; gap: 0.55rem; padding: 0.75rem 0.9rem; background: none; border: none; color: inherit; cursor: pointer; text-align: left; font-family: inherit; }
        .cb { width: 22px; height: 22px; border-radius: 5px; display: inline-flex; align-items: center; justify-content: center; font-size: 0.72rem; font-weight: 800; flex-shrink: 0; }
        .cb.ok { background: rgba(34, 197, 94, 0.2); color: #4ade80; } .cb.bad { background: rgba(239, 68, 68, 0.2); color: #f87171; } .cb.sk { background: var(--bg-glass-strong); color: var(--text-muted); }
        .cs { font-size: 0.66rem; font-weight: 800; color: #fbbf24; background: rgba(245, 158, 11, 0.16); padding: 0.1rem 0.4rem; border-radius: 4px; flex-shrink: 0; }
        .cp { flex: 1; font-size: 0.82rem; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
        .cm { font-size: 0.72rem; color: var(--text-muted); white-space: nowrap; }
        .cdet { padding: 1rem; border-top: 1px solid var(--border-subtle); }
        .cd-top { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 0.6rem; font-size: 0.74rem; color: var(--text-muted); }
        .bm { padding: 0.22rem 0.55rem; border-radius: 5px; border: 1px solid var(--border-medium); background: var(--bg-glass); color: var(--text-primary); font-size: 0.74rem; font-weight: 700; cursor: pointer; }
        .cstem { white-space: pre-wrap; margin-bottom: 0.7rem; font-size: 0.92rem; }
        .copts { display: flex; flex-direction: column; gap: 0.35rem; }
        .copt { display: flex; gap: 0.5rem; padding: 0.5rem 0.75rem; border-radius: 6px; border: 1px solid var(--border-subtle); background: var(--bg-glass); font-size: 0.85rem; }
        .copt.r { border-color: #22c55e; background: rgba(34, 197, 94, 0.12); } .copt.w { border-color: #ef4444; background: rgba(239, 68, 68, 0.1); }
        .copt span { flex: 1; } .copt em { font-style: normal; font-size: 0.7rem; font-weight: 800; color: #4ade80; } .copt.w em { color: #f87171; }
        @media (max-width: 700px) {
          .hero { flex-direction: column; text-align: center; padding: 1.15rem 0.95rem; } .pills, .hacts { justify-content: center; } .hacts :global(.btn) { width: 100%; }
          .hmeta { min-width: 0; width: 100%; }
          .mstats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .sgrid { grid-template-columns: minmax(0, 1fr); } .csum { flex-wrap: wrap; } .cp { flex-basis: 100%; white-space: normal; } .cm { margin-left: auto; }
          .cstem, .copt span { overflow-wrap: anywhere; }
        }
      `}</style>
    </div>
  );
}
