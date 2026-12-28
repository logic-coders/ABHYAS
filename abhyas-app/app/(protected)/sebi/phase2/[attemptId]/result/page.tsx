'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import PointWiseExplanation from '@/components/gate/PointWiseExplanation';
import SebiStemRenderer, { SebiInlineText } from '@/components/sebi/SebiStemRenderer';
import { formatPlainPreviewText } from '@/lib/utils/math-format';

export default function SebiPhase2ResultPage() {
  const params = useParams();
  const attemptId = params.attemptId as string;
  const [data, setData] = useState<any>(null);
  const [filter, setFilter] = useState<'all' | 'correct' | 'incorrect' | 'unanswered'>('all');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/sebi/attempts/${attemptId}/result`, { cache: 'no-store' });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to load result');
        setData(json);
      } catch (e: any) {
        setError(e.message);
      } finally {
        setIsLoading(false);
      }
    })();
  }, [attemptId]);

  const toggleBm = async (questionId: string) => {
    const res = await fetch('/api/sebi/bookmarks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionId, action: 'toggle' }),
    });
    if (!res.ok || !data) return;
    const json = await res.json();
    setData({
      ...data,
      breakdown: data.breakdown.map((b: any) =>
        b.questionId === questionId ? { ...b, isBookmarked: json.bookmarked } : b
      ),
    });
  };

  if (isLoading) return <div className="container page-wrapper"><div className="skeleton" style={{ height: '180px' }} /></div>;
  if (error || !data) return <div className="container page-wrapper" style={{ textAlign: 'center' }}><p style={{ color: 'var(--color-incorrect)' }}>⚠️ {error}</p><Link href="/sebi/quiz?paper=SEBI_P2_P2" className="btn btn-primary">← Back</Link></div>;

  const { attempt, breakdown } = data;
  const qualified = attempt.score >= 40;
  const filtered = breakdown.filter((b: any) => {
    if (filter === 'correct') return b.isAttempted && b.isCorrect;
    if (filter === 'incorrect') return b.isAttempted && !b.isCorrect;
    if (filter === 'unanswered') return !b.isAttempted;
    return true;
  });

  return (
    <div className="container page-wrapper wrap">
      <div className="glass-card hero">
        <div className={`ring ${qualified ? 'pass' : 'fail'}`}>
          <strong>{attempt.score}</strong>
          <span>/ 100 marks</span>
          <em>{qualified ? 'QUALIFIED ≥40%' : 'BELOW 40%'}</em>
        </div>
        <div className="hmeta">
          <div className="pills">
            <span className="p-pur">SEBI Grade A – IT • Phase II Paper 2 (MCQ)</span>
            <span className="p-warn">Neg Penalty: −{attempt.negativeMarks}</span>
          </div>
          <h1>{attempt.quizTitle}</h1>
          <div className="mstats">
            <div className="ms ok"><strong>{attempt.correctCount}</strong><span>Correct (+1)</span></div>
            <div className="ms bad"><strong>{attempt.incorrectCount}</strong><span>Wrong (−0.25)</span></div>
            <div className="ms"><strong>{attempt.unansweredCount}</strong><span>Skipped</span></div>
            <div className="ms info"><strong>{attempt.percentage}%</strong><span>Score %</span></div>
          </div>
          <div className="hacts">
            <Link href="/sebi/quiz?paper=SEBI_P2_P2" className="btn btn-primary">← Phase II Arena</Link>
            <Link href="/sebi/practice?paper=SEBI_P2_P2" className="btn btn-secondary">Open Practice Hub</Link>
          </div>
        </div>
      </div>

      <section className="glass-card subj-box">
        <h2>Subject-Wise Performance (DS 40% / ALGO 30% / OOP 20% / STR 10%)</h2>
        <div className="subj-grid">
          {attempt.subjectBreakdown.map((s: any) => (
            <div key={s.subjectCode} className="sr">
              <div className="sr-top">
                <strong>{s.subjectName}</strong>
                <span>{s.correct}/{s.total} ({s.accuracy}%)</span>
              </div>
              <div className="bar"><div className="fill" style={{ width: `${s.accuracy}%` }} /></div>
            </div>
          ))}
        </div>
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
          const cls = !item.isAttempted ? 'sk' : item.isCorrect ? 'ok' : 'bad';
          return (
            <div key={item.questionId} className="card">
              <button type="button" className="csum" onClick={() => setExpanded((p) => ({ ...p, [item.questionId]: !isOpen }))}>
                <span className={`cb ${cls}`}>{!item.isAttempted ? '—' : item.isCorrect ? '✓' : '✕'}</span>
                <strong>Q{item.questionNumber}</strong>
                <span className="cs">{item.subjectCode}</span>
                <span className="cp">{formatPlainPreviewText(item.text)}</span>
                <span className="cm">You: {item.selectedAnswer || '—'} | Ans: {item.correctAnswer} ({item.marksAwarded > 0 ? `+${item.marksAwarded}` : item.marksAwarded})</span>
              </button>
              {isOpen && (
                <div className="cdet">
                  <div className="cd-top">
                    <span>{item.subjectName} • {item.topic} • {item.difficulty.toUpperCase()}</span>
                    <button type="button" className="bm" onClick={() => toggleBm(item.questionId)}>
                      {item.isBookmarked ? '★ Bookmarked' : '☆ Bookmark'}
                    </button>
                  </div>
                  <div className="cstem"><SebiStemRenderer text={item.text} /></div>
                  <div className="copts">
                    {item.options.map((opt: string, idx: number) => {
                      const letter = String.fromCharCode(65 + idx);
                      const body = opt.replace(/^[(\s]*[A-Ea-e][).:\s]+\s*/, '').trim();
                      const right = letter === item.correctAnswer;
                      const wrong = item.isAttempted && letter === item.selectedAnswer && !item.isCorrect;
                      return (
                        <div key={letter} className={`copt ${right ? 'r' : ''} ${wrong ? 'w' : ''}`}>
                          <strong>{letter}.</strong>
                          <span><SebiInlineText text={body || opt} /></span>
                          {right && <em>✓ Correct</em>}
                          {wrong && <em>Your Pick</em>}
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
        .wrap { max-width: 980px; margin: 0 auto; display: flex; flex-direction: column; gap: 1.2rem; }
        .hero { padding: 1.6rem; display: flex; align-items: center; gap: 1.6rem; flex-wrap: wrap; }
        .hero:hover, .subj-box:hover { transform: none; }
        .ring { width: 140px; height: 140px; border-radius: 50%; border: 6px solid #8b5cf6; display: flex; flex-direction: column; align-items: center; justify-content: center; flex-shrink: 0; }
        .ring.fail { border-color: #ef4444; }
        .ring strong { font-size: 2.2rem; line-height: 1; }
        .ring span { font-size: 0.8rem; color: var(--text-muted); }
        .ring em { font-style: normal; font-size: 0.62rem; font-weight: 800; color: #c4b5fd; margin-top: 0.25rem; }
        .ring.fail em { color: #f87171; }
        .hmeta { flex: 1; min-width: 240px; }
        .pills { display: flex; gap: 0.45rem; flex-wrap: wrap; margin-bottom: 0.45rem; }
        .p-pur { font-size: 0.7rem; font-weight: 800; padding: 0.16rem 0.55rem; border-radius: 999px; background: rgba(139, 92, 246, 0.18); color: #c4b5fd; }
        .p-warn { font-size: 0.7rem; font-weight: 800; padding: 0.16rem 0.55rem; border-radius: 999px; background: rgba(245, 158, 11, 0.16); color: #fbbf24; }
        .hmeta h1 { font-size: 1.3rem; font-weight: 800; margin-bottom: 0.75rem; }
        .mstats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.5rem; margin-bottom: 0.9rem; }
        .ms { background: var(--bg-glass); border: 1px solid var(--border-subtle); border-radius: 6px; padding: 0.5rem 0.35rem; text-align: center; }
        .ms strong { display: block; font-size: 1.18rem; } .ms span { font-size: 0.65rem; color: var(--text-muted); }
        .ms.ok strong { color: #4ade80; } .ms.bad strong { color: #f87171; } .ms.info strong { color: #c4b5fd; }
        .hacts { display: flex; gap: 0.6rem; flex-wrap: wrap; }

        .subj-box { padding: 1.35rem; }
        .subj-box h2 { font-size: 1.05rem; font-weight: 800; margin-bottom: 0.9rem; }
        .subj-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.75rem; }
        .sr { padding: 0.75rem 0.9rem; background: var(--bg-glass); border: 1px solid var(--border-subtle); border-radius: 8px; }
        .sr-top { display: flex; justify-content: space-between; gap: 0.5rem; font-size: 0.84rem; margin-bottom: 0.45rem; }
        .bar { height: 7px; border-radius: 999px; background: var(--bg-glass-strong); overflow: hidden; }
        .fill { height: 100%; background: linear-gradient(90deg, #8b5cf6, #3b82f6); }

        .filters { display: flex; gap: 0.45rem; flex-wrap: wrap; }
        .fb { padding: 0.42rem 0.85rem; border-radius: 999px; border: 1px solid var(--border-medium); background: var(--bg-card); color: var(--text-secondary); font-size: 0.8rem; font-weight: 700; cursor: pointer; }
        .fb.on { background: #8b5cf6; border-color: #8b5cf6; color: #fff; }

        .list { display: flex; flex-direction: column; gap: 0.55rem; }
        .card { background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: 8px; overflow: hidden; }
        .csum { width: 100%; display: flex; align-items: center; gap: 0.6rem; padding: 0.8rem 0.95rem; background: none; border: none; color: inherit; cursor: pointer; text-align: left; font-family: inherit; }
        .cb { width: 22px; height: 22px; border-radius: 5px; display: inline-flex; align-items: center; justify-content: center; font-size: 0.75rem; font-weight: 800; flex-shrink: 0; }
        .cb.ok { background: rgba(34, 197, 94, 0.2); color: #4ade80; } .cb.bad { background: rgba(239, 68, 68, 0.2); color: #f87171; } .cb.sk { background: var(--bg-glass-strong); color: var(--text-muted); }
        .cs { font-size: 0.68rem; font-weight: 800; color: #c4b5fd; background: rgba(139, 92, 246, 0.16); padding: 0.12rem 0.42rem; border-radius: 4px; flex-shrink: 0; }
        .cp { flex: 1; font-size: 0.84rem; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
        .cm { font-size: 0.74rem; color: var(--text-muted); white-space: nowrap; }
        .cdet { padding: 1rem; border-top: 1px solid var(--border-subtle); }
        .cd-top { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 0.65rem; font-size: 0.74rem; color: var(--text-muted); }
        .bm { padding: 0.25rem 0.6rem; border-radius: 5px; border: 1px solid var(--border-medium); background: var(--bg-glass); color: var(--text-primary); font-size: 0.75rem; font-weight: 700; cursor: pointer; }
        .cstem { font-size: 0.94rem; margin-bottom: 0.75rem; }
        .copts { display: flex; flex-direction: column; gap: 0.4rem; }
        .copt { display: flex; align-items: flex-start; gap: 0.55rem; padding: 0.55rem 0.75rem; border-radius: 6px; border: 1px solid var(--border-subtle); background: var(--bg-glass); font-size: 0.86rem; }
        .copt.r { border-color: #22c55e; background: rgba(34, 197, 94, 0.12); } .copt.w { border-color: #ef4444; background: rgba(239, 68, 68, 0.1); }
        .copt span { flex: 1; white-space: pre-wrap; word-break: break-word; }
        .copt em { font-style: normal; font-size: 0.7rem; font-weight: 800; color: #4ade80; flex-shrink: 0; }
        .copt.w em { color: #f87171; }

        @media (max-width: 700px) {
          .hero { flex-direction: column; text-align: center; padding: 1.2rem 1rem; gap: 1rem; }
          .hmeta { min-width: 0; width: 100%; }
          .mstats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .pills, .hacts { justify-content: center; } .hacts :global(.btn) { width: 100%; }
          .subj-grid { grid-template-columns: minmax(0, 1fr); }
          .csum { flex-wrap: wrap; } .cp { flex-basis: 100%; white-space: normal; }
          .cm { margin-left: auto; }
          .cstem, .copt span { overflow-wrap: anywhere; }
        }
      `}</style>
    </div>
  );
}
