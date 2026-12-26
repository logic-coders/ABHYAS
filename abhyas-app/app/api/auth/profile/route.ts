import { NextRequest, NextResponse } from 'next/server';
import { getFreshAuthenticatedUser } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { User } from '@/lib/models/User';
import { createToken, setAuthCookie } from '@/lib/utils/auth';
import { SafeUser } from '@/lib/types';

export const dynamic = 'force-dynamic';

/**
 * PATCH /api/auth/profile
 * Allows an authenticated candidate (or admin) to update their display name only.
 * Re-issues the JWT session cookie so all server & client views reflect the new name immediately.
 */
export async function PATCH(request: NextRequest) {
  try {
    const user = await getFreshAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized. Please sign in.' }, { status: 401 });
    }

    let body: any = {};
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }

    const rawName = typeof body?.name === 'string' ? body.name : '';
    const cleanName = rawName.replace(/\s+/g, ' ').trim();

    if (cleanName.length < 2) {
      return NextResponse.json(
        { error: 'Name must be at least 2 characters long.' },
        { status: 400 }
      );
    }

    if (cleanName.length > 60) {
      return NextResponse.json(
        { error: 'Name must be 60 characters or fewer.' },
        { status: 400 }
      );
    }

    await connectToDatabase();
    await User.updateOne({ id: user.id }, { $set: { name: cleanName } });

    const updatedSafeUser: SafeUser = {
      ...user,
      name: cleanName,
    };

    const token = await createToken(updatedSafeUser);
    const response = NextResponse.json(
      { success: true, user: updatedSafeUser },
      { status: 200 }
    );
    setAuthCookie(response, token);
    return response;
  } catch (err: any) {
    console.error('Failed to update profile name:', err);
    return NextResponse.json(
      { error: err.message || 'Failed to update name' },
      { status: 500 }
    );
  }
}
