import { NextRequest, NextResponse } from 'next/server';
import { getFreshAuthenticatedUser } from '@/lib/utils/exam-guard';

/**
 * GET /api/auth/me
 * Returns the currently authenticated user freshly loaded from DB, or 401.
 * Used by the client to hydrate auth state and active exam selection.
 */
export async function GET(request: NextRequest) {
  const user = await getFreshAuthenticatedUser(request);

  if (!user) {
    return NextResponse.json(
      { error: 'Not authenticated' },
      { status: 401 }
    );
  }

  return NextResponse.json({ user });
}
