'use client';

import { useState, useEffect, useMemo } from 'react';
import { SafeUser, EXAM_CODES, EXAM_META, ExamCode } from '@/lib/types';

function formatJoinedDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function UserApprovals() {
  const [users, setUsers] = useState<SafeUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [streamFilter, setStreamFilter] = useState<'ALL' | ExamCode | 'UNASSIGNED'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'BLOCKED'>('ALL');

  const showToast = (type: 'success' | 'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchUsers = async () => {
    try {
      setIsLoading(true);
      setError('');
      const res = await fetch('/api/admin/users', { cache: 'no-store' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to fetch users');
      }
      const data = await res.json();
      setUsers(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch users');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleToggleBlock = async (target: SafeUser, nextStatus: 'APPROVED' | 'REJECTED') => {
    try {
      setBusyId(target.id);
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: target.id, status: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update user status');
      }

      setUsers((prev) =>
        prev.map((u) => (u.id === target.id ? { ...u, accountStatus: nextStatus } : u))
      );
      showToast(
        'success',
        nextStatus === 'REJECTED'
          ? `${target.name} has been blocked.`
          : `${target.name} has been unblocked.`
      );
    } catch (err: any) {
      showToast('error', err.message || 'Could not update user status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUser = async (target: SafeUser) => {
    if (
      !window.confirm(
        `Delete ${target.name} (${target.email}) permanently? This action cannot be undone.`
      )
    ) {
      return;
    }

    try {
      setBusyId(target.id);
      const res = await fetch(`/api/admin/users?userId=${encodeURIComponent(target.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete user');
      }

      setUsers((prev) => prev.filter((u) => u.id !== target.id));
      showToast('success', `${target.name} was deleted.`);
    } catch (err: any) {
      showToast('error', err.message || 'Failed to delete user.');
    } finally {
      setBusyId(null);
    }
  };

  const stats = useMemo(() => {
    const total = users.length;
    const blocked = users.filter((u) => u.accountStatus === 'REJECTED').length;
    const active = total - blocked;
    return { total, active, blocked };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (q && !u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) {
        return false;
      }
      if (streamFilter === 'UNASSIGNED') {
        if (u.selectedExam) return false;
      } else if (streamFilter !== 'ALL' && u.selectedExam !== streamFilter) {
        return false;
      }
      if (statusFilter === 'BLOCKED' && u.accountStatus !== 'REJECTED') {
        return false;
      }
      if (statusFilter === 'ACTIVE' && u.accountStatus === 'REJECTED') {
        return false;
      }
      return true;
    });
  }, [users, searchQuery, streamFilter, statusFilter]);

  if (isLoading) {
    return (
      <div className="users-loading">
        <div className="skeleton" style={{ height: '72px', marginBottom: '1rem' }} />
        <div className="skeleton" style={{ height: '56px', marginBottom: '1rem' }} />
        <div className="skeleton" style={{ height: '180px' }} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="users-error">
        <p>⚠️ {error}</p>
        <button type="button" className="btn btn-secondary" onClick={fetchUsers}>
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="users-manager">
      <div className="users-head">
        <div>
          <h2 className="users-title">All Users</h2>
          <p className="users-subtitle">
            Registrations are open and auto-activated. View each user&apos;s exam stream and block or unblock access anytime.
          </p>
        </div>
        <button type="button" className="btn btn-secondary refresh-btn" onClick={fetchUsers}>
          ↻ Refresh
        </button>
      </div>

      {/* Compact Stats Strip */}
      <div className="stats-strip">
        <div className="stat-box">
          <span className="stat-label">Total</span>
          <strong className="stat-value">{stats.total}</strong>
        </div>
        <div className="stat-box">
          <span className="stat-label">Active</span>
          <strong className="stat-value stat-active">{stats.active}</strong>
        </div>
        <div className="stat-box">
          <span className="stat-label">Blocked</span>
          <strong className="stat-value stat-blocked">{stats.blocked}</strong>
        </div>
      </div>

      {/* Filters */}
      <div className="filters-bar">
        <input
          type="search"
          className="form-input search-input"
          placeholder="Search by name or email..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          aria-label="Search users"
        />
        <div className="filter-selects">
          <select
            className="form-select filter-select"
            value={streamFilter}
            onChange={(e) => setStreamFilter(e.target.value as 'ALL' | ExamCode | 'UNASSIGNED')}
            aria-label="Filter by exam stream"
          >
            <option value="ALL">All Streams</option>
            {EXAM_CODES.map((code) => (
              <option key={code} value={code}>
                {EXAM_META[code].name} ({EXAM_META[code].fullName})
              </option>
            ))}
            <option value="UNASSIGNED">Not Selected</option>
          </select>
          <select
            className="form-select filter-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'BLOCKED')}
            aria-label="Filter by status"
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active</option>
            <option value="BLOCKED">Blocked</option>
          </select>
        </div>
      </div>

      <p className="result-count">
        Showing {filteredUsers.length} of {users.length} user{users.length === 1 ? '' : 's'}
      </p>

      {filteredUsers.length === 0 ? (
        <div className="empty-box">
          <p>No users match the selected filters.</p>
          {(searchQuery || streamFilter !== 'ALL' || statusFilter !== 'ALL') && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setSearchQuery('');
                setStreamFilter('ALL');
                setStatusFilter('ALL');
              }}
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="users-list">
          {filteredUsers.map((user) => {
            const isAdmin = user.role === 'admin';
            const isBlocked = user.accountStatus === 'REJECTED';
            const examMeta = user.selectedExam ? EXAM_META[user.selectedExam] : null;
            const isBusy = busyId === user.id;

            return (
              <div key={user.id} className={`user-card ${isBlocked ? 'is-blocked' : ''}`}>
                <div className="user-main">
                  <div className="user-avatar">{(user.name || '?').charAt(0).toUpperCase()}</div>
                  <div className="user-details">
                    <div className="user-top-line">
                      <strong className="user-name">{user.name}</strong>
                      <div className="badge-row">
                        {isAdmin && <span className="pill pill-admin">ADMIN</span>}
                        <span className={`pill ${isBlocked ? 'pill-blocked' : 'pill-active'}`}>
                          {isBlocked ? 'BLOCKED' : 'ACTIVE'}
                        </span>
                      </div>
                    </div>
                    <span className="user-email">{user.email}</span>
                    <div className="meta-row">
                      <span
                        className={`stream-pill ${examMeta ? '' : 'stream-none'}`}
                        style={
                          examMeta
                            ? {
                                color: examMeta.accentColor,
                                borderColor: `color-mix(in srgb, ${examMeta.accentColor} 40%, transparent)`,
                                background: `color-mix(in srgb, ${examMeta.accentColor} 14%, transparent)`,
                              }
                            : undefined
                        }
                      >
                        {examMeta ? `${examMeta.icon} ${examMeta.name}` : 'No Stream'}
                      </span>
                      <span className="joined-date">Joined {formatJoinedDate(user.createdAt)}</span>
                    </div>
                  </div>
                </div>

                <div className="user-actions">
                  {isAdmin ? (
                    <span className="protected-label">Protected Admin</span>
                  ) : (
                    <>
                      {isBlocked ? (
                        <button
                          type="button"
                          className="btn action-btn btn-unblock"
                          disabled={isBusy}
                          onClick={() => handleToggleBlock(user, 'APPROVED')}
                        >
                          {isBusy ? 'Updating...' : 'Unblock'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn action-btn btn-block"
                          disabled={isBusy}
                          onClick={() => handleToggleBlock(user, 'REJECTED')}
                        >
                          {isBusy ? 'Updating...' : 'Block'}
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn action-btn btn-delete"
                        disabled={isBusy}
                        onClick={() => handleDeleteUser(user)}
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {toast && (
        <div className={`toast toast-${toast.type}`} role="alert">
          {toast.type === 'success' ? '✅' : '⚠️'} {toast.message}
        </div>
      )}

      <style jsx>{`
        .users-manager {
          animation: fadeIn 0.35s ease;
        }

        .users-error {
          padding: 1.25rem;
          border-radius: var(--radius-md);
          background: rgba(239, 68, 68, 0.12);
          border: 1px solid rgba(239, 68, 68, 0.3);
          color: #f87171;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 1rem;
          flex-wrap: wrap;
        }

        .users-head {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 1rem;
          margin-bottom: 1.25rem;
        }

        .users-title {
          font-size: 1.25rem;
          font-weight: 800;
          color: var(--text-primary);
          margin-bottom: 0.2rem;
        }

        .users-subtitle {
          font-size: 0.88rem;
          color: var(--text-secondary);
          line-height: 1.5;
        }

        .refresh-btn {
          padding: 0.55rem 0.95rem;
          font-size: 0.85rem;
          flex-shrink: 0;
        }

        .stats-strip {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 0.75rem;
          margin-bottom: 1rem;
        }

        .stat-box {
          background: var(--bg-card);
          border: 1px solid var(--border-subtle);
          border-radius: var(--radius-md);
          padding: 0.85rem 1rem;
          display: flex;
          flex-direction: column;
          gap: 0.15rem;
          min-width: 0;
        }

        .stat-label {
          font-size: 0.72rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: var(--text-muted);
        }

        .stat-value {
          font-size: 1.35rem;
          font-weight: 800;
          color: var(--text-primary);
          line-height: 1.2;
        }

        .stat-active {
          color: var(--color-correct);
        }

        .stat-blocked {
          color: var(--color-incorrect);
        }

        .filters-bar {
          display: flex;
          gap: 0.65rem;
          align-items: center;
          margin-bottom: 0.75rem;
          flex-wrap: wrap;
        }

        .search-input {
          flex: 1 1 240px;
          min-width: 0;
          width: 100%;
          padding: 0.65rem 0.9rem;
          font-size: 0.9rem;
        }

        .filter-selects {
          display: flex;
          gap: 0.65rem;
          flex: 0 1 auto;
        }

        .filter-select {
          min-width: 150px;
          padding: 0.65rem 2.2rem 0.65rem 0.85rem;
          font-size: 0.88rem;
        }

        .result-count {
          font-size: 0.8rem;
          color: var(--text-muted);
          margin-bottom: 0.85rem;
        }

        .empty-box {
          text-align: center;
          padding: 2rem 1rem;
          background: var(--bg-card);
          border: 1px dashed var(--border-medium);
          border-radius: var(--radius-md);
          color: var(--text-secondary);
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.75rem;
        }

        .users-list {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }

        .user-card {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 1rem;
          padding: 1rem 1.15rem;
          background: var(--bg-card);
          border: 1px solid var(--border-subtle);
          border-radius: var(--radius-md);
          transition: border-color 0.2s ease, background 0.2s ease;
        }

        .user-card:hover {
          border-color: var(--border-medium);
          background: var(--bg-card-hover);
        }

        .user-card.is-blocked {
          border-color: rgba(239, 68, 68, 0.35);
          background: rgba(239, 68, 68, 0.04);
        }

        .user-main {
          display: flex;
          align-items: center;
          gap: 0.85rem;
          min-width: 0;
          flex: 1;
        }

        .user-avatar {
          width: 2.5rem;
          height: 2.5rem;
          border-radius: var(--radius-full);
          background: var(--accent-gradient);
          color: #fff;
          font-weight: 800;
          font-size: 1rem;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .user-details {
          display: flex;
          flex-direction: column;
          gap: 0.25rem;
          min-width: 0;
          flex: 1;
        }

        .user-top-line {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          flex-wrap: wrap;
        }

        .user-name {
          font-size: 0.96rem;
          font-weight: 700;
          color: var(--text-primary);
          overflow-wrap: anywhere;
        }

        .badge-row {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          flex-wrap: wrap;
        }

        .pill {
          display: inline-flex;
          align-items: center;
          padding: 0.14rem 0.5rem;
          border-radius: 999px;
          font-size: 0.67rem;
          font-weight: 800;
          letter-spacing: 0.04em;
        }

        .pill-admin {
          background: rgba(139, 92, 246, 0.18);
          color: var(--accent-light);
        }

        .pill-active {
          background: rgba(34, 197, 94, 0.16);
          color: var(--color-correct);
        }

        .pill-blocked {
          background: rgba(239, 68, 68, 0.18);
          color: var(--color-incorrect);
        }

        .user-email {
          font-size: 0.84rem;
          color: var(--text-secondary);
          overflow-wrap: anywhere;
          word-break: break-word;
        }

        .meta-row {
          display: flex;
          align-items: center;
          gap: 0.6rem;
          flex-wrap: wrap;
          margin-top: 0.15rem;
        }

        .stream-pill {
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
          font-size: 0.72rem;
          font-weight: 800;
          letter-spacing: 0.03em;
          padding: 0.16rem 0.55rem;
          border-radius: 999px;
          border: 1px solid var(--border-medium);
        }

        .stream-none {
          color: var(--text-muted);
          background: var(--bg-glass);
        }

        .joined-date {
          font-size: 0.76rem;
          color: var(--text-muted);
        }

        .user-actions {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          flex-shrink: 0;
        }

        .protected-label {
          font-size: 0.75rem;
          font-weight: 700;
          color: var(--text-muted);
          padding: 0.35rem 0.7rem;
          border: 1px dashed var(--border-medium);
          border-radius: var(--radius-sm);
          white-space: nowrap;
        }

        .action-btn {
          padding: 0.45rem 0.9rem;
          font-size: 0.82rem;
          font-weight: 700;
          border-radius: var(--radius-sm);
          min-height: 36px;
        }

        .btn-block {
          background: rgba(245, 158, 11, 0.14);
          color: #fbbf24;
          border: 1px solid rgba(245, 158, 11, 0.35);
        }

        .btn-block:hover {
          background: rgba(245, 158, 11, 0.24);
        }

        .btn-unblock {
          background: rgba(34, 197, 94, 0.14);
          color: #4ade80;
          border: 1px solid rgba(34, 197, 94, 0.35);
        }

        .btn-unblock:hover {
          background: rgba(34, 197, 94, 0.24);
        }

        .btn-delete {
          background: rgba(239, 68, 68, 0.12);
          color: #f87171;
          border: 1px solid rgba(239, 68, 68, 0.3);
        }

        .btn-delete:hover {
          background: rgba(239, 68, 68, 0.22);
        }

        @media (max-width: 640px) {
          .users-head {
            flex-direction: column;
            align-items: stretch;
            gap: 0.75rem;
          }

          .users-title {
            font-size: 1.12rem;
          }

          .users-subtitle {
            font-size: 0.82rem;
          }

          .refresh-btn {
            width: 100%;
          }

          .stats-strip {
            gap: 0.5rem;
          }

          .stat-box {
            padding: 0.7rem 0.65rem;
            text-align: center;
          }

          .stat-value {
            font-size: 1.18rem;
          }

          .filters-bar {
            flex-direction: column;
            align-items: stretch;
            gap: 0.5rem;
          }

          .filter-selects {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 0.5rem;
            width: 100%;
          }

          .filter-select {
            min-width: 0;
            width: 100%;
            font-size: 0.82rem;
            padding: 0.6rem 1.85rem 0.6rem 0.7rem;
          }

          .user-card {
            flex-direction: column;
            align-items: stretch;
            gap: 0.75rem;
            padding: 0.9rem;
          }

          .user-main {
            align-items: flex-start;
            gap: 0.7rem;
          }

          .user-avatar {
            width: 2.2rem;
            height: 2.2rem;
            font-size: 0.9rem;
          }

          .user-top-line {
            justify-content: space-between;
            width: 100%;
          }

          .user-actions {
            width: 100%;
            padding-top: 0.7rem;
            border-top: 1px dashed var(--border-subtle);
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 0.5rem;
          }

          .protected-label {
            grid-column: 1 / -1;
            text-align: center;
          }

          .action-btn {
            width: 100%;
            min-height: 40px;
          }
        }
      `}</style>
    </div>
  );
}
