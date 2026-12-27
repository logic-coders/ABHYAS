'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/context/auth-context';
import { getExamDashboardPath } from '@/lib/types';

export default function MobileBottomNav() {
  const pathname = usePathname();
  const { user } = useAuth();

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

  const activeExam = user?.selectedExam;

  const items = !user
    ? [
        { href: '/', label: 'Home', active: pathname === '/', icon: '🏠' },
        { href: '/login', label: 'Login', active: pathname === '/login', icon: '🔐' },
        { href: '/register', label: 'Register', active: pathname === '/register', icon: '📝' },
      ]
    : activeExam === 'GATE'
    ? [
        { href: '/gate/dashboard', label: 'Dashboard', active: pathname === '/gate/dashboard', icon: '🏠' },
        { href: '/gate/practice', label: 'Practice', active: pathname?.startsWith('/gate/practice'), icon: '🎯' },
        { href: '/gate/quiz', label: 'Quiz', active: pathname?.startsWith('/gate/quiz'), icon: '🔥' },
        ...(user.role === 'admin'
          ? [{ href: '/admin', label: 'Admin', active: pathname?.startsWith('/admin'), icon: '⚙️' }]
          : []),
        { href: '/profile', label: 'Profile', active: pathname === '/profile', icon: '👤' },
      ]
    : activeExam === 'TRE'
    ? [
        { href: '/tre/dashboard', label: 'Dashboard', active: pathname === '/tre/dashboard', icon: '🏠' },
        { href: '/tre/practice', label: 'Practice', active: pathname?.startsWith('/tre/practice'), icon: '🎯' },
        { href: '/tre/quiz', label: 'Quiz', active: pathname?.startsWith('/tre/quiz'), icon: '🔥' },
        ...(user.role === 'admin'
          ? [{ href: '/admin', label: 'Admin', active: pathname?.startsWith('/admin'), icon: '⚙️' }]
          : []),
        { href: '/profile', label: 'Profile', active: pathname === '/profile', icon: '👤' },
      ]
    : activeExam === 'SEBI'
    ? [
        { href: '/sebi/dashboard', label: 'Home', active: pathname === '/sebi/dashboard', icon: '🏠' },
        { href: '/sebi/phase1-learn', label: 'P1 IT', active: pathname?.startsWith('/sebi/phase1-learn'), icon: '📘' },
        { href: '/sebi/phase2-learn', label: 'P2 IT', active: pathname?.startsWith('/sebi/phase2-learn'), icon: '💻' },
        { href: '/sebi/english', label: 'English', active: pathname?.startsWith('/sebi/english'), icon: '✍️' },
        { href: '/sebi/quiz', label: 'Quiz', active: pathname?.startsWith('/sebi/quiz') || pathname?.startsWith('/sebi/practice'), icon: '🎯' },
      ]
    : activeExam === 'RBI'
    ? [
        { href: '/rbi/dashboard', label: 'Home', active: pathname === '/rbi/dashboard', icon: '🏠' },
        { href: '/rbi/learn', label: 'Learn', active: pathname?.startsWith('/rbi/learn') || pathname?.startsWith('/rbi/ga'), icon: '📚' },
        { href: '/rbi/quiz', label: 'Quiz', active: pathname?.startsWith('/rbi/quiz'), icon: '🎯' },
        { href: '/rbi/essays', label: 'Essays', active: pathname?.startsWith('/rbi/essays'), icon: '✍️' },
        { href: '/profile', label: 'Profile', active: pathname === '/profile', icon: '👤' },
      ]
    : activeExam
    ? [
        {
          href: getExamDashboardPath(activeExam),
          label: 'Dashboard',
          active: pathname === getExamDashboardPath(activeExam),
          icon: '🏠',
        },
        { href: '/profile', label: 'Profile', active: pathname === '/profile', icon: '👤' },
      ]
    : [
        { href: '/select-exam', label: 'Select Exam', active: pathname === '/select-exam', icon: '🎯' },
        { href: '/profile', label: 'Profile', active: pathname === '/profile', icon: '👤' },
      ];

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
      <ul className="nav-items">
        {items.map((item) => (
          <li key={item.href} className="nav-item">
            <Link href={item.href} className={`nav-link ${item.active ? 'active' : ''}`}>
              <div className="icon-wrapper">{item.icon}</div>
              <span>{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>

      <style jsx>{`
        .mobile-bottom-nav {
          display: none;
        }

        @media (max-width: 768px) {
          .mobile-bottom-nav {
            display: block;
            position: fixed;
            bottom: calc(10px + env(safe-area-inset-bottom, 0px));
            left: 50%;
            transform: translateX(-50%);
            width: calc(100% - 1rem);
            max-width: 440px;
            background: var(--modal-bg);
            border: 1px solid var(--border-medium);
            border-radius: 1.75rem;
            box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.42);
            padding: 0.3rem 0.35rem;
            z-index: 1000;
            backdrop-filter: blur(14px);
            -webkit-backdrop-filter: blur(14px);
          }

          .nav-items {
            display: flex;
            justify-content: space-around;
            align-items: center;
            list-style: none;
            padding: 0;
            margin: 0;
            gap: 0.1rem;
          }

          .nav-item {
            flex: 1;
            display: flex;
            justify-content: center;
            min-width: 0;
          }

          .nav-link {
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            text-decoration: none;
            color: var(--text-muted);
            font-size: 0.64rem;
            font-weight: 700;
            gap: 0.1rem;
            padding: 0.2rem 0.1rem;
            min-height: 44px;
            width: 100%;
            max-width: 100%;
            border-radius: 1.1rem;
          }

          .nav-link span {
            max-width: 100%;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }

          .icon-wrapper {
            display: flex;
            align-items: center;
            justify-content: center;
            width: 34px;
            height: 30px;
            border-radius: 999px;
            font-size: 1rem;
          }

          .nav-link.active {
            color: #60a5fa;
          }

          .nav-link.active .icon-wrapper {
            background: rgba(59, 130, 246, 0.18);
          }
        }
      `}</style>
    </nav>
  );
}
