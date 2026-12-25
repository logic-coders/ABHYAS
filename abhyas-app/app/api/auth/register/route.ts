import { NextResponse } from 'next/server';
import { addUser, setCandidateExamSelection } from '@/lib/db/user-store';
import { createToken, setAuthCookie, toSafeUser, isAdminEmail } from '@/lib/utils/auth';
import { hashPassword } from '@/lib/utils/password';
import { User, isValidExamCode, getExamDashboardPath } from '@/lib/types';
import { ensureExamsAndGateSubjectsSeeded } from '@/lib/db/exam-seed';
import { v4 as uuidv4 } from 'uuid';

/**
 * POST /api/auth/register
 * Creates a new user account (role: 'user' only).
 * Admins must be seeded via the CLI script.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, email, password, selectedExam } = body;

    // Validation
    if (!name || !email || !password) {
      return NextResponse.json(
        { error: 'Name, email, and password are required' },
        { status: 400 }
      );
    }

    const normalizedExam = typeof selectedExam === 'string' ? selectedExam.trim().toUpperCase() : '';
    if (!isValidExamCode(normalizedExam)) {
      return NextResponse.json(
        { error: 'Please select your target examination (TRE, GATE, SEBI, or RBI).' },
        { status: 400 }
      );
    }

    if (typeof name !== 'string' || name.trim().length < 2) {
      return NextResponse.json(
        { error: 'Name must be at least 2 characters' },
        { status: 400 }
      );
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: 'Invalid email format' },
        { status: 400 }
      );
    }

    if (typeof password !== 'string' || password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters' },
        { status: 400 }
      );
    }

    // Hash password and create user
    const passwordHash = await hashPassword(password);
    const normalizedEmail = email.toLowerCase().trim();
    const isAdmin = isAdminEmail(normalizedEmail);

    await ensureExamsAndGateSubjectsSeeded();

    const user: User = {
      id: uuidv4(),
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: isAdmin ? 'admin' : 'user',
      accountStatus: isAdmin ? 'APPROVED' : 'PENDING',
      createdAt: new Date().toISOString(),
      selectedExam: normalizedExam,
    };

    await addUser(user);
    await setCandidateExamSelection(user.id, normalizedExam);

    const safeUser = toSafeUser(user);

    // If admin email, auto-login immediately
    if (isAdmin) {
      const token = await createToken(safeUser);
      const response = NextResponse.json(
        {
          message: 'Registration successful. Admin account active.',
          user: safeUser,
          dashboardPath: getExamDashboardPath(normalizedExam),
        },
        { status: 201 }
      );
      setAuthCookie(response, token);
      return response;
    }

    return NextResponse.json(
      {
        message: 'Registration successful. Account pending admin approval.',
        user: safeUser,
        dashboardPath: getExamDashboardPath(normalizedExam),
      },
      { status: 201 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Registration failed';
    console.error('Registration error:', message);

    // Return user-friendly error for known issues (duplicate email, cap reached)
    if (message.includes('already exists') || message.includes('cap reached')) {
      return NextResponse.json({ error: message }, { status: 409 });
    }

    return NextResponse.json({ error: 'Registration failed' }, { status: 500 });
  }
}
