'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { EXAM_CODES, EXAM_META, ExamCode, getExamDashboardPath } from '@/lib/types';
import { useAuth } from '@/lib/context/auth-context';

interface ExamSummaryStat {
  attempts: number;
  practiceCount: number;
  currentStreak: number;
  longestStreak: number;
  completedDays: number;
}

interface ProfileViewProps {
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    accountStatus: string;
    createdAt?: string;
    selectedExam: ExamCode | null;
  };
  examSummaries: Record<ExamCode, ExamSummaryStat>;
}

export default function ProfileView({ user, examSummaries }: ProfileViewProps) {
  const router = useRouter();
  const { selectExam, updateProfileName } = useAuth();
  const isAdmin = user.role === 'admin';
  const [activeExam, setActiveExam] = useState<ExamCode | null>(user.selectedExam);
  const [switchingTo, setSwitchingTo] = useState<ExamCode | null>(null);
  const [message, setMessage] = useState<string>('');
  const [error, setError] = useState<string>('');

  const [displayName, setDisplayName] = useState<string>(user.name);
  const [isEditingName, setIsEditingName] = useState(false);
  const [draftName, setDraftName] = useState<string>(user.name);
  const [isSavingName, setIsSavingName] = useState(false);
  const [nameError, setNameError] = useState('');
  const [nameSuccess, setNameSuccess] = useState('');

  const startEditingName = () => {
    setDraftName(displayName);
    setNameError('');
    setNameSuccess('');
    setIsEditingName(true);
  };

  const cancelEditingName = () => {
    setDraftName(displayName);
    setNameError('');
    setIsEditingName(false);
  };

  const handleSaveName = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = draftName.replace(/\s+/g, ' ').trim();
    if (cleaned.length < 2) {
      setNameError('Name must be at least 2 characters long.');
      return;
    }
    if (cleaned.length > 60) {
      setNameError('Name must be 60 characters or fewer.');
      return;
    }
    if (cleaned === displayName) {
      setIsEditingName(false);
      setNameError('');
      return;
    }

    setNameError('');
    setNameSuccess('');
    setIsSavingName(true);
    const res = await updateProfileName(cleaned);
    setIsSavingName(false);

    if (!res.success || !res.user) {
      setNameError(res.error || 'Could not update name.');
      return;
    }

    setDisplayName(res.user.name);
    setDraftName(res.user.name);
    setIsEditingName(false);
    setNameSuccess('Name updated successfully.');
    router.refresh();
  };

  const handleSwitchExam = async (code: ExamCode) => {
    if (code === activeExam) {
      router.push(getExamDashboardPath(code));
      return;
    }
    if (!isAdmin) {
      setError('Only admins can switch between examinations.');
      return;
    }

    setError('');
    setMessage('');
    setSwitchingTo(code);
    const res = await selectExam(code);
    setSwitchingTo(null);

    if (!res.success || !res.dashboardPath) {
      setError(res.error || 'Could not switch examination.');
      return;
    }

    setActiveExam(code);
    setMessage(`Switched active examination to ${code}. Redirecting to ${code} Dashboard...`);
    router.push(res.dashboardPath);
    router.refresh();
  };

  return (
    <div className="container page-wrapper">
      <div className="profile-layout">
        {/* Profile Card */}
        <div className="glass-card profile-card">
          <div className="profile-header-section">
            <div className="avatar-circle">
              {(displayName || user.name).charAt(0).toUpperCase()}
            </div>
            <div className="profile-id-block">
              {isEditingName ? (
                <form className="name-edit-form" onSubmit={handleSaveName}>
                  <input
                    type="text"
                    className="form-input name-edit-input"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') cancelEditingName();
                    }}
                    maxLength={60}
                    placeholder="Enter your name"
                    aria-label="Edit display name"
                    autoFocus
                    disabled={isSavingName}
                  />
                  <div className="name-edit-actions">
                    <button
                      type="submit"
                      className="btn btn-primary btn-xs"
                      disabled={isSavingName}
                    >
                      {isSavingName ? 'Saving...' : 'Save'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-xs"
                      onClick={cancelEditingName}
                      disabled={isSavingName}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div className="name-display-row">
                  <h1 className="profile-title">{displayName}</h1>
                  <button
                    type="button"
                    className="name-edit-btn"
                    onClick={startEditingName}
                    aria-label="Edit name"
                    title="Edit name"
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                    </svg>
                    <span>Edit</span>
                  </button>
                </div>
              )}

              <div className="tag-row">
                <span className="role-tag">{user.role.toUpperCase()}</span>
                {activeExam && (
                  <span
                    className="exam-tag"
                    style={{
                      color: EXAM_META[activeExam].accentColor,
                      background: `${EXAM_META[activeExam].accentColor}22`,
                      borderColor: `${EXAM_META[activeExam].accentColor}55`,
                    }}
                  >
                    {EXAM_META[activeExam].icon} {activeExam}
                  </span>
                )}
              </div>
            </div>
          </div>

          {nameError && <div className="name-feedback error">⚠️ {nameError}</div>}
          {nameSuccess && <div className="name-feedback success">✅ {nameSuccess}</div>}

          <div className="profile-fields">
            <div className="profile-field">
              <span className="field-label">Email Address</span>
              <span className="field-value">{user.email}</span>
            </div>
            <div className="profile-field">
              <span className="field-label">Account Status</span>
              <span className="status-badge-approved">{user.accountStatus}</span>
            </div>
            <div className="profile-field">
              <span className="field-label">Member Since</span>
              <span className="field-value">
                {user.createdAt ? new Date(user.createdAt).toLocaleDateString('en-GB') : '—'}
              </span>
            </div>
          </div>

          {activeExam === 'TRE' && (
            <div className="profile-actions">
              <Link href="/test-history" className="btn btn-primary history-btn">
                <span>View TRE Test History 📊</span>
              </Link>
            </div>
          )}
        </div>

        {/* Target Exam Card (Admin Switcher vs Candidate Locked View) */}
        <div id="exam-switch" className="glass-card profile-card">
          {isAdmin ? (
            <>
              <div className="switcher-header">
                <span className="switcher-pill">🎯 EXAM WORKSPACE (ADMIN)</span>
                <h2 className="switcher-title">Switch Target Examination</h2>
                <p className="switcher-desc">
                  Admin access enabled. Your streaks, quiz history, practice history, bookmarks, and completion status are tracked independently for every examination and are never mixed.
                </p>
              </div>

              {error && <div className="switch-alert error">⚠️ {error}</div>}
              {message && <div className="switch-alert success">✅ {message}</div>}

              <div className="exam-switch-grid">
                {EXAM_CODES.map((code) => {
                  const meta = EXAM_META[code];
                  const stat = examSummaries[code];
                  const isCurrent = activeExam === code;
                  const isBusy = switchingTo === code;

                  return (
                    <div
                      key={code}
                      className={`switch-exam-card ${isCurrent ? 'is-current' : ''}`}
                      style={{ '--accent-exam': meta.accentColor } as React.CSSProperties}
                    >
                      <div className="switch-card-top">
                        <div className="switch-exam-id">
                          <span className="switch-icon">{meta.icon}</span>
                          <div>
                            <div className="switch-name">{meta.name}</div>
                            <div className="switch-full">{meta.fullName}</div>
                          </div>
                        </div>
                        {isCurrent && <span className="current-badge">ACTIVE</span>}
                      </div>

                      <div className="switch-stats">
                        <div>
                          <span className="s-val">{stat.currentStreak}</span>
                          <span className="s-lbl">Streak</span>
                        </div>
                        <div>
                          <span className="s-val">{stat.completedDays}</span>
                          <span className="s-lbl">Days</span>
                        </div>
                        <div>
                          <span className="s-val">{stat.attempts}</span>
                          <span className="s-lbl">Quizzes</span>
                        </div>
                        {code === 'GATE' && (
                          <div>
                            <span className="s-val">{stat.practiceCount}</span>
                            <span className="s-lbl">Practised</span>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        className={`btn ${isCurrent ? 'btn-secondary' : 'btn-primary'} btn-sm switch-btn`}
                        disabled={switchingTo !== null}
                        onClick={() => handleSwitchExam(code)}
                      >
                        {isBusy
                          ? 'Switching...'
                          : isCurrent
                          ? `Open ${code} Dashboard →`
                          : `Switch to ${code}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div className="switcher-header">
                <span className="switcher-pill">🔒 ASSIGNED EXAMINATION</span>
                <h2 className="switcher-title">Target Examination</h2>
                <p className="switcher-desc">
                  Switching between examinations is restricted to administrators. Contact an admin if you need to change your target examination.
                </p>
              </div>

              {activeExam ? (
                <div
                  className="switch-exam-card is-current"
                  style={{ '--accent-exam': EXAM_META[activeExam].accentColor } as React.CSSProperties}
                >
                  <div className="switch-card-top">
                    <div className="switch-exam-id">
                      <span className="switch-icon">{EXAM_META[activeExam].icon}</span>
                      <div>
                        <div className="switch-name">{EXAM_META[activeExam].name}</div>
                        <div className="switch-full">{EXAM_META[activeExam].fullName}</div>
                      </div>
                    </div>
                    <span className="current-badge">LOCKED</span>
                  </div>

                  <div className="switch-stats">
                    <div>
                      <span className="s-val">{examSummaries[activeExam].currentStreak}</span>
                      <span className="s-lbl">Streak</span>
                    </div>
                    <div>
                      <span className="s-val">{examSummaries[activeExam].completedDays}</span>
                      <span className="s-lbl">Days</span>
                    </div>
                    <div>
                      <span className="s-val">{examSummaries[activeExam].attempts}</span>
                      <span className="s-lbl">Quizzes</span>
                    </div>
                    {activeExam === 'GATE' && (
                      <div>
                        <span className="s-val">{examSummaries[activeExam].practiceCount}</span>
                        <span className="s-lbl">Practised</span>
                      </div>
                    )}
                  </div>

                  <Link href={getExamDashboardPath(activeExam)} className="btn btn-primary btn-sm switch-btn" style={{ textDecoration: 'none' }}>
                    Open {activeExam} Dashboard →
                  </Link>
                </div>
              ) : (
                <Link href="/select-exam" className="btn btn-primary">
                  Select Your Target Examination →
                </Link>
              )}
            </>
          )}
        </div>
      </div>

      <style jsx>{`
        .profile-layout {
          display: grid;
          grid-template-columns: 360px 1fr;
          gap: 1.5rem;
          max-width: 1080px;
          margin: 0 auto;
          animation: fadeInUp 0.4s ease;
          align-items: start;
        }

        .profile-card {
          padding: 1.75rem;
          display: flex;
          flex-direction: column;
        }

        .profile-header-section {
          display: flex;
          align-items: center;
          gap: 1rem;
          margin-bottom: 1.5rem;
          padding-bottom: 1.25rem;
          border-bottom: 1px solid var(--border-subtle);
        }

        .avatar-circle {
          width: 58px;
          height: 58px;
          border-radius: 50%;
          background: var(--accent-gradient);
          color: #ffffff;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 1.65rem;
          font-weight: 800;
          flex-shrink: 0;
        }

        .profile-id-block {
          flex: 1;
          min-width: 0;
        }

        .name-display-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.5rem;
          margin-bottom: 0.35rem;
          flex-wrap: wrap;
        }

        .profile-title {
          font-size: 1.35rem;
          font-weight: 800;
          color: var(--text-primary);
          margin: 0;
          word-break: break-word;
          line-height: 1.25;
        }

        .name-edit-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
          padding: 0.25rem 0.55rem;
          border-radius: var(--radius-sm);
          background: var(--bg-glass);
          border: 1px solid var(--border-medium);
          color: var(--text-secondary);
          font-family: inherit;
          font-size: 0.72rem;
          font-weight: 700;
          cursor: pointer;
          flex-shrink: 0;
          transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease;
        }

        .name-edit-btn:hover {
          border-color: var(--accent);
          color: var(--text-primary);
          background: var(--bg-glass-strong);
        }

        .name-edit-form {
          display: flex;
          flex-direction: column;
          gap: 0.45rem;
          margin-bottom: 0.45rem;
        }

        .name-edit-input {
          width: 100%;
          min-width: 0;
          padding: 0.45rem 0.65rem;
          font-size: 0.92rem;
          font-weight: 600;
        }

        .name-edit-actions {
          display: flex;
          gap: 0.4rem;
        }

        :global(.btn-xs) {
          padding: 0.3rem 0.65rem;
          font-size: 0.75rem;
        }

        .name-feedback {
          padding: 0.5rem 0.75rem;
          border-radius: var(--radius-sm);
          font-size: 0.8rem;
          font-weight: 600;
          margin: -0.75rem 0 1rem 0;
        }

        .name-feedback.error {
          background: var(--color-incorrect-bg);
          color: var(--color-incorrect);
          border: 1px solid rgba(239, 68, 68, 0.3);
        }

        .name-feedback.success {
          background: rgba(34, 197, 94, 0.14);
          color: #4ade80;
          border: 1px solid rgba(34, 197, 94, 0.3);
        }

        .tag-row {
          display: flex;
          gap: 0.4rem;
          flex-wrap: wrap;
        }

        .role-tag,
        .exam-tag {
          font-size: 0.7rem;
          font-weight: 800;
          letter-spacing: 0.06em;
          padding: 0.18rem 0.55rem;
          border-radius: var(--radius-full);
          border: 1px solid transparent;
        }

        .role-tag {
          background: rgba(124, 58, 237, 0.15);
          color: var(--accent-light);
        }

        .profile-fields {
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }

        .profile-field {
          display: flex;
          flex-direction: column;
          gap: 0.2rem;
        }

        .field-label {
          font-size: 0.75rem;
          font-weight: 700;
          color: var(--text-muted);
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        .field-value {
          font-size: 0.98rem;
          font-weight: 600;
          color: var(--text-primary);
          word-break: break-all;
        }

        .status-badge-approved {
          font-size: 0.75rem;
          font-weight: 800;
          color: #10b981;
          background: rgba(16, 185, 129, 0.12);
          padding: 0.2rem 0.6rem;
          border-radius: var(--radius-full);
          width: fit-content;
        }

        .profile-actions {
          margin-top: 1.5rem;
          padding-top: 1.25rem;
          border-top: 1px solid var(--border-subtle);
        }

        .history-btn {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .switcher-header {
          margin-bottom: 1.25rem;
        }

        .switcher-pill {
          display: inline-block;
          font-size: 0.7rem;
          font-weight: 800;
          letter-spacing: 0.08em;
          color: #60a5fa;
          background: rgba(59, 130, 246, 0.14);
          border: 1px solid rgba(59, 130, 246, 0.3);
          padding: 0.2rem 0.6rem;
          border-radius: var(--radius-full);
          margin-bottom: 0.5rem;
        }

        .switcher-title {
          font-size: 1.35rem;
          font-weight: 800;
          color: var(--text-primary);
          margin-bottom: 0.35rem;
        }

        .switcher-desc {
          font-size: 0.88rem;
          color: var(--text-secondary);
          line-height: 1.5;
        }

        .switch-alert {
          padding: 0.65rem 0.9rem;
          border-radius: var(--radius-md);
          font-size: 0.86rem;
          margin-bottom: 1rem;
        }

        .switch-alert.error {
          background: var(--color-incorrect-bg);
          color: var(--color-incorrect);
          border: 1px solid rgba(239, 68, 68, 0.3);
        }

        .switch-alert.success {
          background: rgba(34, 197, 94, 0.14);
          color: #4ade80;
          border: 1px solid rgba(34, 197, 94, 0.3);
        }

        .exam-switch-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 1rem;
        }

        .switch-exam-card {
          background: var(--bg-glass);
          border: 1.5px solid var(--border-subtle);
          border-radius: var(--radius-lg);
          padding: 1.15rem;
          display: flex;
          flex-direction: column;
          gap: 0.9rem;
        }

        .switch-exam-card.is-current {
          border-color: var(--accent-exam);
          background: color-mix(in srgb, var(--accent-exam) 8%, transparent);
        }

        .switch-card-top {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 0.5rem;
        }

        .switch-exam-id {
          display: flex;
          align-items: center;
          gap: 0.6rem;
        }

        .switch-icon {
          font-size: 1.45rem;
        }

        .switch-name {
          font-size: 1.05rem;
          font-weight: 800;
          color: var(--text-primary);
        }

        .switch-full {
          font-size: 0.76rem;
          color: var(--text-secondary);
        }

        .current-badge {
          font-size: 0.62rem;
          font-weight: 800;
          letter-spacing: 0.06em;
          padding: 0.15rem 0.45rem;
          border-radius: var(--radius-full);
          color: var(--accent-exam);
          background: color-mix(in srgb, var(--accent-exam) 18%, transparent);
          border: 1px solid color-mix(in srgb, var(--accent-exam) 40%, transparent);
        }

        .switch-stats {
          display: flex;
          gap: 0.75rem;
          flex-wrap: wrap;
        }

        .switch-stats > div {
          display: flex;
          flex-direction: column;
          min-width: 52px;
        }

        .s-val {
          font-size: 1.05rem;
          font-weight: 800;
          color: var(--text-primary);
          line-height: 1.1;
        }

        .s-lbl {
          font-size: 0.66rem;
          color: var(--text-muted);
          text-transform: uppercase;
          font-weight: 700;
        }

        .switch-btn {
          width: 100%;
          justify-content: center;
        }

        @media (max-width: 900px) {
          .profile-layout {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 640px) {
          .profile-card { padding: 1.25rem 1rem; }
          .profile-header-section { gap: 0.85rem; margin-bottom: 1.25rem; }
          .avatar-circle { width: 50px; height: 50px; font-size: 1.4rem; }
          .profile-title { font-size: 1.2rem; }
          .exam-switch-grid {
            grid-template-columns: 1fr;
          }
          .switch-stats { gap: 0.85rem; }
        }
      `}</style>
    </div>
  );
}
