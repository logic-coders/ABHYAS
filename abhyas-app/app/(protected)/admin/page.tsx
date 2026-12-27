'use client';

import { useState } from 'react';
import AdminTreDailyManager from '@/components/admin/AdminTreDailyManager';
import AdminGateDailyManager from '@/components/admin/AdminGateDailyManager';
import AdminSebiDailyManager from '@/components/admin/AdminSebiDailyManager';
import AdminRbiDailyManager from '@/components/admin/AdminRbiDailyManager';
import AdminSchedulerStatus from '@/components/admin/AdminSchedulerStatus';
import UserApprovals from '@/components/profile/UserApprovals';

type AdminTab = 'streak' | 'gate-daily' | 'sebi-daily' | 'rbi-daily' | 'users';

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState<AdminTab>('gate-daily');

  return (
    <div className="container page-wrapper">
      <div className="admin-header">
        <h1 className="section-heading admin-title">
          ⚙️ Admin Dashboard
        </h1>
        <p className="admin-description">
          Manage daily streak quizzes, view candidates across exam streams, and block or unblock user accounts.
        </p>
      </div>

      <AdminSchedulerStatus />

      <div className="admin-tabs" role="tablist" aria-label="Admin sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'streak'}
          className={`tab-btn ${activeTab === 'streak' ? 'active' : ''}`}
          onClick={() => setActiveTab('streak')}
        >
          <span className="tab-icon">🔥</span>
          <span className="tab-label-full">TRE Daily Quiz</span>
          <span className="tab-label-short">TRE Quiz</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'gate-daily'}
          className={`tab-btn ${activeTab === 'gate-daily' ? 'active' : ''}`}
          onClick={() => setActiveTab('gate-daily')}
        >
          <span className="tab-icon">💻</span>
          <span className="tab-label-full">GATE Daily Quiz</span>
          <span className="tab-label-short">GATE Quiz</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'sebi-daily'}
          className={`tab-btn ${activeTab === 'sebi-daily' ? 'active' : ''}`}
          onClick={() => setActiveTab('sebi-daily')}
        >
          <span className="tab-icon">🏛️</span>
          <span className="tab-label-full">SEBI IT Papers</span>
          <span className="tab-label-short">SEBI</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'rbi-daily'}
          className={`tab-btn ${activeTab === 'rbi-daily' ? 'active' : ''}`}
          onClick={() => setActiveTab('rbi-daily')}
        >
          <span className="tab-icon">🏦</span>
          <span className="tab-label-full">RBI Grade A</span>
          <span className="tab-label-short">RBI</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'users'}
          className={`tab-btn ${activeTab === 'users' ? 'active' : ''}`}
          onClick={() => setActiveTab('users')}
        >
          <span className="tab-icon">👥</span>
          <span className="tab-label-full">Users</span>
          <span className="tab-label-short">Users</span>
        </button>
      </div>

      {activeTab === 'streak' && <AdminTreDailyManager />}
      {activeTab === 'gate-daily' && <AdminGateDailyManager />}
      {activeTab === 'sebi-daily' && <AdminSebiDailyManager />}
      {activeTab === 'rbi-daily' && <AdminRbiDailyManager />}
      {activeTab === 'users' && <UserApprovals />}

      <style jsx>{`
        .admin-header {
          margin-bottom: 1.75rem;
          max-width: 650px;
          animation: fadeInUp 0.45s ease;
        }

        .admin-title {
          margin-bottom: 0.35rem;
        }

        .admin-description {
          font-size: 0.95rem;
          color: var(--text-secondary);
          line-height: 1.6;
        }

        .admin-tabs {
          display: flex;
          gap: 0.5rem;
          margin-bottom: 1.75rem;
          border-bottom: 1px solid var(--border-subtle);
          padding: 0 0 0.65rem 0;
        }

        .tab-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.45rem;
          background: transparent;
          border: 1px solid transparent;
          padding: 0.6rem 1.05rem;
          font-family: inherit;
          font-size: 0.92rem;
          font-weight: 700;
          color: var(--text-muted);
          cursor: pointer;
          position: relative;
          transition: all 0.2s ease;
          white-space: nowrap;
          border-radius: var(--radius-md);
        }

        .tab-btn:hover {
          color: var(--text-primary);
          background: var(--bg-card);
        }

        .tab-btn.active {
          color: var(--accent-light);
          background: var(--bg-glass);
          border-color: var(--border-accent);
        }

        .tab-btn.active::after {
          content: '';
          position: absolute;
          bottom: -0.72rem;
          left: 0.65rem;
          right: 0.65rem;
          height: 3px;
          background: var(--accent-gradient);
          border-radius: 3px 3px 0 0;
        }

        .tab-label-short {
          display: none;
        }

        @media (max-width: 640px) {
          .admin-header {
            margin-bottom: 1.25rem;
          }

          .admin-title {
            font-size: 1.35rem;
          }

          .admin-description {
            font-size: 0.86rem;
            line-height: 1.5;
          }

          .admin-tabs {
            display: grid;
            grid-template-columns: repeat(5, minmax(0, 1fr));
            gap: 0.25rem;
            margin-bottom: 1.25rem;
            padding: 0.3rem;
            border: 1px solid var(--border-subtle);
            border-radius: var(--radius-md);
            background: var(--bg-card);
          }

          .tab-btn {
            flex-direction: column;
            gap: 0.15rem;
            padding: 0.5rem 0.25rem;
            font-size: 0.7rem;
            min-width: 0;
            white-space: normal;
            text-align: center;
            line-height: 1.2;
            border-radius: calc(var(--radius-md) - 2px);
          }

          .tab-btn.active::after {
            display: none;
          }

          .tab-icon {
            font-size: 1rem;
            line-height: 1;
          }

          .tab-label-full {
            display: none;
          }

          .tab-label-short {
            display: inline;
          }
        }
      `}</style>
    </div>
  );
}
