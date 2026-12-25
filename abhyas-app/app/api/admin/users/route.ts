import { NextResponse, NextRequest } from 'next/server';
import { getAllUsers, getUserById, updateUserStatus, deleteUser } from '@/lib/db/user-store';
import { toSafeUser, isAdminEmail } from '@/lib/utils/auth';
import { getFreshAuthenticatedUser } from '@/lib/utils/exam-guard';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const user = await getFreshAuthenticatedUser(request);
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const allUsers = await getAllUsers();
    const safeUsers = allUsers
      .map((u) => ({
        ...toSafeUser(u),
        createdAt: u.createdAt,
      }))
      .sort((a, b) => {
        if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      });

    return NextResponse.json(safeUsers, { status: 200 });
  } catch (error) {
    console.error('Failed to fetch users:', error);
    return NextResponse.json({ error: 'Failed to fetch users' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getFreshAuthenticatedUser(request);
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { userId, status } = body;

    if (!userId || !['APPROVED', 'REJECTED'].includes(status)) {
      return NextResponse.json({ error: 'Invalid user ID or status' }, { status: 400 });
    }

    const targetUser = await getUserById(userId);
    if (!targetUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (targetUser.id === user.id || targetUser.role === 'admin' || isAdminEmail(targetUser.email)) {
      return NextResponse.json({ error: 'Admin accounts cannot be blocked.' }, { status: 400 });
    }

    await updateUserStatus(userId, status);

    return NextResponse.json({ success: true, status }, { status: 200 });
  } catch (error) {
    console.error('Failed to update user status:', error);
    return NextResponse.json({ error: 'Failed to update user status' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await getFreshAuthenticatedUser(request);
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
    }

    if (userId === user.id) {
      return NextResponse.json({ error: 'You cannot delete your own admin account.' }, { status: 400 });
    }

    const targetUser = await getUserById(userId);
    if (!targetUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (targetUser.role === 'admin' || isAdminEmail(targetUser.email)) {
      return NextResponse.json({ error: 'Admin accounts cannot be deleted from here.' }, { status: 400 });
    }

    await deleteUser(userId);

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: any) {
    console.error('Failed to delete user:', error);
    return NextResponse.json({ error: error.message || 'Failed to delete user' }, { status: 500 });
  }
}
