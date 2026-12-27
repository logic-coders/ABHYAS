'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import MiniStreakCalendar from '@/components/streak/MiniStreakCalendar';
import { RBI_SUBJECTS, RbiSubjectCode } from '@/lib/types/rbi';

function RbiQuizArenaContent() {
  const router = useRouter();
  const sp = useSearchParams();
  const initSubj = (sp.get('subject') || 'ALL').toUpperCase();
  const initTopic = sp.get('topic') || 'ALL';

  const [data, setData] = useState<any>(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isStartingFull, setIsStartingFull] = useState(false);
  const [isStartingCustom, setIsStartingCustom] = useState(false);
  const [error, setError] = useState('');

  // Full mock user-configurable settings
  const [fullDuration, setFullDuration] = useState(135);
  const [fullNegRate, setFullNegRate] = useState(0.3333);
  const [fullUntimed, setFullUntimed] = useState(false);

  // Custom quiz builder
  const [cSubject, setCSubject] = useState<string>(['QA', 'ENG', 'REAS', 'GA'].includes(initSubj) ? initSubj : 'ALL');
  const [cTopic, setCTopic] = useState<string>(initTopic);
  const [cDiff, setCDiff] = useState<string>('');
  const [cCount, setCCount] = useState<number>(15);
  const [cUntimed, setCUntimed] = useState<boolean>(false);
  const [cNegRate, setCNegRate] = useState<number>(0.3333);

  const loadMocks = useCallback(async (dateOverride?: string, silent = false) => {
    try {
      if (!silent) setError('');
      const qs = dateOverride ? `?date=${dateOverride}` : '';
      const res = await fetch(`/api/rbi/mocks${qs}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load RBI mock arena');
      setData(json);
      setSelectedDate(json.selectedDate);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { loadMocks(); }, [loadMocks]);

  useEffect(() => {
    if (data?.fullMock?.status !== 'GENERATING') return;
    const t = setInterval(() => loadMocks(selectedDate || undefined, true), 4000);
    return () => clearInterval(t);
  }, [data?.fullMock?.status, selectedDate, loadMocks]);

  const triggerGenerateFull = async () => {
    setIsGenerating(true);
    setError('');
    try {
      const res = await fetch('/api/rbi/mocks/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok && res.status !== 202) throw new Error(json.failureReason || json.error || 'Generation failed');
      await loadMocks(selectedDate);
    } catch (e: any) {
      setError(e.message);
      await loadMocks(selectedDate);
    } finally {
      setIsGenerating(false);
    }
  };

  const startFullMock = async () => {
    setIsStartingFull(true);
    setError('');
    try {
      const res = await fetch('/api/rbi/attempts/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modeType: 'full_170',
          quizDate: data.selectedDate,
          durationMinutes: fullDuration,
          negativeMarkRate: fullNegRate,
          isUntimed: fullUntimed,
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'Could not start full mock');
      router.push(`/rbi/quiz/${j.attemptId}`);
    } catch (e: any) {
      setError(e.message);
      setIsStartingFull(false);
    }
  };

  const startCustomQuiz = async () => {
    setIsStartingCustom(true);
    setError('');
    try {
      const res = await fetch('/api/rbi/attempts/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          modeType: 'custom',
          subjectCode: cSubject,
          topic: cTopic,
          difficulty: cDiff,
          count: cCount,
          isUntimed: cUntimed,
          negativeMarkRate: cNegRate,
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'Could not start custom quiz');
      router.push(`/rbi/quiz/${j.attemptId}`);
    } catch (e: any) {
      setError(e.message);
      setIsStartingCustom(false);
    }
  };

  const activeSubjectMeta = RBI_SUBJECTS.find((s) => s.code === (cSubject as RbiSubjectCode));
  const status = data?.fullMock?.status;

  return (
    <div className="container page-wrapper arena">
      <div className="head">
        <span className="pill">🎯 PAPER I OBJECTIVE MOCK ENGINE</span>
        <h1>RBI Grade A – Full 170-Q Mock &amp; Custom Quizzes</h1>
        <p className="sub">Every full-length mock strictly preserves <strong>Quant 50 • English 20 • Reasoning 50 • GA 50 = 170 Questions</strong>. Timer &amp; negative marking are configurable for practice.</p>
      </div>

      {error && <div className="err">⚠️ {error}</div>}

      {isLoading ? (
        <div className="skeleton" style={{ height: '260px', borderRadius: '14px' }} />
      ) : data && (
        <>
          {/* Full-Length 170-Q Mock Banner */}
          <section className="mock-banner">
            <div className="mb-left">
              <div className="tags">
                <span className="t1">FULL-LENGTH MOCK</span>
                <span className="t2">QA:50 • ENG:20 • REAS:50 • GA:50</span>
                <span className="t3">{data.fullMock.quizDate}</span>
              </div>
              <h2>{data.fullMock.title}</h2>
              <p className="mb-desc">
                {status === 'PUBLISHED'
                  ? 'Verified 170-question mock ready! Answers remain hidden until final submission.'
                  : status === 'GENERATING'
                  ? `Generating & 2-pass verifying ${data.fullMock.progressValidated}/${data.fullMock.progressTarget} RBI questions...`
                  : status === 'FAILED'
                  ? `Last generation failed: ${data.fullMock.failureReason}`
                  : 'Generate today’s fresh 170-question mock (auto-scheduled daily at 5:00 AM IST in production).'}
              </p>

              <div className="cfg-row">
                <label>
                  Timer (min)
                  <input type="number" className="form-input" min={30} max={240} value={fullDuration} disabled={fullUntimed} onChange={(e) => setFullDuration(Number(e.target.value) || 135)} />
                </label>
                <label>
                  Negative Mark
                  <select className="form-select" value={String(fullNegRate)} onChange={(e) => setFullNegRate(Number(e.target.value))}>
                    <option value="0.3333">Official 1/3rd (−0.33)</option>
                    <option value="0.25">Standard 1/4th (−0.25)</option>
                    <option value="0">Practice (0 penalty)</option>
                  </select>
                </label>
                <label className="chk">
                  <input type="checkbox" checked={fullUntimed} onChange={(e) => setFullUntimed(e.target.checked)} />
                  Untimed mode
                </label>
              </div>

              <div className="stats-row">
                <div><strong>{data.streak.currentStreak}</strong><span>Streak</span></div>
                <div><strong>{data.streak.longestStreak}</strong><span>Longest</span></div>
                <div><strong>{data.streak.totalCompletedDays}</strong><span>Completed</span></div>
              </div>

              <div className="ctas">
                {status === 'PUBLISHED' && (
                  data.activeFullAttempt ? (
                    <Link href={`/rbi/quiz/${data.activeFullAttempt.id}`} className="btn cta-btn">▶ Resume 170-Q Mock →</Link>
                  ) : (
                    <button type="button" className="btn cta-btn" disabled={isStartingFull} onClick={startFullMock}>
                      {isStartingFull ? 'Launching 170-Q Paper...' : '⚡ Start 170-Q Full Mock →'}
                    </button>
                  )
                )}
                {status === 'GENERATING' && (
                  <div className="prog">
                    <div className="pbar"><div className="pfill" style={{ width: `${Math.min(100, Math.round((data.fullMock.progressValidated / 170) * 100))}%` }} /></div>
                    <span>{data.fullMock.progressValidated}/170 verified...</span>
                  </div>
                )}
                {data.isTodaySelected && (status === 'NOT_GENERATED' || status === 'FAILED') && (
                  <button type="button" className="btn cta-btn" disabled={isGenerating} onClick={triggerGenerateFull}>
                    {isGenerating ? 'Generating 170 Qs...' : status === 'FAILED' ? '🔄 Retry 170-Q Generation' : '⚡ Generate Today’s 170-Q Mock'}
                  </button>
                )}
              </div>
            </div>

            <div className="mb-right">
              <div className="cal-box">
                <MiniStreakCalendar
                  completedDates={data.streak.completedDates || []}
                  availableDates={data.availableDates || []}
                  selectedDate={data.selectedDate}
                  onSelectDate={(d) => loadMocks(d)}
                  showMonthNav={true}
                />
              </div>
            </div>
          </section>

          {/* Custom / Subject-Wise / Topic-Wise / Difficulty-Wise Quiz Builder */}
          <section className="glass-card builder">
            <div className="b-head">
              <h2>Custom Practice Quiz Builder</h2>
              <span className="bank-pill">Bank: QA {data.bankBySubject.QA} • ENG {data.bankBySubject.ENG} • REAS {data.bankBySubject.REAS} • GA {data.bankBySubject.GA}</span>
            </div>
            <div className="b-grid">
              <div className="ff">
                <label>Subject</label>
                <select className="form-select" value={cSubject} onChange={(e) => { setCSubject(e.target.value); setCTopic('ALL'); }}>
                  <option value="ALL">Mixed (All 4 Subjects)</option>
                  {RBI_SUBJECTS.map((s) => <option key={s.code} value={s.code}>{s.icon} {s.name}</option>)}
                </select>
              </div>
              <div className="ff">
                <label>Topic</label>
                <select className="form-select" value={cTopic} onChange={(e) => setCTopic(e.target.value)}>
                  <option value="ALL">All Topics</option>
                  {(activeSubjectMeta?.topics || []).map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="ff">
                <label>Difficulty</label>
                <select className="form-select" value={cDiff} onChange={(e) => setCDiff(e.target.value)}>
                  <option value="">Mixed (All Levels)</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Advanced / Hard</option>
                </select>
              </div>
              <div className="ff">
                <label>Questions</label>
                <select className="form-select" value={String(cCount)} onChange={(e) => setCCount(Number(e.target.value))}>
                  <option value="10">10 Questions</option>
                  <option value="15">15 Questions</option>
                  <option value="20">20 Questions</option>
                  <option value="25">25 Questions</option>
                  <option value="50">50 Questions (Section Mock)</option>
                </select>
              </div>
              <div className="ff">
                <label>Negative Mark</label>
                <select className="form-select" value={String(cNegRate)} onChange={(e) => setCNegRate(Number(e.target.value))}>
                  <option value="0">No Penalty (Practice)</option>
                  <option value="0.3333">1/3rd (−0.33)</option>
                  <option value="0.25">1/4th (−0.25)</option>
                </select>
              </div>
              <div className="ff chk-wrap">
                <label className="chk"><input type="checkbox" checked={cUntimed} onChange={(e) => setCUntimed(e.target.checked)} /> Untimed Practice</label>
                <button type="button" className="btn btn-primary" disabled={isStartingCustom} onClick={startCustomQuiz}>
                  {isStartingCustom ? 'Building Quiz...' : 'Start Custom Quiz →'}
                </button>
              </div>
            </div>
          </section>

          {data.recentAttempts.length > 0 && (
            <section className="glass-card hist">
              <h3>Recent Attempts</h3>
              <div className="hlist">
                {data.recentAttempts.map((a: any) => (
                  <Link key={a.id} href={`/rbi/quiz/${a.id}/result`} className="hitem">
                    <span>{a.quizTitle}</span>
                    <strong>{a.score}/{a.maxScore} ({a.percentage}%)</strong>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <style jsx>{`
        .arena { max-width: 1080px; margin: 0 auto; display: flex; flex-direction: column; gap: 1.25rem; }
        .head { text-align: center; }
        .pill { display: inline-block; font-size: 0.72rem; font-weight: 800; color: #f59e0b; background: rgba(245, 158, 11, 0.14); border: 1px solid rgba(245, 158, 11, 0.3); padding: 0.22rem 0.7rem; border-radius: 999px; margin-bottom: 0.5rem; }
        h1 { font-size: clamp(1.45rem, 4vw, 2rem); font-weight: 800; margin-bottom: 0.3rem; }
        .sub { font-size: 0.9rem; color: var(--text-secondary); max-width: 720px; margin: 0 auto; }
        .err { padding: 0.8rem 1rem; border-radius: 8px; background: var(--color-incorrect-bg); color: var(--color-incorrect); border: 1px solid rgba(239, 68, 68, 0.3); }

        .mock-banner { background: linear-gradient(135deg, rgba(245, 158, 11, 0.1), rgba(239, 68, 68, 0.08)); border: 1px solid rgba(245, 158, 11, 0.3); border-radius: 16px; padding: 1.75rem; display: flex; gap: 1.75rem; flex-wrap: wrap; align-items: stretch; }
        .mb-left { flex: 1; min-width: 280px; display: flex; flex-direction: column; gap: 0.85rem; }
        .tags { display: flex; gap: 0.4rem; flex-wrap: wrap; }
        .t1, .t2, .t3 { font-size: 0.68rem; font-weight: 800; padding: 0.18rem 0.55rem; border-radius: 999px; }
        .t1 { background: rgba(245, 158, 11, 0.2); color: #fbbf24; } .t2 { background: rgba(59, 130, 246, 0.18); color: #60a5fa; } .t3 { background: var(--bg-glass-strong); color: var(--text-secondary); }
        .mb-left h2 { font-size: 1.35rem; font-weight: 800; margin: 0; }
        .mb-desc { margin: 0; font-size: 0.88rem; color: var(--text-secondary); }
        .cfg-row { display: flex; gap: 0.75rem; flex-wrap: wrap; align-items: flex-end; }
        .cfg-row label { display: flex; flex-direction: column; gap: 0.2rem; font-size: 0.7rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; }
        .cfg-row input[type="number"] { width: 96px; padding: 0.42rem 0.55rem; }
        .chk { flex-direction: row !important; align-items: center; gap: 0.4rem !important; font-size: 0.82rem !important; text-transform: none !important; color: var(--text-primary) !important; cursor: pointer; }
        .stats-row { display: flex; gap: 0.65rem; flex-wrap: wrap; }
        .stats-row div { background: var(--bg-glass); border: 1px solid var(--border-subtle); border-radius: 8px; padding: 0.5rem 0.9rem; text-align: center; min-width: 90px; }
        .stats-row strong { display: block; font-size: 1.25rem; } .stats-row span { font-size: 0.62rem; color: var(--text-muted); text-transform: uppercase; font-weight: 700; }
        :global(.cta-btn) { background: linear-gradient(135deg, #f59e0b, #ef4444); color: #fff !important; border: none; padding: 0.8rem 1.4rem; border-radius: 10px; font-weight: 800; text-decoration: none; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; }
        .prog { display: flex; flex-direction: column; gap: 0.35rem; font-size: 0.82rem; }
        .pbar { height: 8px; width: 100%; max-width: 320px; border-radius: 999px; background: var(--bg-glass-strong); overflow: hidden; }
        .pfill { height: 100%; background: linear-gradient(90deg, #f59e0b, #ef4444); }
        .mb-right { flex: 0 0 356px; display: flex; align-items: center; justify-content: center; border-left: 1px solid var(--border-subtle); padding-left: 1.5rem; }
        .cal-box { width: 100%; background: var(--bg-card); border: 1px solid var(--border-medium); border-radius: 10px; padding: 1.15rem; box-sizing: border-box; }

        .builder, .hist { padding: 1.35rem; }
        .builder:hover, .hist:hover { transform: none; }
        .b-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.9rem; }
        .b-head h2 { font-size: 1.1rem; font-weight: 800; margin: 0; }
        .bank-pill { font-size: 0.72rem; font-weight: 700; color: #34d399; background: rgba(16, 185, 129, 0.14); padding: 0.22rem 0.6rem; border-radius: 999px; }
        .b-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.75rem; }
        .ff { display: flex; flex-direction: column; gap: 0.22rem; }
        .ff label { font-size: 0.68rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; }
        .chk-wrap { justify-content: flex-end; gap: 0.5rem; }
        .hlist { display: flex; flex-direction: column; gap: 0.45rem; margin-top: 0.6rem; }
        .hitem { display: flex; justify-content: space-between; gap: 0.5rem; padding: 0.6rem 0.8rem; border-radius: 7px; background: var(--bg-glass); border: 1px solid var(--border-subtle); text-decoration: none; color: inherit; font-size: 0.82rem; }

        @media (max-width: 860px) {
          .mb-left { min-width: 0; width: 100%; }
          .mb-right { flex: 1 1 auto; width: 100%; border-left: none; border-top: 1px solid var(--border-subtle); padding-left: 0; padding-top: 1.15rem; }
          .cal-box { max-width: 340px; padding: 0.9rem; }
          .b-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        @media (max-width: 580px) {
          .b-grid { grid-template-columns: minmax(0, 1fr); }
          .mb-left { min-width: 0; width: 100%; }
          .mock-banner { padding: 1.05rem; }
          .cfg-row input[type="number"] { width: 100%; max-width: 110px; }
          .stats-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
          .stats-row div { min-width: 0; padding: 0.45rem 0.25rem; }
          :global(.cta-btn) { width: 100%; min-height: 46px; }
          .builder, .hist { padding: 1rem; }
          .ff { min-width: 0; }
          .ff :global(.form-select) { width: 100%; min-width: 0; }
          .hitem { flex-direction: column; }
        }
      `}</style>
    </div>
  );
}

export default function RbiQuizPage() {
  return (
    <Suspense fallback={<div className="container page-wrapper">Loading RBI Mock Arena...</div>}>
      <RbiQuizArenaContent />
    </Suspense>
  );
}
