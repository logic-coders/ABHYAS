'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { SebiItStudyTopic } from '@/lib/types/sebi';

interface Props {
  moduleKey: 'p1' | 'p2';
  paperCode: 'SEBI_P1_P2' | 'SEBI_P2_P2';
  badge: string;
  heading: string;
  subtitle: string;
  officialNote: string;
  topics: SebiItStudyTopic[];
}

export default function SebiItStudyHub({
  moduleKey,
  paperCode,
  badge,
  heading,
  subtitle,
  officialNote,
  topics,
}: Props) {
  const router = useRouter();
  const [completed, setCompleted] = useState<string[]>([]);
  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [selectedSlug, setSelectedSlug] = useState(topics[0]?.slug || '');
  const [mcqChoice, setMcqChoice] = useState<string>('');
  const [mcqChecked, setMcqChecked] = useState(false);
  const [busyToggle, setBusyToggle] = useState(false);
  const [busyQuiz, setBusyQuiz] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/sebi/learn/progress', { cache: 'no-store' });
        if (res.ok) {
          const j = await res.json();
          setCompleted(moduleKey === 'p1' ? j.p1CompletedTopics || [] : j.p2CompletedTopics || []);
        }
      } catch {
        // non-fatal
      }
    })();
  }, [moduleKey]);

  const subjects = useMemo(() => {
    const seen = new Map<string, string>();
    for (const t of topics) seen.set(t.subjectCode, t.subjectName);
    return Array.from(seen.entries());
  }, [topics]);

  const filteredTopics = useMemo(
    () => (subjectFilter === 'ALL' ? topics : topics.filter((t) => t.subjectCode === subjectFilter)),
    [topics, subjectFilter]
  );

  const activeTopic = useMemo(() => {
    return filteredTopics.find((t) => t.slug === selectedSlug) || filteredTopics[0] || topics[0];
  }, [filteredTopics, selectedSlug, topics]);

  useEffect(() => {
    if (activeTopic && activeTopic.slug !== selectedSlug) {
      setSelectedSlug(activeTopic.slug);
    }
    setMcqChoice('');
    setMcqChecked(false);
  }, [subjectFilter, activeTopic, selectedSlug]);

  const isDone = activeTopic ? completed.includes(activeTopic.slug) : false;
  const doneCount = topics.filter((t) => completed.includes(t.slug)).length;

  const toggleComplete = async () => {
    if (!activeTopic || busyToggle) return;
    setBusyToggle(true);
    try {
      const res = await fetch('/api/sebi/learn/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ module: moduleKey, slug: activeTopic.slug, completed: !isDone }),
      });
      if (res.ok) {
        const j = await res.json();
        setCompleted(moduleKey === 'p1' ? j.p1CompletedTopics || [] : j.p2CompletedTopics || []);
      }
    } finally {
      setBusyToggle(false);
    }
  };

  const launchTopicQuiz = async () => {
    if (!activeTopic || busyQuiz) return;
    setBusyQuiz(true);
    setErr('');
    try {
      const res = await fetch('/api/sebi/custom-quiz/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paperCode,
          subjectCode: activeTopic.subjectCode,
          topic: activeTopic.topic,
          difficulty: moduleKey === 'p2' ? 'hard' : 'mixed',
          count: 10,
          isUntimed: false,
          adaptiveMode: 'normal',
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'Could not launch topic quiz');
      router.push(j.redirectPath);
    } catch (e: any) {
      setErr(e.message || 'Quiz launch failed');
      setBusyQuiz(false);
    }
  };

  if (!activeTopic) return null;

  return (
    <div className="container page-wrapper learn-wrap">
      <div className="lh-top">
        <div>
          <span className="lh-badge">{badge}</span>
          <h1>{heading}</h1>
          <p className="lh-sub">{subtitle}</p>
        </div>
        <div className="lh-prog">
          <div className="lh-prog-row">
            <span>Module Completion</span>
            <strong>{doneCount}/{topics.length}</strong>
          </div>
          <div className="lh-bar">
            <div style={{ width: `${Math.round((doneCount / Math.max(1, topics.length)) * 100)}%` }} />
          </div>
          <Link href="/sebi/dashboard" className="lh-back">← Unified SEBI Dashboard</Link>
        </div>
      </div>

      <div className="lh-note glass-card">
        <strong>📜 Official Syllabus Reference:</strong> {officialNote}
      </div>

      {/* Dropdown Navigation (clean & mobile-first) */}
      <div className="lh-controls glass-card">
        <label>
          <span>Subject</span>
          <select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
            <option value="ALL">All Subjects ({topics.length} Topics)</option>
            {subjects.map(([code, name]) => (
              <option key={code} value={code}>
                {code} — {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Topic Guide</span>
          <select value={activeTopic.slug} onChange={(e) => { setSelectedSlug(e.target.value); setMcqChoice(''); setMcqChecked(false); }}>
            {filteredTopics.map((t) => (
              <option key={t.slug} value={t.slug}>
                {completed.includes(t.slug) ? '✅ ' : '○ '}{t.subjectCode}: {t.topic}
              </option>
            ))}
          </select>
        </label>
        <div className="lh-actions">
          <button type="button" onClick={toggleComplete} disabled={busyToggle} className={`btn-mark ${isDone ? 'done' : ''}`}>
            {isDone ? '✅ Completed' : 'Mark Completed'}
          </button>
          <button type="button" onClick={launchTopicQuiz} disabled={busyQuiz} className="btn-quiz">
            {busyQuiz ? 'Starting...' : 'Quiz This Topic →'}
          </button>
        </div>
      </div>

      {err && <p className="lh-err">⚠️ {err}</p>}

      <article className="glass-card lh-article">
        <div className="art-head">
          <div>
            <div className="tags">
              <span className="pill-subj">{activeTopic.subjectCode} · {activeTopic.subjectName}</span>
              <span className={`pill-off ${activeTopic.isOfficialSyllabus ? 'yes' : 'supp'}`}>
                {activeTopic.isOfficialSyllabus ? 'Official Syllabus' : 'Supplementary'}
              </span>
            </div>
            <h2>{activeTopic.topic}</h2>
            <p className="subtopics">
              <strong>Subtopics:</strong> {activeTopic.subtopics.join(' • ')}
            </p>
          </div>
        </div>

        <section className="sec">
          <h3>1. Foundation &amp; Core Definition</h3>
          <p>{activeTopic.definitionAndOverview}</p>
        </section>

        <section className="sec">
          <h3>2. Detailed Conceptual Explanation</h3>
          <ul>
            {activeTopic.detailedExplanation.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </section>

        <section className="sec">
          <h3>3. Internal Working &amp; Implementation Details</h3>
          <ul>
            {activeTopic.internalWorking.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </section>

        {activeTopic.diagram && (
          <section className="sec">
            <h3>4. Architecture / Execution Diagram</h3>
            <pre className="code-box diag">{activeTopic.diagram}</pre>
          </section>
        )}

        <section className="sec">
          <h3>Syntax &amp; Practical Patterns</h3>
          <ul className="mono-list">
            {activeTopic.syntaxOrExamples.map((ex, i) => (
              <li key={i}><code>{ex}</code></li>
            ))}
          </ul>
        </section>

        {activeTopic.codeExample && (
          <section className="sec">
            <h3>Code Trace: {activeTopic.codeExample.title} ({activeTopic.codeExample.lang})</h3>
            <pre className="code-box">{activeTopic.codeExample.code}</pre>
            <div className="out-box">
              <strong>Expected Output:</strong> <code>{activeTopic.codeExample.output}</code>
            </div>
          </section>
        )}

        {activeTopic.complexityTable && activeTopic.complexityTable.length > 0 && (
          <section className="sec">
            <h3>Time &amp; Space Complexity Analysis</h3>
            <div className="tbl-wrap">
              <table>
                <thead>
                  <tr><th>Operation / Variant</th><th>Time Complexity</th><th>Space Complexity</th></tr>
                </thead>
                <tbody>
                  {activeTopic.complexityTable.map((row, i) => (
                    <tr key={i}>
                      <td>{row.operation}</td>
                      <td><code>{row.time}</code></td>
                      <td><code>{row.space}</code></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTopic.keyDistinctions.length > 0 && (
          <section className="sec">
            <h3>Key Technical Distinctions</h3>
            <div className="tbl-wrap">
              <table>
                <thead>
                  <tr><th>Concept A</th><th>Concept B</th><th>Critical Difference</th></tr>
                </thead>
                <tbody>
                  {activeTopic.keyDistinctions.map((d, i) => (
                    <tr key={i}>
                      <td><strong>{d.termA}</strong></td>
                      <td><strong>{d.termB}</strong></td>
                      <td>{d.difference}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section className="sec dry-box">
          <h3>Worked Example / Dry Run: {activeTopic.numericalOrDryRun.title}</h3>
          <p className="dry-prob">{activeTopic.numericalOrDryRun.problem}</p>
          <ol>
            {activeTopic.numericalOrDryRun.steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
          <p className="dry-ans">✅ Result: {activeTopic.numericalOrDryRun.answer}</p>
        </section>

        {activeTopic.shortcuts && activeTopic.shortcuts.length > 0 && (
          <section className="sec">
            <h3>⚡ Exam-Oriented Shortcuts</h3>
            <ul>
              {activeTopic.shortcuts.map((s, i) => <li key={i}>{s}</li>)}
            </ul>
          </section>
        )}

        <section className="sec trap-box">
          <h3>⚠️ Common Mistakes, Edge Cases &amp; Exam Traps</h3>
          <ul>
            {activeTopic.commonTraps.map((t, i) => <li key={i}>{t}</li>)}
          </ul>
        </section>

        <section className="sec mcq-box">
          <h3>Quick Concept Check (Modelled Practice MCQ)</h3>
          <p className="mcq-q">{activeTopic.miniMcq.question}</p>
          <div className="mcq-opts">
            {activeTopic.miniMcq.options.map((opt) => {
              const letter = opt.trim().slice(0, 1).toUpperCase();
              const isPicked = mcqChoice === letter;
              const isCorrect = mcqChecked && letter === activeTopic.miniMcq.correct.toUpperCase();
              const isWrong = mcqChecked && isPicked && letter !== activeTopic.miniMcq.correct.toUpperCase();
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => { if (!mcqChecked) setMcqChoice(letter); }}
                  className={`mcq-opt ${isPicked ? 'picked' : ''} ${isCorrect ? 'cor' : ''} ${isWrong ? 'wrg' : ''}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          <div className="mcq-foot">
            <button type="button" disabled={!mcqChoice || mcqChecked} onClick={() => setMcqChecked(true)} className="btn-quiz">
              Check Answer
            </button>
            {mcqChecked && (
              <div className="mcq-exp">
                <strong>
                  {mcqChoice === activeTopic.miniMcq.correct.toUpperCase() ? '✅ Correct!' : `❌ Answer: ${activeTopic.miniMcq.correct}`}
                </strong>
                <p>{activeTopic.miniMcq.explanation}</p>
              </div>
            )}
          </div>
        </section>
      </article>

      <style jsx>{`
        .learn-wrap { max-width: 1080px; }
        .lh-top { display: flex; justify-content: space-between; align-items: flex-end; gap: 1rem; flex-wrap: wrap; margin-bottom: 1rem; }
        .lh-badge { display: inline-block; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.06em; padding: 0.25rem 0.65rem; border-radius: 999px; background: rgba(99,102,241,0.16); color: #818cf8; margin-bottom: 0.45rem; }
        h1 { font-size: 1.7rem; margin: 0 0 0.3rem 0; }
        .lh-sub { color: var(--text-secondary); margin: 0; font-size: 0.92rem; max-width: 680px; }
        .lh-prog { min-width: 0; width: 230px; max-width: 100%; }
        .lh-prog-row { display: flex; justify-content: space-between; font-size: 0.82rem; margin-bottom: 0.3rem; }
        .lh-bar { height: 8px; border-radius: 99px; background: var(--bg-secondary); overflow: hidden; margin-bottom: 0.4rem; }
        .lh-bar > div { height: 100%; background: linear-gradient(90deg, #6366f1, #10b981); transition: width 0.3s; }
        .lh-back { font-size: 0.8rem; color: var(--accent-primary); text-decoration: none; }
        .lh-note { padding: 0.85rem 1rem; font-size: 0.84rem; color: var(--text-secondary); margin-bottom: 1rem; border-left: 3px solid #6366f1; }
        .lh-controls { padding: 1rem; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr) auto; gap: 0.85rem; align-items: end; margin-bottom: 1rem; }
        .lh-controls label { display: flex; flex-direction: column; gap: 0.3rem; font-size: 0.78rem; color: var(--text-secondary); min-width: 0; }
        .lh-controls select { width: 100%; max-width: 100%; min-width: 0; padding: 0.6rem 0.7rem; border-radius: 8px; background: var(--bg-secondary); border: 1px solid var(--border-subtle); color: var(--text-primary); font-size: 0.88rem; }
        .lh-actions { display: flex; gap: 0.5rem; flex-wrap: wrap; min-width: 0; }
        .btn-mark { padding: 0.6rem 0.9rem; min-height: 42px; border-radius: 8px; border: 1px solid var(--border-subtle); background: var(--bg-secondary); color: var(--text-primary); font-weight: 600; cursor: pointer; font-size: 0.84rem; }
        .btn-mark.done { border-color: rgba(16,185,129,0.5); background: rgba(16,185,129,0.14); color: #10b981; }
        .btn-quiz { padding: 0.6rem 1rem; min-height: 42px; border-radius: 8px; border: none; background: linear-gradient(135deg, #6366f1, #4f46e5); color: #fff; font-weight: 600; cursor: pointer; font-size: 0.84rem; }
        .btn-quiz:disabled { opacity: 0.55; cursor: not-allowed; }
        .lh-err { color: var(--color-incorrect); font-size: 0.85rem; margin: 0.5rem 0; }
        .lh-article { padding: 1.5rem; display: flex; flex-direction: column; gap: 1.35rem; min-width: 0; overflow-x: clip; }
        .tags { display: flex; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 0.45rem; }
        .pill-subj { font-size: 0.75rem; font-weight: 700; padding: 0.2rem 0.6rem; border-radius: 6px; background: rgba(99,102,241,0.14); color: #818cf8; }
        .pill-off.yes { font-size: 0.72rem; font-weight: 700; padding: 0.2rem 0.6rem; border-radius: 6px; background: rgba(16,185,129,0.14); color: #10b981; }
        .pill-off.supp { font-size: 0.72rem; font-weight: 700; padding: 0.2rem 0.6rem; border-radius: 6px; background: rgba(245,158,11,0.14); color: #f59e0b; }
        .art-head h2 { margin: 0 0 0.35rem 0; font-size: 1.4rem; }
        .subtopics { margin: 0; font-size: 0.86rem; color: var(--text-secondary); }
        .sec { min-width: 0; }
        .sec h3 { margin: 0 0 0.5rem 0; font-size: 1.02rem; color: var(--text-primary); }
        .sec p, .sec li { font-size: 0.9rem; line-height: 1.6; color: var(--text-secondary); }
        .sec ul, .sec ol { margin: 0; padding-left: 1.25rem; display: flex; flex-direction: column; gap: 0.35rem; }
        .mono-list code { font-family: ui-monospace, SFMono-Regular, monospace; font-size: 0.82rem; background: var(--bg-secondary); padding: 0.12rem 0.35rem; border-radius: 4px; color: var(--text-primary); overflow-wrap: anywhere; }
        .code-box { margin: 0; padding: 0.95rem 1rem; border-radius: 10px; background: #0f172a; color: #e2e8f0; border: 1px solid rgba(148,163,184,0.2); overflow-x: auto; -webkit-overflow-scrolling: touch; max-width: 100%; font-size: 0.82rem; line-height: 1.5; font-family: ui-monospace, SFMono-Regular, monospace; }
        .code-box.diag { color: #a5f3fc; }
        .out-box { margin-top: 0.5rem; padding: 0.55rem 0.8rem; border-radius: 8px; background: rgba(16,185,129,0.1); border: 1px solid rgba(16,185,129,0.3); font-size: 0.85rem; overflow-wrap: anywhere; }
        .tbl-wrap { overflow-x: auto; -webkit-overflow-scrolling: touch; max-width: 100%; }
        table { width: 100%; border-collapse: collapse; font-size: 0.85rem; min-width: 360px; }
        th, td { text-align: left; padding: 0.6rem 0.7rem; border-bottom: 1px solid var(--border-subtle); vertical-align: top; }
        th { background: var(--bg-secondary); font-weight: 700; color: var(--text-primary); }
        td code { font-family: ui-monospace, SFMono-Regular, monospace; font-size: 0.8rem; color: #818cf8; }
        .dry-box { padding: 1rem; border-radius: 10px; background: rgba(99,102,241,0.07); border: 1px solid rgba(99,102,241,0.22); }
        .dry-prob { font-weight: 600; color: var(--text-primary) !important; margin: 0 0 0.5rem 0; }
        .dry-ans { margin: 0.65rem 0 0 0; font-weight: 700; color: #10b981 !important; }
        .trap-box { padding: 1rem; border-radius: 10px; background: rgba(245,158,11,0.07); border: 1px solid rgba(245,158,11,0.25); }
        .mcq-box { padding: 1rem; border-radius: 10px; background: var(--bg-secondary); border: 1px solid var(--border-subtle); }
        .mcq-q { font-weight: 600; color: var(--text-primary) !important; margin: 0 0 0.75rem 0; }
        .mcq-opts { display: flex; flex-direction: column; gap: 0.45rem; margin-bottom: 0.8rem; }
        .mcq-opt { text-align: left; padding: 0.7rem 0.85rem; min-height: 44px; border-radius: 8px; border: 1px solid var(--border-subtle); background: var(--bg-card); color: var(--text-primary); cursor: pointer; font-size: 0.88rem; overflow-wrap: anywhere; }
        .mcq-opt.picked { border-color: #6366f1; background: rgba(99,102,241,0.12); }
        .mcq-opt.cor { border-color: #10b981; background: rgba(16,185,129,0.16); color: #10b981; }
        .mcq-opt.wrg { border-color: #ef4444; background: rgba(239,68,68,0.14); color: #ef4444; }
        .mcq-foot { display: flex; flex-direction: column; gap: 0.65rem; align-items: flex-start; }
        .mcq-exp { width: 100%; padding: 0.75rem; border-radius: 8px; background: var(--bg-card); border-left: 3px solid #10b981; font-size: 0.86rem; }
        .mcq-exp p { margin: 0.3rem 0 0 0; }
        @media (max-width: 820px) {
          h1 { font-size: 1.4rem; }
          .lh-prog { width: 100%; }
          .lh-controls { grid-template-columns: minmax(0, 1fr); padding: 0.85rem; }
          .lh-actions { width: 100%; display: grid; grid-template-columns: 1fr 1fr; }
          .btn-mark, .btn-quiz { width: 100%; text-align: center; padding: 0.6rem 0.5rem; font-size: 0.8rem; }
          .lh-article { padding: 0.95rem; gap: 1.05rem; }
          .art-head h2 { font-size: 1.2rem; }
          .code-box { font-size: 0.75rem; padding: 0.75rem; }
        }
      `}</style>
    </div>
  );
}
