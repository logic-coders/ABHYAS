'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import MiniStreakCalendar from '@/components/streak/MiniStreakCalendar';

interface TreDailyQuizResponse {
  todayDate: string;
  selectedDate: string;
  isTodaySelected: boolean;
  isDateCompleted: boolean;
  availableDates: string[];
  dayType: 'MUSIC' | 'GENERAL' | 'FULL_MERIT';
  gsCurriculum?: {
    totalQuestions: number;
    analysisNote: string;
    unitQuotas: { code: string; shortName: string; count: number; historicalWeightRange: string }[];
  } | null;
  musicCurriculum?: {
    stage: number;
    stageName: string;
    weekNumber: number;
    dayNumber: number;
    focusSummary: string;
    targetExamDate: string | null;
    overallDifficultyCounts: { easy: number; medium: number; hard: number; advanced: number };
    unitQuotas: { code: string; shortName: string; count: number }[];
  } | null;
  streak: {
    currentStreak: number;
    longestStreak: number;
    lastCompletedDate: string | null;
    completedDates: string[];
    totalCompletedDays: number;
    isTodayCompleted: boolean;
  };
  dailyQuiz: {
    id: string | null;
    quizDate: string;
    title: string;
    description: string;
    totalQuestions: number;
    durationMinutes: number;
    dayType: 'MUSIC' | 'GENERAL' | 'FULL_MERIT';
    status: 'NOT_GENERATED' | 'GENERATING' | 'PUBLISHED' | 'FAILED' | 'FUTURE';
    failureReason: string | null;
    progressValidated: number;
    progressTarget: number;
    publishedAt: string | null;
  };
  activeAttempt: {
    id: string;
    mode: string;
    startedAt: string;
    expiresAt: string;
  } | null;
  latestCompletedAttempt: {
    id: string;
    mode: string;
    status: string;
    score: number;
    percentage: number;
    correctCount: number;
    incorrectCount: number;
    unansweredCount: number;
    totalQuestions: number;
    submittedAt: string;
  } | null;
}

export default function TreDailyQuizPage() {
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [data, setData] = useState<TreDailyQuizResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSwitchingDate, setIsSwitchingDate] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchDaily = useCallback(async (dateOverride?: string, silent = false) => {
    try {
      if (!silent) setIsSwitchingDate(true);
      const qs = dateOverride ? `?date=${encodeURIComponent(dateOverride)}` : '';
      const res = await fetch(`/api/tre/daily-quiz${qs}`, { cache: 'no-store' });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || 'Failed to load TRE Daily Streak Quiz');
      }
      const json: TreDailyQuizResponse = await res.json();
      setData(json);
      setSelectedDate(json.selectedDate);
      setError(null);
      return json;
    } catch (e: any) {
      setError(e.message || 'Could not load daily quiz');
      return null;
    } finally {
      setIsLoading(false);
      setIsSwitchingDate(false);
    }
  }, []);

  useEffect(() => {
    fetchDaily();
  }, [fetchDaily]);

  useEffect(() => {
    if (data?.dailyQuiz.status !== 'GENERATING') return;
    const timer = setInterval(() => {
      fetchDaily(selectedDate || undefined, true);
    }, 3500);
    return () => clearInterval(timer);
  }, [data?.dailyQuiz.status, selectedDate, fetchDaily]);

  const handleSelectDate = (dateStr: string) => {
    if (dateStr === selectedDate) return;
    setError(null);
    setSelectedDate(dateStr);
    fetchDaily(dateStr);
  };

  const handleStartQuiz = async () => {
    if (isStarting || !data) return;
    setError(null);
    setIsStarting(true);
    try {
      const res = await fetch('/api/tre/attempts/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quizDate: data.selectedDate }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not start quiz');
      router.push(`/tre/quiz/${json.attemptId}`);
    } catch (e: any) {
      setError(e.message || 'Could not start quiz');
      setIsStarting(false);
    }
  };

  const handleTriggerGenerate = async () => {
    if (isGenerating || !data?.isTodaySelected) return;
    setError(null);
    setIsGenerating(true);
    try {
      const res = await fetch('/api/tre/daily-quiz/generate', { method: 'POST' });
      const json = await res.json();
      if (!res.ok && res.status !== 202) {
        throw new Error(json.failureReason || json.error || 'Generation failed');
      }
      await fetchDaily(data.selectedDate);
    } catch (e: any) {
      setError(e.message || 'Daily generation failed');
      await fetchDaily(data.selectedDate);
    } finally {
      setIsGenerating(false);
    }
  };

  const quizStatus = data?.dailyQuiz.status;
  const isFullMerit = data?.dayType === 'FULL_MERIT';
  const isMusicDay = data?.dayType === 'MUSIC';
  const targetQ = data?.dailyQuiz.progressTarget || data?.dailyQuiz.totalQuestions || (isFullMerit ? 120 : 80);
  const durationMins = data?.dailyQuiz.durationMinutes || (isFullMerit ? 120 : 80);

  return (
    <div className="container tre-quiz-arena">
      <section className="arena-header">
        <div className="arena-pill-tag">🔥 DAILY STREAK ARENA</div>
        <h1 className="arena-title">Daily Streak Quiz</h1>
        <p className="arena-desc">
          Daily BPSC TRE Music Merit Paper — 120 bilingual questions: <strong>Part A – GK, GS, Mathematics &amp; Current Affairs (40 Qs)</strong> + <strong>Part B – Music (80 Qs)</strong>, 120 mins, Medium-to-Hard.
        </p>

        {isLoading && (
          <div className="skeleton" style={{ height: '240px', maxWidth: '960px', margin: '0 auto', borderRadius: 'var(--radius-xl)' }} />
        )}

        {error && !isLoading && <div className="arena-error">⚠️ {error}</div>}

        {!isLoading && data && (
          <div className={`daily-streak-banner ${isSwitchingDate ? 'is-refreshing' : ''}`}>
            <div className="streak-left">
              <div className="streak-tag-row">
                <span className="streak-pill">
                  {data.isTodaySelected ? '🔥 TODAY’S QUIZ' : '📅 ARCHIVE DATE'}
                </span>
                <span className="streak-subject-tag">
                  {isFullMerit
                    ? 'Part A: GK, GS, Math & CA (40) + Part B: Music (80)'
                    : isMusicDay
                    ? '🎵 Music (80 Qs)'
                    : '📚 General (80 Qs)'}{' '}
                  • {data.selectedDate}
                </span>
                <span className="streak-format-tag">
                  HI + EN • {targetQ} Qs • {durationMins} Mins
                </span>
                {!data.isTodaySelected && (
                  <button
                    type="button"
                    className="back-today-btn"
                    onClick={() => handleSelectDate(data.todayDate)}
                  >
                    ← Back to Today
                  </button>
                )}
              </div>

              <h2 className="streak-title">{data.dailyQuiz.title}</h2>
              <p className="streak-desc">
                {quizStatus === 'FUTURE'
                  ? isFullMerit
                    ? 'Scheduled Full Merit Paper (40 GS + 80 Music = 120 Qs, 120 mins) auto-generates at 5:00 AM IST.'
                    : `Scheduled ${isMusicDay ? 'Music (80 Qs)' : 'General Studies (80 Qs)'} challenge unlocks at 12:00 AM IST.`
                  : quizStatus === 'GENERATING'
                  ? `Generating and 4-layer verifying ${targetQ} bilingual TRE questions (${data.dailyQuiz.progressValidated}/${targetQ} checkpointed)...`
                  : quizStatus === 'FAILED'
                  ? 'Generation paused/failed strict validation and was not partially published. Verified questions remain checkpointed for resume.'
                  : quizStatus === 'NOT_GENERATED'
                  ? data.isTodaySelected
                    ? isFullMerit
                      ? 'Today’s fresh 120-question bilingual Merit Paper (40 GS + 80 Music) has not been generated yet.'
                      : `Today’s fresh 80-question bilingual ${isMusicDay ? 'Music' : 'General Studies'} challenge has not been generated yet.`
                    : `No daily quiz was published for ${data.selectedDate}. Select any date marked with a blue dot or checkmark.`
                  : data.isDateCompleted
                  ? `🎉 Completed for ${data.selectedDate}! You can retake this quiz anytime.`
                  : data.isTodaySelected
                  ? `Complete today’s ${targetQ} bilingual questions in ${durationMins} minutes (no per-question timer) to maintain your ${data.streak.currentStreak}-day streak!`
                  : `Opened ${data.selectedDate} from the calendar. Past-date attempts are saved in Practice without altering today’s streak.`}
              </p>

              {(data.gsCurriculum || data.musicCurriculum) && (
                <div
                  style={{
                    fontSize: '0.76rem',
                    color: '#c4b5fd',
                    background: 'rgba(139,92,246,0.12)',
                    border: '1px solid rgba(139,92,246,0.28)',
                    borderRadius: '8px',
                    padding: '0.6rem 0.78rem',
                    marginBottom: '1rem',
                    lineHeight: 1.5,
                  }}
                >
                  {data.musicCurriculum && (
                    <div>
                      <strong>
                        Stage {data.musicCurriculum.stage} ({data.musicCurriculum.stageName}) • Week {data.musicCurriculum.weekNumber} Day {data.musicCurriculum.dayNumber}
                      </strong>
                    </div>
                  )}
                  {data.gsCurriculum && (
                    <div style={{ color: '#fcd34d', marginTop: '0.15rem' }}>
                      <strong>Part A – GK, GS, Mathematics &amp; Current Affairs (40 Qs):</strong>{' '}
                      {data.gsCurriculum.unitQuotas.map((g) => `${g.shortName} ${g.count}`).join(' · ')}
                    </div>
                  )}
                  {data.musicCurriculum && (
                    <div style={{ marginTop: '0.15rem' }}>
                      <strong>Part B – Music (80 Qs):</strong> 10-Unit Historical Weightage · Medium{' '}
                      {data.musicCurriculum.overallDifficultyCounts.medium} / Mod–Diff{' '}
                      {data.musicCurriculum.overallDifficultyCounts.hard} / Hard{' '}
                      {data.musicCurriculum.overallDifficultyCounts.advanced} (40% / 35% / 25%){' '}
                      · <Link href="/tre/music-hub" style={{ color: '#60a5fa', fontWeight: 700 }}>Syllabus &amp; Report →</Link>
                    </div>
                  )}
                </div>
              )}

              <div className="streak-stats-row">
                <div className="streak-stat">
                  <span className="stat-num">{data.streak.currentStreak}</span>
                  <span className="stat-label-small">Current Streak</span>
                </div>
                <div className="streak-stat">
                  <span className="stat-num">{data.streak.longestStreak}</span>
                  <span className="stat-label-small">Longest Streak</span>
                </div>
                <div className="streak-stat">
                  <span className="stat-num">{data.streak.totalCompletedDays}</span>
                  <span className="stat-label-small">Total Completed Days</span>
                </div>
              </div>

              <div className="cta-wrapper">
                {quizStatus === 'PUBLISHED' && (
                  <div className="cta-row">
                    {data.activeAttempt ? (
                      <Link href={`/tre/quiz/${data.activeAttempt.id}`} className="btn btn-streak-cta">
                        ▶ Resume {data.isTodaySelected ? 'Active' : data.selectedDate} Exam →
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className={`btn ${data.isDateCompleted ? 'btn-secondary' : 'btn-streak-cta'}`}
                        onClick={handleStartQuiz}
                        disabled={isStarting}
                      >
                        {isStarting
                          ? `Preparing ${targetQ}-Q Exam...`
                          : data.isDateCompleted
                          ? `🔁 Retake ${data.isTodaySelected ? 'Streak' : data.selectedDate} Quiz`
                          : data.isTodaySelected
                          ? '⚡ Start Daily Streak Quiz →'
                          : `⚡ Start ${data.selectedDate} Quiz →`}
                      </button>
                    )}

                    {data.latestCompletedAttempt && (
                      <Link href={`/tre/quiz/${data.latestCompletedAttempt.id}/result`} className="btn btn-ghost">
                        View Score ({data.latestCompletedAttempt.score}/{data.latestCompletedAttempt.totalQuestions})
                      </Link>
                    )}
                  </div>
                )}

                {quizStatus === 'GENERATING' && (
                  <div className="gen-progress-box">
                    <div className="gen-progress-bar">
                      <div
                        className="gen-progress-fill"
                        style={{
                          width: `${Math.min(100, Math.round(((data.dailyQuiz.progressValidated || 0) / targetQ) * 100))}%`,
                        }}
                      />
                    </div>
                    <span>
                      ⏳ Verifying &amp; checkpointing bilingual questions: {data.dailyQuiz.progressValidated || 0} / {targetQ}
                    </span>
                  </div>
                )}

                {data.isTodaySelected && (quizStatus === 'NOT_GENERATED' || quizStatus === 'FAILED') && (
                  <div className="notice-block">
                    {quizStatus === 'FAILED' && data.dailyQuiz.failureReason && (
                      <p className="failure-reason">Last status: {data.dailyQuiz.failureReason}</p>
                    )}
                    <button
                      type="button"
                      className="btn btn-streak-cta"
                      onClick={handleTriggerGenerate}
                      disabled={isGenerating}
                    >
                      {isGenerating ? (
                        <>
                          <span className="spinner" /> Generating {targetQ} Bilingual Qs...
                        </>
                      ) : quizStatus === 'FAILED' ? (
                        '🔄 Resume / Retry Daily Quiz Generation'
                      ) : isFullMerit ? (
                        '⚡ Generate Today’s 120-Q Merit Paper (40 GS + 80 Music)'
                      ) : (
                        `⚡ Generate Today’s 80-Q ${isMusicDay ? 'Music' : 'General'} Quiz`
                      )}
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
                  onSelectDate={handleSelectDate}
                  showMonthNav={true}
                />
              </div>
            </div>
          </div>
        )}

        <p className="practice-pointer">
          Looking for question-wise revision, solved/unsolved filters, incorrect questions, or bookmarks?{' '}
          <Link href="/tre/practice" className="practice-link">
            Go to TRE Practice Hub →
          </Link>
        </p>
      </section>

      <style jsx>{`
        .tre-quiz-arena { max-width: 1020px; margin: 0 auto; padding-bottom: 4rem; }
        .arena-header { margin-top: 2.75rem; text-align: center; }
        .arena-pill-tag {
          display: inline-block; font-size: 0.75rem; font-weight: 800; letter-spacing: 0.08em;
          color: #ef4444; background: rgba(239, 68, 68, 0.12); border: 1px solid rgba(239, 68, 68, 0.3);
          padding: 0.25rem 0.75rem; border-radius: var(--radius-full); margin-bottom: 0.75rem;
        }
        .arena-title { font-size: 2rem; font-weight: 800; color: var(--text-primary); margin-bottom: 0.5rem; letter-spacing: -0.02em; }
        .arena-desc { font-size: 0.95rem; color: var(--text-muted); max-width: 650px; margin: 0 auto 2rem auto; line-height: 1.6; }
        .arena-error {
          max-width: 960px; margin: 0 auto 1.25rem auto; padding: 0.85rem 1.2rem; border-radius: var(--radius-md);
          background: var(--color-incorrect-bg); color: var(--color-incorrect); border: 1px solid rgba(239, 68, 68, 0.35); font-size: 0.9rem;
        }
        .daily-streak-banner {
          background: linear-gradient(135deg, rgba(239, 68, 68, 0.08), rgba(245, 158, 11, 0.08));
          border: 1px solid rgba(239, 68, 68, 0.25); border-radius: var(--radius-xl);
          padding: 2rem 2.25rem; margin: 0 auto 1.5rem auto; max-width: 1000px;
          display: flex; align-items: stretch; justify-content: space-between; flex-wrap: wrap; gap: 2rem; text-align: left;
          transition: opacity 0.15s ease;
        }
        .daily-streak-banner.is-refreshing { opacity: 0.72; }
        .streak-left { flex: 1; min-width: 310px; display: flex; flex-direction: column; }
        .streak-tag-row { display: flex; align-items: center; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.65rem; }
        .streak-pill {
          font-size: 0.72rem; font-weight: 800; letter-spacing: 0.08em; color: #ef4444;
          background: rgba(239, 68, 68, 0.15); padding: 0.2rem 0.6rem; border-radius: var(--radius-full);
        }
        .streak-subject-tag {
          font-size: 0.72rem; font-weight: 800; color: #f59e0b;
          background: rgba(245, 158, 11, 0.15); padding: 0.2rem 0.6rem; border-radius: var(--radius-full);
        }
        .streak-format-tag {
          font-size: 0.72rem; font-weight: 800; color: #60a5fa;
          background: rgba(59, 130, 246, 0.15); padding: 0.2rem 0.6rem; border-radius: var(--radius-full);
        }
        .back-today-btn {
          background: none; border: 1px solid var(--border-medium); color: var(--text-primary);
          font-size: 0.7rem; font-weight: 700; padding: 0.18rem 0.55rem; border-radius: 999px; cursor: pointer;
        }
        .streak-title { font-size: 1.4rem; font-weight: 800; color: var(--text-primary); margin-bottom: 0.4rem; }
        .streak-desc { font-size: 0.94rem; color: var(--text-secondary); margin: 0 0 1.25rem 0; line-height: 1.5; }
        .streak-stats-row { display: flex; gap: 1rem; flex-wrap: wrap; margin-bottom: 1.5rem; }
        .streak-stat {
          display: flex; flex-direction: column; align-items: center; background: rgba(255, 255, 255, 0.06);
          border: 1px solid var(--border-subtle); border-radius: var(--radius-md); padding: 0.65rem 1rem; min-width: 105px;
        }
        .stat-num { font-size: 1.45rem; font-weight: 800; color: var(--text-primary); line-height: 1; }
        .stat-label-small {
          font-size: 0.66rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase;
          letter-spacing: 0.04em; margin-top: 0.3rem; text-align: center;
        }
        .cta-wrapper { margin-top: auto; }
        .cta-row { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
        :global(.btn-streak-cta) {
          background: linear-gradient(135deg, #ef4444, #f59e0b); color: #ffffff !important; border: none;
          padding: 0.85rem 1.6rem; font-size: 0.98rem; font-weight: 800; border-radius: var(--radius-md);
          cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 0.5rem;
          box-shadow: 0 4px 15px rgba(239, 68, 68, 0.3);
        }
        .gen-progress-box { display: flex; flex-direction: column; gap: 0.45rem; font-size: 0.85rem; color: var(--text-secondary); }
        .gen-progress-bar { height: 8px; width: 100%; max-width: 340px; background: var(--bg-glass-strong); border-radius: var(--radius-full); overflow: hidden; }
        .gen-progress-fill { height: 100%; background: linear-gradient(90deg, #f59e0b, #ef4444); transition: width 0.3s ease; }
        .notice-block { display: flex; flex-direction: column; align-items: flex-start; gap: 0.65rem; }
        .failure-reason { font-size: 0.82rem; color: var(--color-incorrect); margin: 0; }
        .streak-right { flex: 0 0 356px; display: flex; align-items: center; justify-content: center; border-left: 1px solid var(--border-subtle); padding-left: 2rem; }
        .mini-cal-container { width: 100%; background: var(--bg-card); border: 1px solid var(--border-medium); border-radius: var(--radius-md); padding: 1.25rem; box-shadow: var(--shadow-sm); box-sizing: border-box; }
        .practice-pointer { margin-top: 1.25rem; font-size: 0.9rem; color: var(--text-secondary); }
        .practice-link { color: #60a5fa; font-weight: 700; text-decoration: none; }

        @media (max-width: 768px) {
          .arena-header { margin-top: 1.5rem; }
          .arena-title { font-size: 1.55rem; }
          .arena-desc { font-size: 0.88rem; margin-bottom: 1.25rem; }
          .daily-streak-banner {
            flex-direction: column; text-align: center; padding: 1.25rem 1rem; gap: 1.35rem; width: 100%; box-sizing: border-box;
          }
          .streak-left { min-width: 0; width: 100%; }
          .streak-tag-row, .cta-row { justify-content: center; width: 100%; }
          .streak-title { font-size: 1.2rem; }
          .streak-stats-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.5rem; width: 100%; }
          .streak-stat { min-width: 0; padding: 0.55rem 0.35rem; }
          .stat-num { font-size: 1.2rem; }
          .stat-label-small { font-size: 0.58rem; }
          :global(.btn-streak-cta), .cta-row :global(.btn) { width: 100%; justify-content: center; white-space: normal; text-align: center; }
          .notice-block { align-items: center; width: 100%; }
          .streak-right { flex: 1 1 auto; min-width: 0; border-left: none; border-top: 1px solid var(--border-subtle); padding-left: 0; padding-top: 1.25rem; width: 100%; }
          .mini-cal-container { width: 100%; max-width: 340px; padding: 0.95rem; box-sizing: border-box; }
        }
      `}</style>
    </div>
  );
}
