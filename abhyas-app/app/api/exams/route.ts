import { NextResponse } from 'next/server';
import connectToDatabase from '@/lib/db/mongoose';
import { Exam } from '@/lib/models/Exam';
import { ensureExamsAndGateSubjectsSeeded } from '@/lib/db/exam-seed';

export const dynamic = 'force-dynamic';

/**
 * GET /api/exams
 * Returns all active exam metadata (TRE, GATE, SEBI, RBI).
 */
export async function GET() {
  try {
    await ensureExamsAndGateSubjectsSeeded();
    await connectToDatabase();
    const exams = await Exam.find({ isActive: true }).lean();
    const order = ['TRE', 'GATE', 'SEBI', 'RBI'];
    exams.sort((a: any, b: any) => order.indexOf(a.code) - order.indexOf(b.code));
    return NextResponse.json({ exams });
  } catch (err: any) {
    console.error('Failed to fetch exams:', err);
    return NextResponse.json({ error: err.message || 'Failed to load exams' }, { status: 500 });
  }
}
