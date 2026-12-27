'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { SEBI_P1_SUBJECTS, SEBI_P2_SUBJECTS, SebiPaperCode } from '@/lib/types';

export default function SebiCustomQuizBuilder({ paperCode }: { paperCode: SebiPaperCode }) {
  const router = useRouter();
  const subjects = paperCode === 'SEBI_P2_P2' ? SEBI_P2_SUBJECTS : SEBI_P1_SUBJECTS;

  const [subjectCode, setSubjectCode] = useState('ALL');
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState<'mixed' | 'easy' | 'medium' | 'hard' | 'advanced'>('mixed');
  const [adaptiveMode, setAdaptiveMode] = useState<'normal' | 'weak_areas' | 'reintroduce_wrong'>('normal');
  const [count, setCount] = useState(10);
  const [isUntimed, setIsUntimed] = useState(false);
  const [negRate, setNegRate] = useState(paperCode === 'SEBI_P2_P2' ? 0.25 : 0.5);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const handleLaunch = async () => {
    setBusy(true);
    setErr('');
    try {
      const res = await fetch('/api/sebi/custom-quiz/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paperCode,
          subjectCode,
          topic: topic.trim(),
          difficulty,
          adaptiveMode,
          count,
          isUntimed,
          negativeMarkRate: negRate,
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'Could not start custom quiz');
      router.push(j.redirectPath);
    } catch (e: any) {
      setErr(e.message || 'Launch failed');
      setBusy(false);
    }
  };

  return (
    <section className="glass-card cqb">
      <div className="cqb-head">
        <div>
          <span className="cqb-tag">CONFIGURABLE PRACTICE · {paperCode === 'SEBI_P2_P2' ? 'PHASE II BANK ONLY' : 'PHASE I BANK ONLY'}</span>
          <h3>Custom, Topic-Wise &amp; Adaptive Quiz Builder</h3>
          <p>
            Launches modelled practice MCQs strictly from the <strong>{paperCode === 'SEBI_P2_P2' ? 'Phase II IT' : 'Phase I IT'}</strong> bank (never mixes phases, never affects daily streak).
          </p>
        </div>
      </div>

      <div className="cqb-grid">
        <label>
          <span>Mode</span>
          <select value={adaptiveMode} onChange={(e) => setAdaptiveMode(e.target.value as any)}>
            <option value="normal">Standard / Topic Drill</option>
            <option value="weak_areas">Adaptive Weak-Area Focus</option>
            <option value="reintroduce_wrong">Revision Queue (Wrong Qs)</option>
          </select>
        </label>

        <label>
          <span>Subject</span>
          <select value={subjectCode} onChange={(e) => setSubjectCode(e.target.value)} disabled={adaptiveMode !== 'normal'}>
            <option value="ALL">All / Mixed Subjects</option>
            {subjects.map((s) => (
              <option key={s.code} value={s.code}>
                {s.code} — {s.shortName} ({s.weightPercent}%)
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Subtopic / Keyword (optional)</span>
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            disabled={adaptiveMode !== 'normal'}
            placeholder={paperCode === 'SEBI_P2_P2' ? 'e.g. Dynamic Programming, Heaps' : 'e.g. SQL Joins, CIDR, OWASP'}
          />
        </label>

        <label>
          <span>Difficulty</span>
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as any)}>
            <option value="mixed">Mixed (Balanced)</option>
            <option value="easy">Easy</option>
            <option value="medium">Moderate / Medium</option>
            <option value="hard">Difficult / Hard</option>
            <option value="advanced">Advanced (Code Traces &amp; Edge Cases)</option>
          </select>
        </label>

        <label>
          <span>Question Count</span>
          <select value={count} onChange={(e) => setCount(Number(e.target.value))}>
            <option value={5}>5 Questions</option>
            <option value={10}>10 Questions</option>
            <option value={15}>15 Questions</option>
            <option value={20}>20 Questions</option>
            <option value={30}>30 Questions</option>
          </select>
        </label>

        <label>
          <span>Timing</span>
          <select value={isUntimed ? 'untimed' : 'timed'} onChange={(e) => setIsUntimed(e.target.value === 'untimed')}>
            <option value="timed">Timed (Auto-Submit)</option>
            <option value="untimed">Untimed Practice</option>
          </select>
        </label>

        <label>
          <span>Negative Marking</span>
          <select value={String(negRate)} onChange={(e) => setNegRate(Number(e.target.value))}>
            <option value="0">None (0)</option>
            <option value="0.25">−0.25 (Phase II Official)</option>
            <option value="0.5">−0.50 (Phase I Official)</option>
          </select>
        </label>

        <div className="cqb-cta">
          <button type="button" onClick={handleLaunch} disabled={busy} className="btn-launch">
            {busy ? 'Preparing Quiz...' : 'Launch Custom Quiz →'}
          </button>
        </div>
      </div>

      {err && <p className="cqb-err">⚠️ {err}</p>}

      <style jsx>{`
        .cqb { max-width: 1000px; margin: 1.5rem auto 0; padding: 1.35rem 1.5rem; text-align: left; }
        .cqb-tag { display: inline-block; font-size: 0.68rem; font-weight: 800; letter-spacing: 0.08em; color: #818cf8; margin-bottom: 0.3rem; }
        .cqb-head h3 { margin: 0 0 0.25rem 0; font-size: 1.15rem; }
        .cqb-head p { margin: 0 0 1rem 0; font-size: 0.84rem; color: var(--text-secondary); }
        .cqb-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.75rem; align-items: end; }
        .cqb-grid label { display: flex; flex-direction: column; gap: 0.28rem; font-size: 0.75rem; color: var(--text-secondary); min-width: 0; }
        .cqb-grid select, .cqb-grid input { width: 100%; max-width: 100%; min-width: 0; padding: 0.58rem 0.65rem; border-radius: 8px; background: var(--bg-secondary); border: 1px solid var(--border-subtle); color: var(--text-primary); font-size: 0.83rem; }
        .cqb-grid select:disabled, .cqb-grid input:disabled { opacity: 0.5; }
        .cqb-cta { display: flex; min-width: 0; }
        .btn-launch { width: 100%; min-height: 44px; padding: 0.6rem 0.85rem; border-radius: 8px; border: none; background: linear-gradient(135deg, #6366f1, #4f46e5); color: #fff; font-weight: 700; font-size: 0.84rem; cursor: pointer; }
        .btn-launch:disabled { opacity: 0.55; cursor: not-allowed; }
        .cqb-err { margin: 0.75rem 0 0 0; color: var(--color-incorrect); font-size: 0.83rem; }
        @media (max-width: 820px) { .cqb-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
        @media (max-width: 520px) { .cqb-grid { grid-template-columns: minmax(0, 1fr); } .cqb { padding: 1rem; } }
      `}</style>
    </section>
  );
}
