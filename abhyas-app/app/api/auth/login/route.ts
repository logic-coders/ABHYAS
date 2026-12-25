import { NextResponse } from 'next/server';
import { getUserByEmail, updateUserStatus } from '@/lib/db/user-store';
import { createToken, setAuthCookie, toSafeUser, isAdminEmail } from '@/lib/utils/auth';
import { verifyPassword } from '@/lib/utils/password';
import { clearAdminResultsOlderThanToday } from '@/lib/db/result-store';

/**
 * POST /api/auth/login
 * Authenticates a user with email + password.
 * Returns SafeUser + sets HttpOnly JWT cookie.
 * Automatically clears previous days' test history for admin users.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required' },
        { status: 400 }
      );
    }

    // Find user
    const user = await getUserByEmail(email);
    if (!user) {
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    // Verify password
    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    // Admin emails are automatically APPROVED and assigned admin role
    const isAdmin = isAdminEmail(user.email) || user.role === 'admin';
    if (isAdmin) {
      if (user.accountStatus !== 'APPROVED' || user.role !== 'admin') {
        await updateUserStatus(user.id, 'APPROVED');
        user.accountStatus = 'APPROVED';
        user.role = 'admin';
      }

      // Automatically clear admin test history from prior days upon daily login
      await clearAdminResultsOlderThanToday(user.id);
    }

    // Check account status for normal users
    const status = isAdmin ? 'APPROVED' : (user.accountStatus || 'PENDING');
    if (status === 'PENDING') {
      return NextResponse.json(
        { error: 'Your account is pending admin approval' },
        { status: 403 }
      );
    }
    if (status === 'REJECTED') {
      return NextResponse.json(
        { error: 'Your account registration was rejected' },
        { status: 403 }
      );
    }

    // Create token & set cookie
    const safeUser = toSafeUser(user);
    const token = await createToken(safeUser);

    const { getExamDashboardPath } = await import('@/lib/types');
    const dashboardPath = safeUser.selectedExam ? getExamDashboardPath(safeUser.selectedExam) : null;
    const response = NextResponse.json(
      {
        user: safeUser,
        requiresExamSelection: !safeUser.selectedExam,
        dashboardPath,
      },
      { status: 200 }
    );
    setAuthCookie(response, token);

    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'Login failed' },
      { status: 500 }
    );
  }
}
