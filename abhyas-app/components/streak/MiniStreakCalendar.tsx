'use client';

import { useMemo, useState } from 'react';

interface MiniStreakCalendarProps {
  completedDates: string[];
  availableDates?: string[];
  selectedDate?: string;
  onSelectDate?: (dateStr: string) => void;
  showMonthNav?: boolean;
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function toDateStr(year: number, monthZeroIdx: number, day: number): string {
  return `${year}-${String(monthZeroIdx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export default function MiniStreakCalendar({
  completedDates,
  availableDates,
  selectedDate,
  onSelectDate,
  showMonthNav = false,
}: MiniStreakCalendarProps) {
  const today = useMemo(() => new Date(), []);
  const todayStr = useMemo(
    () =>
      new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(today),
    [today]
  );

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());

  const completedSet = useMemo(() => new Set(completedDates), [completedDates]);
  const availableSet = useMemo(() => new Set(availableDates || []), [availableDates]);

  const month = showMonthNav ? viewMonth : today.getMonth();
  const year = showMonthNav ? viewYear : today.getFullYear();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfWeek = new Date(year, month, 1).getDay();

  const monthName = new Date(year, month, 1).toLocaleString('default', { month: 'short' });
  const isCurrentMonth = year === today.getFullYear() && month === today.getMonth();

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (isCurrentMonth) return;
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const cells: {
    day: number | null;
    dateStr: string;
    isToday: boolean;
    isSelected: boolean;
    isCompleted: boolean;
    hasQuiz: boolean;
    isFuture: boolean;
  }[] = [];

  for (let i = 0; i < firstDayOfWeek; i++) {
    cells.push({
      day: null,
      dateStr: '',
      isToday: false,
      isSelected: false,
      isCompleted: false,
      hasQuiz: false,
      isFuture: false,
    });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = toDateStr(year, month, d);
    const isToday = dateStr === todayStr;
    const isFuture = dateStr > todayStr;
    const isCompleted = completedSet.has(dateStr);
    const hasQuiz = availableSet.has(dateStr);
    const isSelected = Boolean(selectedDate && dateStr === selectedDate);
    cells.push({ day: d, dateStr, isToday, isSelected, isCompleted, hasQuiz, isFuture });
  }

  return (
    <div className="mini-cal">
      <div className="mini-cal-header">
        <div className="mini-cal-nav-group">
          {showMonthNav && (
            <button type="button" className="cal-nav-btn" onClick={goPrevMonth} aria-label="Previous month">
              ‹
            </button>
          )}
          <span className="mini-cal-month">
            {monthName} {year}
          </span>
          {showMonthNav && (
            <button
              type="button"
              className="cal-nav-btn"
              onClick={goNextMonth}
              disabled={isCurrentMonth}
              aria-label="Next month"
            >
              ›
            </button>
          )}
        </div>
        <span className="mini-cal-day-count">
          {selectedDate ? selectedDate.slice(5) : `Day ${today.getDate()}`}
        </span>
      </div>

      <div className="mini-cal-grid weekday-row">
        {WEEKDAYS.map((wd, i) => (
          <div key={i} className="mini-wd">
            {wd}
          </div>
        ))}
      </div>

      <div className="mini-cal-grid">
        {cells.map((cell, idx) => {
          if (cell.day === null) {
            return <div key={idx} className="mini-day empty" />;
          }

          const clickable = Boolean(onSelectDate && !cell.isFuture);
          const classes = [
            'mini-day',
            cell.isToday && !cell.isCompleted ? 'is-today' : '',
            cell.isCompleted ? 'is-done' : '',
            cell.hasQuiz && !cell.isCompleted ? 'has-quiz' : '',
            cell.isSelected ? 'is-selected' : '',
            cell.isFuture ? 'is-future' : '',
            clickable ? 'is-clickable' : '',
          ]
            .filter(Boolean)
            .join(' ');

          const content = cell.isCompleted ? (
            <div className="check-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6L9 17l-5-5" />
              </svg>
            </div>
          ) : (
            <>
              <span className="mini-day-num">{cell.day}</span>
              {!cell.isFuture && !cell.isToday && (
                <span className={`mini-dot ${cell.hasQuiz ? 'quiz-dot' : 'miss-dot'}`} />
              )}
            </>
          );

          if (clickable) {
            return (
              <button
                key={idx}
                type="button"
                className={classes}
                onClick={() => onSelectDate && onSelectDate(cell.dateStr)}
                title={
                  cell.isCompleted
                    ? `${cell.dateStr} — Completed (click to view / retake)`
                    : cell.hasQuiz
                    ? `${cell.dateStr} — Quiz available (click to open)`
                    : `${cell.dateStr} — Click to check quiz`
                }
              >
                {content}
              </button>
            );
          }

          return (
            <div key={idx} className={classes}>
              {content}
            </div>
          );
        })}
      </div>

      {onSelectDate && (
        <div className="cal-legend">
          <span><i className="leg-dot leg-done" /> Done</span>
          <span><i className="leg-dot leg-quiz" /> Quiz</span>
          <span><i className="leg-dot leg-miss" /> Missed</span>
        </div>
      )}

      <style jsx>{`
        .mini-cal {
          width: 288px;
          max-width: 100%;
          margin: 0 auto;
        }

        .mini-cal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 0.85rem;
          gap: 0.65rem;
        }

        .mini-cal-nav-group {
          display: flex;
          align-items: center;
          gap: 0.45rem;
          min-width: 0;
        }

        .cal-nav-btn {
          width: 26px;
          height: 26px;
          border-radius: 7px;
          border: 1px solid var(--border-subtle);
          background: var(--bg-glass);
          color: var(--text-primary);
          font-size: 1rem;
          line-height: 1;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          flex-shrink: 0;
        }

        .cal-nav-btn:disabled {
          opacity: 0.3;
          cursor: not-allowed;
        }

        .mini-cal-month {
          font-size: 0.92rem;
          font-weight: 800;
          color: var(--text-primary);
          white-space: nowrap;
        }

        .mini-cal-day-count {
          font-size: 0.74rem;
          font-weight: 700;
          color: var(--text-muted);
          white-space: nowrap;
        }

        .mini-cal-grid {
          display: grid;
          grid-template-columns: repeat(7, 1fr);
          gap: 5px;
        }

        .weekday-row {
          margin-bottom: 4px;
        }

        .mini-wd {
          text-align: center;
          font-size: 0.68rem;
          font-weight: 800;
          color: var(--text-muted);
          padding: 2px 0;
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }

        .mini-day {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          aspect-ratio: 1;
          border-radius: 8px;
          position: relative;
          gap: 2px;
          border: 1.5px solid transparent;
          background: transparent;
          padding: 0;
          font-family: inherit;
        }

        .mini-day.is-clickable {
          cursor: pointer;
          transition: background 0.15s ease, border-color 0.15s ease;
        }

        .mini-day.is-clickable:hover {
          background: rgba(59, 130, 246, 0.14);
          border-color: rgba(59, 130, 246, 0.45);
        }

        .mini-day.is-selected {
          border-color: #f59e0b !important;
          background: rgba(245, 158, 11, 0.14) !important;
        }

        .mini-day.empty {
          pointer-events: none;
        }

        .mini-day.is-future {
          opacity: 0.25;
        }

        .mini-day-num {
          font-size: 0.76rem;
          font-weight: 700;
          color: var(--text-secondary);
          line-height: 1;
        }

        .mini-dot {
          width: 4px;
          height: 4px;
          border-radius: 50%;
        }

        .miss-dot {
          background: #ef4444;
          opacity: 0.75;
        }

        .quiz-dot {
          background: #38bdf8;
        }

        .check-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 24px;
          height: 24px;
          border-radius: 50%;
          border: 1.5px solid #3b82f6;
          color: #3b82f6;
        }

        .check-icon svg {
          width: 13px;
          height: 13px;
        }

        .mini-day.is-today {
          background: #10b981;
          border-radius: 50%;
        }

        .mini-day.is-today .mini-day-num {
          color: #ffffff;
          font-weight: 800;
        }

        .mini-day.is-today .mini-dot {
          display: none;
        }

        .cal-legend {
          display: flex;
          justify-content: center;
          gap: 0.75rem;
          margin-top: 0.65rem;
          padding-top: 0.5rem;
          border-top: 1px solid var(--border-subtle);
          font-size: 0.64rem;
          color: var(--text-muted);
          font-weight: 700;
        }

        .cal-legend span {
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
        }

        .leg-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          display: inline-block;
        }
        .leg-done { background: #3b82f6; }
        .leg-quiz { background: #38bdf8; }
        .leg-miss { background: #ef4444; }

        @media (max-width: 768px) {
          .mini-cal {
            width: 100%;
            max-width: 304px;
          }
          .mini-cal-grid {
            gap: 4px;
          }
        }
      `}</style>
    </div>
  );
}
