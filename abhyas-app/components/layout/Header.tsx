'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/context/auth-context';
import { useTheme } from '@/lib/context/theme-context';
import { EXAM_META, getExamDashboardPath } from '@/lib/types';
import { useState, useRef, useEffect } from 'react';

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Hide global header on distraction-free exam/quiz taking screens
  const isGateQuizAttempt =
    pathname?.startsWith('/gate/quiz/') && pathname !== '/gate/quiz' && !pathname.endsWith('/result');
  const isTreQuizAttempt =
    pathname?.startsWith('/tre/quiz/') && pathname !== '/tre/quiz' && !pathname.endsWith('/result');
  const isSebiAttempt =
    (pathname?.startsWith('/sebi/phase1/') ||
      pathname?.startsWith('/sebi/phase2/') ||
      (pathname?.startsWith('/sebi/english/') && pathname !== '/sebi/english')) &&
    !pathname.endsWith('/result');
  const isRbiAttempt =
    (pathname?.startsWith('/rbi/quiz/') && pathname !== '/rbi/quiz' && !pathname.endsWith('/result')) ||
    (pathname?.startsWith('/rbi/essays/') && pathname !== '/rbi/essays');
  if (
    pathname?.startsWith('/exam') ||
    (pathname?.startsWith('/quiz/') && pathname !== '/quiz') ||
    isGateQuizAttempt ||
    isTreQuizAttempt ||
    isSebiAttempt ||
    isRbiAttempt
  ) {
    return null;
  }

  const activeExam = user?.selectedExam || null;
  const activeExamMeta = activeExam ? EXAM_META[activeExam] : null;
  const logoHref = activeExam ? getExamDashboardPath(activeExam) : '/';

  const renderExamNavLinks = () => {
    if (!activeExam) {
      return (
        <li className="desktop-only">
          <Link href="/select-exam" className={`nav-link ${pathname === '/select-exam' ? 'active' : ''}`}>
            Select Exam
          </Link>
        </li>
      );
    }

    if (activeExam === 'GATE') {
      return (
        <>
          <li className="desktop-only">
            <Link href="/gate/dashboard" className={`nav-link ${pathname === '/gate/dashboard' ? 'active' : ''}`}>
              Dashboard
            </Link>
          </li>
          <li className="desktop-only">
            <Link href="/gate/practice" className={`nav-link ${pathname?.startsWith('/gate/practice') ? 'active' : ''}`}>
              Practice
            </Link>
          </li>
          <li className="desktop-only">
            <Link href="/gate/quiz" className={`nav-link ${pathname?.startsWith('/gate/quiz') ? 'active' : ''}`}>
              Quiz
            </Link>
          </li>
        </>
      );
    }

    if (activeExam === 'TRE') {
      return (
        <>
          <li className="desktop-only">
            <Link href="/tre/dashboard" className={`nav-link ${pathname === '/tre/dashboard' ? 'active' : ''}`}>
              Dashboard
            </Link>
          </li>
          <li className="desktop-only">
            <Link href="/tre/practice" className={`nav-link ${pathname?.startsWith('/tre/practice') ? 'active' : ''}`}>
              Practice
            </Link>
          </li>
          <li className="desktop-only">
            <Link href="/tre/quiz" className={`nav-link ${pathname?.startsWith('/tre/quiz') ? 'active' : ''}`}>
              Quiz
            </Link>
          </li>
        </>
      );
    }

    if (activeExam === 'SEBI') {
      return (
        <>
          <li className="desktop-only">
            <Link href="/sebi/dashboard" className={`nav-link ${pathname === '/sebi/dashboard' ? 'active' : ''}`}>
              Dashboard
            </Link>
          </li>
          <li className="desktop-only">
            <Link href="/sebi/practice" className={`nav-link ${pathname?.startsWith('/sebi/practice') ? 'active' : ''}`}>
              Practice
            </Link>
          </li>
          <li className="desktop-only">
            <Link href="/sebi/quiz" className={`nav-link ${pathname?.startsWith('/sebi/quiz') ? 'active' : ''}`}>
              Quiz
            </Link>
          </li>
          <li className="desktop-only">
            <Link href="/sebi/english" className={`nav-link ${pathname?.startsWith('/sebi/english') ? 'active' : ''}`}>
              English
            </Link>
          </li>
          <li className="desktop-only">
            <Link href="/sebi/phase1-learn" className={`nav-link ${pathname?.startsWith('/sebi/phase1-learn') ? 'active' : ''}`}>
              P1 IT
            </Link>
          </li>
          <li className="desktop-only">
            <Link href="/sebi/phase2-learn" className={`nav-link ${pathname?.startsWith('/sebi/phase2-learn') ? 'active' : ''}`}>
              P2 IT
            </Link>
          </li>
        </>
      );
    }

    if (activeExam === 'RBI') {
      return (
        <>
          <li className="desktop-only">
            <Link href="/rbi/dashboard" className={`nav-link ${pathname === '/rbi/dashboard' ? 'active' : ''}`}>
              Dashboard
            </Link>
          </li>
          <li className="desktop-only">
            <Link href="/rbi/learn" className={`nav-link ${pathname?.startsWith('/rbi/learn') ? 'active' : ''}`}>
              Learn
            </Link>
          </li>
          <li className="desktop-only">
            <Link href="/rbi/practice" className={`nav-link ${pathname?.startsWith('/rbi/practice') ? 'active' : ''}`}>
              Practice
            </Link>
          </li>
          <li className="desktop-only">
            <Link href="/rbi/quiz" className={`nav-link ${pathname?.startsWith('/rbi/quiz') ? 'active' : ''}`}>
              Quiz
            </Link>
          </li>
          <li className="desktop-only">
            <Link href="/rbi/essays" className={`nav-link ${pathname?.startsWith('/rbi/essays') ? 'active' : ''}`}>
              Essays
            </Link>
          </li>
        </>
      );
    }

    return (
      <li className="desktop-only">
        <Link
          href={getExamDashboardPath(activeExam)}
          className={`nav-link ${pathname === getExamDashboardPath(activeExam) ? 'active' : ''}`}
        >
          Dashboard
        </Link>
      </li>
    );
  };

  return (
    <header className="header">
      <div className="header-inner">
        <Link
          href={logoHref}
          className="logo"
          style={{ display: 'flex', alignItems: 'center', textDecoration: 'none', color: 'inherit', gap: '10px' }}
        >
          <Image
            src="/logo.png"
            alt="Abhyas Logo"
            width={34}
            height={34}
            style={{ height: '34px', width: 'auto', flexShrink: 0 }}
          />
          <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.05 }}>
            <span style={{ fontWeight: 800, fontSize: '1.45rem', letterSpacing: '-0.02em' }}>ABHYAS</span>
            {user && activeExamMeta && (
              <span
                style={{
                  fontSize: '0.66rem',
                  fontWeight: 800,
                  letterSpacing: '0.14em',
                  color: activeExamMeta.accentColor,
                  marginTop: '2px',
                  textTransform: 'uppercase',
                }}
              >
                {activeExamMeta.name}
              </span>
            )}
          </span>
        </Link>

        <nav>
          <ul className="nav-links">
            <li>
              <button
                type="button"
                className="theme-toggle-btn"
                onClick={toggleTheme}
                title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                aria-label="Toggle theme"
              >
                {theme === 'dark' ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="5"></circle>
                    <line x1="12" y1="1" x2="12" y2="3"></line>
                    <line x1="12" y1="21" x2="12" y2="23"></line>
                    <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
                    <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
                    <line x1="1" y1="12" x2="3" y2="12"></line>
                    <line x1="21" y1="12" x2="23" y2="12"></line>
                    <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
                    <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6366f1" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
                  </svg>
                )}
              </button>
            </li>

            {isLoading ? (
              <li>
                <span className="nav-link" style={{ opacity: 0.5 }}>Loading...</span>
              </li>
            ) : user ? (
              <>
                {renderExamNavLinks()}
                {user.role === 'admin' && (
                  <li className="desktop-only">
                    <Link href="/admin" className={`nav-link ${pathname?.startsWith('/admin') ? 'active' : ''}`}>
                      Admin
                    </Link>
                  </li>
                )}
                <li>
                  <div className="user-menu" ref={dropdownRef}>
                    <button
                      className="user-badge"
                      style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.75rem', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}
                      onClick={() => setDropdownOpen(!dropdownOpen)}
                      aria-label="User profile menu"
                    >
                      <span className="user-avatar" title={user.name}>
                        {user.name.charAt(0).toUpperCase()}
                      </span>
                    </button>

                    {dropdownOpen && (
                      <div className="dropdown-menu">
                        <div className="dropdown-header">
                          <span className="dropdown-header-avatar">
                            {user.name.charAt(0).toUpperCase()}
                          </span>
                          <div className="dropdown-user-info">
                            <span className="dropdown-username">{user.name}</span>
                            <span className="dropdown-role">
                              {user.role.toUpperCase()}
                              {activeExam ? ` • ${activeExam}` : ''}
                            </span>
                          </div>
                        </div>
                        <div className="dropdown-divider"></div>
                        <button
                          type="button"
                          className="dropdown-item"
                          onClick={() => {
                            setDropdownOpen(false);
                            router.push('/profile');
                          }}
                        >
                          <svg className="dropdown-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                          <span>{user.role === 'admin' ? 'Profile & Exam Switch' : 'Profile'}</span>
                        </button>
                        {activeExam === 'TRE' && (
                          <>
                            <button
                              type="button"
                              className="dropdown-item"
                              onClick={() => {
                                setDropdownOpen(false);
                                router.push('/tre/practice');
                              }}
                            >
                              <svg className="dropdown-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>
                              <span>Practice &amp; History</span>
                            </button>
                            <button
                              type="button"
                              className="dropdown-item"
                              onClick={() => {
                                setDropdownOpen(false);
                                router.push('/tre/music-hub');
                              }}
                            >
                              <svg className="dropdown-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>
                              <span>Music Hub &amp; Roadmap</span>
                            </button>
                          </>
                        )}
                        {activeExam === 'GATE' && (
                          <button
                            type="button"
                            className="dropdown-item"
                            onClick={() => {
                              setDropdownOpen(false);
                              router.push('/gate/practice');
                            }}
                          >
                            <svg className="dropdown-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>
                            <span>Practice &amp; History</span>
                          </button>
                        )}
                        {activeExam === 'SEBI' && (
                          <button
                            type="button"
                            className="dropdown-item"
                            onClick={() => {
                              setDropdownOpen(false);
                              router.push('/sebi/practice');
                            }}
                          >
                            <svg className="dropdown-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>
                            <span>Practice &amp; History</span>
                          </button>
                        )}
                        {activeExam === 'RBI' && (
                          <button
                            type="button"
                            className="dropdown-item"
                            onClick={() => {
                              setDropdownOpen(false);
                              router.push('/rbi/ga');
                            }}
                          >
                            <svg className="dropdown-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>
                            <span>GA &amp; Current Affairs</span>
                          </button>
                        )}
                        {user.role === 'admin' && (
                          <button
                            type="button"
                            className="dropdown-item"
                            onClick={() => {
                              setDropdownOpen(false);
                              router.push('/admin');
                            }}
                          >
                            <svg className="dropdown-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
                            <span>Admin Dashboard</span>
                          </button>
                        )}
                        <div className="dropdown-divider"></div>
                        <button
                          type="button"
                          className="dropdown-item logout-btn"
                          onClick={() => {
                            setDropdownOpen(false);
                            logout();
                          }}
                        >
                          <svg className="dropdown-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
                          <span>Logout</span>
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              </>
            ) : (
              <>
                <li className="desktop-only">
                  <Link href="/login" className="nav-link">
                    Login
                  </Link>
                </li>
                <li className="desktop-only">
                  <Link href="/register" className="btn btn-primary btn-sm">
                    Register
                  </Link>
                </li>
              </>
            )}
          </ul>
        </nav>
      </div>

      <style jsx>{`
        .logo-group {
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }

        .active-exam-pill {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          padding: 0.22rem 0.65rem;
          border-radius: var(--radius-full);
          font-size: 0.72rem;
          font-weight: 800;
          letter-spacing: 0.05em;
          color: var(--pill-accent);
          background: color-mix(in srgb, var(--pill-accent) 14%, transparent);
          border: 1px solid color-mix(in srgb, var(--pill-accent) 35%, transparent);
          text-decoration: none;
          transition: transform 0.15s ease;
        }

        .active-exam-pill:hover {
          transform: translateY(-1px);
        }

        .user-menu {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          position: relative;
        }

        .user-badge {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .user-avatar {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 2.1rem;
          height: 2.1rem;
          font-size: 0.85rem;
          font-weight: 700;
          color: #fff;
          background: var(--accent-gradient);
          border-radius: var(--radius-full);
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }

        .user-badge:hover .user-avatar {
          transform: scale(1.05);
          box-shadow: 0 0 10px var(--accent-glow);
        }

        .dropdown-menu {
          position: absolute;
          top: 100%;
          right: 0;
          margin-top: 0.5rem;
          width: min(256px, calc(100vw - 1.5rem));
          background: var(--dropdown-bg);
          border: 1px solid var(--border-medium);
          border-radius: var(--radius-md);
          box-shadow: var(--shadow-lg);
          display: flex;
          flex-direction: column;
          gap: 0.2rem;
          padding: 0.6rem 0;
          z-index: 200;
          animation: slideInDown 0.2s ease forwards;
        }

        .dropdown-header {
          display: flex;
          align-items: center;
          gap: 0.85rem;
          padding: 0.85rem 1.25rem;
        }

        .dropdown-header-avatar {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 3rem;
          height: 3rem;
          font-size: 1.25rem;
          font-weight: 700;
          color: #fff;
          background: var(--accent-gradient);
          border-radius: var(--radius-full);
          flex-shrink: 0;
        }

        .dropdown-user-info {
          display: flex;
          flex-direction: column;
          overflow: hidden;
          line-height: 1.4;
        }

        .dropdown-username {
          font-size: 1.02rem;
          font-weight: 700;
          color: var(--text-primary);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .dropdown-role {
          font-size: 0.75rem;
          font-weight: 700;
          color: var(--accent-light);
          letter-spacing: 0.05em;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        @keyframes slideInDown {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .dropdown-item,
        .dropdown-item:link,
        .dropdown-item:visited {
          display: flex;
          align-items: center;
          gap: 0.85rem;
          padding: 0.65rem 1.25rem;
          font-size: 0.94rem;
          font-weight: 500;
          color: var(--text-primary) !important;
          text-decoration: none !important;
          background: transparent;
          border: none;
          text-align: left;
          cursor: pointer;
          font-family: inherit;
          transition: background 0.2s ease, color 0.2s ease;
          width: 100%;
        }

        .dropdown-icon {
          color: var(--text-muted) !important;
          flex-shrink: 0;
          transition: color 0.2s ease;
        }

        .dropdown-item:hover,
        .dropdown-item:hover:visited {
          background: var(--dropdown-hover) !important;
          color: var(--text-primary) !important;
        }

        .dropdown-divider {
          height: 1px;
          background: var(--border-subtle);
          margin: 0.35rem 0;
        }

        .logout-btn,
        .logout-btn:link,
        .logout-btn:visited {
          color: #ef4444 !important;
        }

        .logout-btn .dropdown-icon {
          color: #ef4444 !important;
        }

        .btn-sm {
          padding: 0.4rem 0.85rem;
          font-size: 0.82rem;
        }

        @media (max-width: 768px) {
          .desktop-only {
            display: none !important;
          }
          .header-inner {
            padding: 0.75rem 1rem;
          }
          .nav-links {
            gap: 0.6rem;
          }
          .active-exam-pill {
            padding: 0.18rem 0.5rem;
            font-size: 0.66rem;
          }
        }
      `}</style>
    </header>
  );
}
