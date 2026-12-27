'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import MiniStreakCalendar from '@/components/streak/MiniStreakCalendar';
import SebiCustomQuizBuilder from '@/components/sebi/SebiCustomQuizBuilder';
import { isValidSebiPaperCode, SEBI_PAPER_META, SebiPaperCode } from '@/lib/types';

interface SebiDailyResponse {
  paperCode: SebiPaperCode;
  todayDate: string;
  selectedDate: string;
  isTodaySelected: boolean;
  isDateCompleted: boolean;
  availableDates: string[];
  streak: {
    currentStreak: number;
    longestStreak: number;
    completedDates: string[];
    totalCompletedDays: number;
    isTodayCompleted: boolean;
  };
  curriculum: {
    stage: number;
    stageName: string;
    weekNumber: number;
    dayNumber: number;
    focusSummary: string;
  };
  dailyQuiz: {
    id: string | null;
    quizDate: string;
    title: string;
    description: string;
    totalQuestions: number;
    maxMarks: number;
    durationMinutes: number;
    status: 'NOT_GENERATED' | 'GENERATING' | 'PUBLISHED' | 'FAILED' | 'FUTURE';
    failureReason: string | null;
    progressValidated: number;
    progressTarget: number;
  };
  activeAttempt: { id: string; mode: string } | null;
  latestCompletedAttempt: { id: string; score: number; maxScore: number; totalQuestions: number } | null;
}

function SebiQuizArenaContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlPaper = (searchParams.get('paper') || '').toUpperCase();
  const [paperCode, setPaperCode] = useState<SebiPaperCode>(
    isValidSebiPaperCode(urlPaper) ? urlPaper : 'SEBI_P1_P2'
  );
  const [selectedDate, setSelectedDate] = useState('');
  const [data, setData] = useState<SebiDailyResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isStarting, setIsStarting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const meta = SEBI_PAPER_META[paperCode];

  const fetchDaily = useCallback(async (paper: SebiPaperCode, dateOverride?: string, silent = false) => {
    try {
      if (!silent) setError(null);
      const qs = new URLSearchParams({ paper });
      if (dateOverride) qs.set('date', dateOverride);
      const res = await fetch(`/api/sebi/daily-quiz?${qs.toString()}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load SEBI IT daily quiz');
      setData(json);
      setSelectedDate(json.selectedDate);
    } catch (e: any) {
      setError(e.message || 'Could not load quiz');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    setIsLoading(true);
    fetchDaily(paperCode);
  }, [paperCode, fetchDaily]);

  useEffect(() => {
    if (data?.dailyQuiz.status !== 'GENERATING') return;
    const t = setInterval(() => fetchDaily(paperCode, selectedDate || undefined, true), 3500);
    return () => clearInterval(t);
  }, [data?.dailyQuiz.status, paperCode, selectedDate, fetchDaily]);

  const handleStart = async () => {
    if (isStarting || !data) return;
    setIsStarting(true);
    setError(null);
    try {
      const res = await fetch('/api/sebi/attempts/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paperCode, quizDate: data.selectedDate }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not start exam');
      const target = paperCode === 'SEBI_P2_P2' ? `/sebi/phase2/${json.attemptId}` : `/sebi/phase1/${json.attemptId}`;
      router.push(target);
    } catch (e: any) {
      setError(e.message);
      setIsStarting(false);
    }
  };

  const handleGenerate = async () => {
    if (isGenerating || !data?.isTodaySelected) return;
    setIsGenerating(true);
    setError(null);
    try {
      const res = await fetch('/api/sebi/daily-quiz/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paperCode }),
      });
      const json = await res.json();
      if (!res.ok && res.status !== 202) throw new Error(json.failureReason || json.error || 'Generation failed');
      await fetchDaily(paperCode, data.selectedDate);
    } catch (e: any) {
      setError(e.message);
      await fetchDaily(paperCode, data.selectedDate);
    } finally {
      setIsGenerating(false);
    }
  };

  const status = data?.dailyQuiz.status;
  const attemptBase = paperCode === 'SEBI_P2_P2' ? '/sebi/phase2' : '/sebi/phase1';

  return (
    <div className="container sebi-arena">
      <section className="arena-header">
        <div className="arena-pill-tag">🔥 SEBI GRADE A – IT • PAPER 2 ONLY</div>
        <h1 className="arena-title">Daily Streak Quiz</h1>
        <p className="arena-desc">
          Exclusive Information Technology objective papers (auto-generated daily at <strong>5:00 AM IST</strong>). Select <strong>Phase I</strong> (50 MCQs, A–E, 40m, +2/−0.5) or <strong>Phase II</strong> (100 MCQs, A–E, 180m, +1/−0.25).
        </p>

        {/* Strict Phase Switcher — separate banks, streaks & calendars */}
        <div className="phase-tabs" role="tablist">
          <button
            type="button"
            className={`phase-btn ${paperCode === 'SEBI_P1_P2' ? 'active' : ''}`}
            onClick={() => { setPaperCode('SEBI_P1_P2'); setSelectedDate(''); }}
          >
            <strong>Phase I</strong>
            <span>Paper 2 – IT MCQs (50 Qs • 40m)</span>
          </button>
          <button
            type="button"
            className={`phase-btn ${paperCode === 'SEBI_P2_P2' ? 'active' : ''}`}
            onClick={() => { setPaperCode('SEBI_P2_P2'); setSelectedDate(''); }}
          >
            <strong>Phase II</strong>
            <span>Paper 2 – IT MCQs (100 Qs • 180m)</span>
          </button>
        </div>

        {isLoading && (
          <div className="skeleton" style={{ height: '240px', maxWidth: '1000px', margin: '0 auto', borderRadius: 'var(--radius-xl)' }} />
        )}

        {error && !isLoading && <div className="arena-error">⚠️ {error}</div>}

        {!isLoading && data && (
          <div className="daily-streak-banner">
            <div className="streak-left">
              <div className="streak-tag-row">
                <span className="streak-pill">SEBI Grade A – IT</span>
                <span className="streak-subject-tag">{meta.phaseLabel}</span>
                <span className="streak-format-tag">{meta.paperLabel}</span>
                {!data.isTodaySelected && (
                  <button type="button" className="back-today-btn" onClick={() => fetchDaily(paperCode, data.todayDate)}>
                    ← Back to Today
                  </button>
                )}
              </div>

              <h2 className="streak-title">{data.dailyQuiz.title}</h2>
              <p className="curriculum-line">
                🎯 Week {data.curriculum.weekNumber} (Day {data.curriculum.dayNumber}) • Stage {data.curriculum.stage}: {data.curriculum.stageName}
              </p>
              <p className="streak-desc">
                {status === 'FUTURE'
                  ? 'Scheduled for 5:00 AM IST on its date.'
                  : status === 'GENERATING'
                  ? `Generating & 2-pass verifying ${data.dailyQuiz.progressValidated}/${data.dailyQuiz.progressTarget} IT items...`
                  : status === 'FAILED'
                  ? 'Generation failed strict validation and was not partially published.'
                  : status === 'NOT_GENERATED'
                  ? data.isTodaySelected
                    ? `Today’s fresh ${meta.shortLabel} quiz has not been generated yet.`
                    : `No ${meta.shortLabel} quiz published for ${data.selectedDate}.`
                  : data.isDateCompleted
                  ? `🎉 Completed for ${data.selectedDate}! Retake anytime to strengthen speed & accuracy.`
                  : meta.description}
              </p>

              <div className="streak-stats-row">
                <div className="streak-stat">
                  <span className="stat-num">{data.streak.currentStreak}</span>
                  <span className="stat-label-small">{meta.phaseLabel} Streak</span>
                </div>
                <div className="streak-stat">
                  <span className="stat-num">{data.streak.longestStreak}</span>
                  <span className="stat-label-small">Longest Streak</span>
                </div>
                <div className="streak-stat">
                  <span className="stat-num">{data.streak.totalCompletedDays}</span>
                  <span className="stat-label-small">Completed Days</span>
                </div>
              </div>

              <div className="cta-wrapper">
                {status === 'PUBLISHED' && (
                  <div className="cta-row">
                    {data.activeAttempt ? (
                      <Link href={`${attemptBase}/${data.activeAttempt.id}`} className="btn btn-streak-cta">
                        ▶ Resume Active {meta.phaseLabel} Exam →
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className={`btn ${data.isDateCompleted ? 'btn-secondary' : 'btn-streak-cta'}`}
                        onClick={handleStart}
                        disabled={isStarting}
                      >
                        {isStarting
                          ? 'Preparing Paper...'
                          : data.isDateCompleted
                          ? `🔁 Retake ${meta.phaseLabel} Quiz`
                          : `⚡ Start ${meta.phaseLabel} Quiz →`}
                      </button>
                    )}
                    {data.latestCompletedAttempt && (
                      <Link href={`${attemptBase}/${data.latestCompletedAttempt.id}/result`} className="btn btn-ghost">
                        View Score ({data.latestCompletedAttempt.score}/{data.latestCompletedAttempt.maxScore})
                      </Link>
                    )}
                  </div>
                )}

                {status === 'GENERATING' && (
                  <div className="gen-progress-box">
                    <div className="gen-progress-bar">
                      <div
                        className="gen-progress-fill"
                        style={{
                          width: `${Math.min(100, Math.round(((data.dailyQuiz.progressValidated || 0) / Math.max(1, data.dailyQuiz.progressTarget)) * 100))}%`,
                        }}
                      />
                    </div>
                    <span>⏳ Validating &amp; deduplicating: {data.dailyQuiz.progressValidated}/{data.dailyQuiz.progressTarget}</span>
                  </div>
                )}

                {data.isTodaySelected && (status === 'NOT_GENERATED' || status === 'FAILED') && (
                  <div className="notice-block">
                    {status === 'FAILED' && data.dailyQuiz.failureReason && (
                      <p className="failure-reason">Last error: {data.dailyQuiz.failureReason}</p>
                    )}
                    <button type="button" className="btn btn-streak-cta" onClick={handleGenerate} disabled={isGenerating}>
                      {isGenerating
                        ? 'Generating...'
                        : status === 'FAILED'
                        ? `🔄 Retry ${meta.phaseLabel} Generation`
                        : `⚡ Generate Today’s ${meta.phaseLabel} Paper`}
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="streak-right">
              <div className="mini-cal-container">
                <MiniStreakCalendar
                  completedDates={data.streak.completedDates || []}
                  availableDates={data.availableDates || []}
                  selectedDate={data.selectedDate}
                  onSelectDate={(d) => fetchDaily(paperCode, d)}
                  showMonthNav={true}
                />
              </div>
            </div>
          </div>
        )}

        <SebiCustomQuizBuilder paperCode={paperCode} />

        <p className="practice-pointer">
          Revise historical questions separately by phase in{' '}
          <Link href={`/sebi/practice?paper=${paperCode}`} className="practice-link">
            SEBI IT Practice Hub ({meta.phaseLabel}) →
          </Link>
        </p>
      </section>

      <style jsx>{`
        .sebi-arena { max-width: 1040px; margin: 0 auto; padding-bottom: 4rem; }
        .arena-header { margin-top: 2.5rem; text-align: center; }
        .arena-pill-tag {
          display: inline-block; font-size: 0.74rem; font-weight: 800; letter-spacing: 0.08em;
          color: #ef4444; background: rgba(239, 68, 68, 0.12); border: 1px solid rgba(239, 68, 68, 0.3);
          padding: 0.25rem 0.75rem; border-radius: var(--radius-full); margin-bottom: 0.65rem;
        }
        .arena-title { font-size: 2rem; font-weight: 800; margin-bottom: 0.45rem; }
        .arena-desc { font-size: 0.94rem; color: var(--text-muted); max-width: 680px; margin: 0 auto 1.35rem; line-height: 1.55; }

        .phase-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 0.65rem; max-width: 640px; margin: 0 auto 1.5rem; }
        .phase-btn {
          padding: 0.75rem 1rem; border-radius: var(--radius-md); background: var(--bg-card);
          border: 1.5px solid var(--border-subtle); color: var(--text-secondary);
          display: flex; flex-direction: column; align-items: center; gap: 0.18rem; cursor: pointer; font-family: inherit;
        }
        .phase-btn strong { font-size: 0.92rem; color: var(--text-primary); }
        .phase-btn span { font-size: 0.74rem; }
        .phase-btn.active { border-color: #ef4444; background: rgba(239, 68, 68, 0.1); }

        .arena-error {
          max-width: 1000px; margin: 0 auto 1.25rem; padding: 0.85rem 1.2rem; border-radius: var(--radius-md);
          background: var(--color-incorrect-bg); color: var(--color-incorrect); border: 1px solid rgba(239, 68, 68, 0.35); font-size: 0.9rem;
        }

        .daily-streak-banner {
          background: linear-gradient(135deg, rgba(239, 68, 68, 0.08), rgba(245, 158, 11, 0.08));
          border: 1px solid rgba(239, 68, 68, 0.25); border-radius: var(--radius-xl);
          padding: 2rem 2.25rem; margin: 0 auto 1.5rem; max-width: 1000px;
          display: flex; align-items: stretch; justify-content: space-between; flex-wrap: wrap; gap: 2rem; text-align: left;
        }
        .streak-left { flex: 1; min-width: 300px; display: flex; flex-direction: column; }
        .streak-tag-row { display: flex; align-items: center; flex-wrap: wrap; gap: 0.45rem; margin-bottom: 0.65rem; }
        .streak-pill { font-size: 0.7rem; font-weight: 800; color: #ef4444; background: rgba(239, 68, 68, 0.15); padding: 0.2rem 0.6rem; border-radius: 999px; }
        .streak-subject-tag { font-size: 0.7rem; font-weight: 800; color: #f59e0b; background: rgba(245, 158, 11, 0.15); padding: 0.2rem 0.6rem; border-radius: 999px; }
        .streak-format-tag { font-size: 0.7rem; font-weight: 800; color: #60a5fa; background: rgba(59, 130, 246, 0.15); padding: 0.2rem 0.6rem; border-radius: 999px; }
        .back-today-btn { background: none; border: 1px solid var(--border-medium); color: var(--text-primary); font-size: 0.7rem; font-weight: 700; padding: 0.18rem 0.55rem; border-radius: 999px; cursor: pointer; }
        .streak-title { font-size: 1.35rem; font-weight: 800; margin-bottom: 0.25rem; }
        .curriculum-line { font-size: 0.78rem; font-weight: 700; color: #10b981; margin-bottom: 0.45rem; }
        .streak-desc { font-size: 0.92rem; color: var(--text-secondary); margin: 0 0 1.2rem; line-height: 1.5; }
        .streak-stats-row { display: flex; gap: 0.9rem; flex-wrap: wrap; margin-bottom: 1.4rem; }
        .streak-stat { display: flex; flex-direction: column; align-items: center; background: rgba(255, 255, 255, 0.06); border: 1px solid var(--border-subtle); border-radius: var(--radius-md); padding: 0.6rem 1rem; min-width: 105px; }
        .stat-num { font-size: 1.45rem; font-weight: 800; line-height: 1; }
        .stat-label-small { font-size: 0.64rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; margin-top: 0.3rem; text-align: center; }
        .cta-wrapper { margin-top: auto; }
        .cta-row { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
        :global(.btn-streak-cta) {
          background: linear-gradient(135deg, #ef4444, #f59e0b); color: #fff !important; border: none;
          padding: 0.85rem 1.5rem; font-size: 0.96rem; font-weight: 800; border-radius: var(--radius-md);
          cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 0.5rem;
          box-shadow: 0 4px 15px rgba(239, 68, 68, 0.3);
        }
        .gen-progress-box { display: flex; flex-direction: column; gap: 0.4rem; font-size: 0.84rem; color: var(--text-secondary); }
        .gen-progress-bar { height: 8px; width: 100%; max-width: 340px; background: var(--bg-glass-strong); border-radius: 999px; overflow: hidden; }
        .gen-progress-fill { height: 100%; background: linear-gradient(90deg, #f59e0b, #ef4444); transition: width 0.3s ease; }
        .notice-block { display: flex; flex-direction: column; align-items: flex-start; gap: 0.6rem; }
        .failure-reason { font-size: 0.82rem; color: var(--color-incorrect); margin: 0; }
        .streak-right { flex: 0 0 356px; display: flex; align-items: center; justify-content: center; border-left: 1px solid var(--border-subtle); padding-left: 2rem; }
        .mini-cal-container { width: 100%; background: var(--bg-card); border: 1px solid var(--border-medium); border-radius: var(--radius-md); padding: 1.25rem; box-sizing: border-box; }
        .practice-pointer { margin-top: 1.2rem; font-size: 0.9rem; color: var(--text-secondary); }
        .practice-link { color: #60a5fa; font-weight: 700; text-decoration: none; }

        @media (max-width: 768px) {
          .arena-header { margin-top: 1.5rem; }
          .arena-title { font-size: 1.55rem; }
          .phase-tabs { gap: 0.45rem; }
          .phase-btn { padding: 0.6rem 0.5rem; }
          .phase-btn span { font-size: 0.68rem; }
          .daily-streak-banner { flex-direction: column; text-align: center; padding: 1.2rem 1rem; gap: 1.25rem; }
          .streak-left { min-width: 0; width: 100%; }
          .streak-tag-row, .cta-row { justify-content: center; width: 100%; }
          .streak-stats-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.45rem; width: 100%; }
          .streak-stat { min-width: 0; padding: 0.55rem 0.3rem; }
          .stat-num { font-size: 1.2rem; }
          .stat-label-small { font-size: 0.58rem; }
          :global(.btn-streak-cta), .cta-row :global(.btn) { width: 100%; justify-content: center; white-space: normal; }
          .notice-block { align-items: center; width: 100%; }
          .streak-right { flex: 1 1 auto; min-width: 0; width: 100%; border-left: none; border-top: 1px solid var(--border-subtle); padding-left: 0; padding-top: 1.2rem; }
          .mini-cal-container { max-width: 340px; padding: 0.95rem; }
        }
      `}</style>
    </div>
  );
}

export default function SebiQuizPage() {
  return (
    <Suspense fallback={<div className="container page-wrapper">Loading SEBI IT Arena...</div>}>
      <SebiQuizArenaContent />
    </Suspense>
  );
}
