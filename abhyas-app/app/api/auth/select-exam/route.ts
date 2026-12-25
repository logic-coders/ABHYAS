import { NextRequest, NextResponse } from 'next/server';
import { getFreshAuthenticatedUser } from '@/lib/utils/exam-guard';
import { setCandidateExamSelection } from '@/lib/db/user-store';
import { createToken, setAuthCookie } from '@/lib/utils/auth';
import { ensureExamsAndGateSubjectsSeeded } from '@/lib/db/exam-seed';
import { isValidExamCode, getExamDashboardPath, SafeUser } from '@/lib/types';

/**
 * POST /api/auth/select-exam
 * Persists the candidate's target examination (TRE | GATE | SEBI | RBI),
 * records the selection/switch in CandidateExamSelection, re-issues JWT cookie,
 * and returns the updated SafeUser + dashboardPath.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await getFreshAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 });
    }

    const body = await request.json();
    const rawExam = typeof body?.examCode === 'string' ? body.examCode.trim().toUpperCase() : '';

    if (!isValidExamCode(rawExam)) {
      return NextResponse.json(
        { error: 'Invalid examination. Choose one of: TRE, GATE, SEBI, RBI.' },
        { status: 400 }
      );
    }

    // Allow initial one-time exam selection when selectedExam is unset.
    // Once set, only admin accounts may switch to a different examination.
    if (user.selectedExam && user.selectedExam !== rawExam && user.role !== 'admin') {
      return NextResponse.json(
        {
          error: `Only admins can switch between examinations. Your target examination is locked to ${user.selectedExam}. Please contact an admin if you need to change it.`,
          code: 'EXAM_SWITCH_RESTRICTED',
          activeExam: user.selectedExam,
        },
        { status: 403 }
      );
    }

    await ensureExamsAndGateSubjectsSeeded();
    if (user.selectedExam !== rawExam) {
      await setCandidateExamSelection(user.id, rawExam);
    }

    const updatedSafeUser: SafeUser = {
      ...user,
      selectedExam: rawExam,
    };

    const token = await createToken(updatedSafeUser);
    const dashboardPath = getExamDashboardPath(rawExam);
    const response = NextResponse.json(
      {
        success: true,
        user: updatedSafeUser,
        selectedExam: rawExam,
        dashboardPath,
      },
      { status: 200 }
    );
    setAuthCookie(response, token);
    return response;
  } catch (err: any) {
    console.error('Failed to select exam:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to save examination selection' },
      { status: 500 }
    );
  }
}
