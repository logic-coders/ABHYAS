import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { RbiCurrentAffair } from '@/lib/models/RbiCurrentAffair';
import { RBI_GA_NOTES, VERIFIED_RBI_CURRENT_AFFAIRS } from '@/lib/data/rbi-ga-content';

export const dynamic = 'force-dynamic';

let caSeeded = false;
async function ensureVerifiedCaSeeded() {
  if (caSeeded) return;
  await connectToDatabase();
  const now = new Date().toISOString();
  for (const item of VERIFIED_RBI_CURRENT_AFFAIRS) {
    await RbiCurrentAffair.findOneAndUpdate(
      { id: item.id },
      {
        $set: { ...item, examCode: 'RBI', verified: true },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true }
    );
  }
  caSeeded = true;
}

export async function GET(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'RBI');
    if (guard.response) return guard.response;

    await ensureVerifiedCaSeeded();
    const { searchParams } = new URL(request.url);
    const month = searchParams.get('month') || '';
    const category = searchParams.get('category') || '';

    const query: Record<string, any> = { examCode: 'RBI', verified: true };
    if (month && month !== 'ALL') query.monthKey = month;
    if (category && category !== 'ALL') query.category = category;

    const items = await RbiCurrentAffair.find(query).sort({ isHistoricalFact: 1, date: -1 }).lean();
    const months = await RbiCurrentAffair.distinct('monthKey', { examCode: 'RBI' });

    return NextResponse.json({
      items,
      months: (months as string[]).sort().reverse(),
      notes: RBI_GA_NOTES,
      disclaimer:
        'Only verified, source-labelled current affairs and RBI policy statements (e.g. rbi.org.in MPC Dec 2–4, 2026) are included. Historical static anchors are clearly tagged separately.',
    });
  } catch (err: any) {
    console.error('RBI current affairs GET error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load current affairs' }, { status: 500 });
  }
}
