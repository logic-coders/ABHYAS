import { NextRequest, NextResponse } from 'next/server';
import { redirect } from 'next/navigation';
import { getCurrentUser, getUser, toSafeUser, isAdminEmail } from '@/lib/utils/auth';
import { getUserById } from '@/lib/db/user-store';
import { ExamCode, SafeUser, getExamDashboardPath, isValidExamCode } from '@/lib/types';

/**
 * Loads the fresh user record from MongoDB so that exam selection / role / status
 * are NEVER stale even if a JWT cookie was minted earlier.
 */
export async function getFreshAuthenticatedUser(request?: NextRequest): Promise<SafeUser | null> {
  const tokenUser = request ? await getCurrentUser(request) : await getUser();
  if (!tokenUser) return null;

  const dbUser = await getUserById(tokenUser.id);
  if (!dbUser) return null;

  if (dbUser.accountStatus === 'REJECTED' && dbUser.role !== 'admin' && !isAdminEmail(dbUser.email)) {
    return null;
  }

  return toSafeUser(dbUser);
}

/**
 * API route guard: ensures authenticated + selectedExam strictly matches expectedExam.
 * Returns { user } on success, or { response } (401 / 403) on denial.
 */
export async function requireExamApiAccess(
  request: NextRequest,
  expectedExam: ExamCode,
  options?: { allowAdminOverride?: boolean }
): Promise<{ user: SafeUser; response?: undefined } | { user?: undefined; response: NextResponse }> {
  const user = await getFreshAuthenticatedUser(request);
  if (!user) {
    return {
      response: NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 }),
    };
  }

  if (options?.allowAdminOverride && user.role === 'admin') {
    return { user };
  }

  if (!user.selectedExam || !isValidExamCode(user.selectedExam)) {
    return {
      response: NextResponse.json(
        { error: 'No target examination selected. Please select an examination first.', code: 'EXAM_NOT_SELECTED' },
        { status: 403 }
      ),
    };
  }

  if (user.selectedExam !== expectedExam) {
    return {
      response: NextResponse.json(
        {
          error: `Access denied. Your active examination is ${user.selectedExam}, so ${expectedExam} resources are unavailable.`,
          code: 'EXAM_MISMATCH',
          activeExam: user.selectedExam,
          redirectTo: getExamDashboardPath(user.selectedExam),
        },
        { status: 403 }
      ),
    };
  }

  return { user };
}

/**
 * Server Component layout/page guard:
 * - Unauthenticated -> /login
 * - No exam selected -> /select-exam (or renders ExamSelectionModal on /select-exam)
 * - Wrong exam selected -> redirects directly to candidate's active exam dashboard!
 */
export async function enforcePageExamAccess(expectedExam: ExamCode): Promise<SafeUser> {
  const user = await getFreshAuthenticatedUser();
  if (!user) {
    redirect('/login');
  }

  if (!user.selectedExam || !isValidExamCode(user.selectedExam)) {
    redirect('/select-exam');
  }

  if (user.selectedExam !== expectedExam) {
    redirect(getExamDashboardPath(user.selectedExam));
  }

  return user;
}
