import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { RbiEssaySubmission } from '@/lib/models/RbiEssaySubmission';
import { RBI_ESSAY_PROMPTS, RbiEssayPrompt } from '@/lib/data/rbi-essay-content';
import { RBI_PRACTICE_CONFIG } from '@/lib/types/rbi';

export const dynamic = 'force-dynamic';

/**
 * POST /api/rbi/essays/start
 * Starts a single essay practice, a 7-day writing routine task, OR a 2-essay 30-mark timed mock.
 * Automatically picks non-repeating prompts from DISTINCT topic domains!
 */
export async function POST(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'RBI');
    if (guard.response) return guard.response;
    const user = guard.user;

    const body = await request.json();
    const mode =
      body?.mode === 'single_practice' || body?.mode === 'daily_routine'
        ? body.mode
        : 'timed_mock_2_essay';
    const routineDay = body?.routineDay ? Number(body.routineDay) : null;
    const durationMinutes = Math.max(
      10,
      Math.min(120, Number(body?.durationMinutes) || RBI_PRACTICE_CONFIG.paper2.defaultDurationMinutes)
    );
    const totalMaxMarks = Math.max(
      10,
      Math.min(100, Number(body?.totalMaxMarks) || (mode === 'timed_mock_2_essay' ? 30 : 15))
    );
    const requestedPromptId = typeof body?.promptId === 'string' ? body.promptId : '';

    await connectToDatabase();
    const prior = (await RbiEssaySubmission.find({ userId: user.id, examCode: 'RBI' })
      .select('tasks.promptId tasks.domain')
      .lean()) as any[];
    const usedIds = new Set<string>();
    const recentDomains = new Set<string>();
    for (const s of prior.slice(0, 6)) {
      for (const t of s.tasks || []) {
        usedIds.add(t.promptId);
        recentDomains.add(t.domain);
      }
    }

    const pickUnused = (count: number): RbiEssayPrompt[] => {
      const fresh = RBI_ESSAY_PROMPTS.filter((p) => !usedIds.has(p.id) && !recentDomains.has(p.domain));
      const pool = fresh.length >= count ? fresh : RBI_ESSAY_PROMPTS.filter((p) => !usedIds.has(p.id));
      const source = pool.length >= count ? [...pool] : [...RBI_ESSAY_PROMPTS];
      for (let i = source.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [source[i], source[j]] = [source[j], source[i]];
      }
      const picked: RbiEssayPrompt[] = [];
      const pickedDomains = new Set<string>();
      for (const p of source) {
        if (picked.length >= count) break;
        if (!pickedDomains.has(p.domain)) {
          picked.push(p);
          pickedDomains.add(p.domain);
        }
      }
      return picked;
    };

    let chosen: RbiEssayPrompt[] = [];
    if (requestedPromptId) {
      const explicit = RBI_ESSAY_PROMPTS.find((p) => p.id === requestedPromptId);
      if (explicit) chosen.push(explicit);
    }
    const targetCount = mode === 'timed_mock_2_essay' ? 2 : 1;
    if (chosen.length < targetCount) {
      const extras = pickUnused(targetCount * 2).filter(
        (p) => !chosen.some((c) => c.domain === p.domain || c.id === p.id)
      );
      while (chosen.length < targetCount && extras.length > 0) {
        chosen.push(extras.shift()!);
      }
    }

    const marksPerTask = Math.round((totalMaxMarks / chosen.length) * 100) / 100;
    const now = Date.now();
    const id = uuidv4();

    await RbiEssaySubmission.create({
      id,
      userId: user.id,
      examCode: 'RBI',
      paperCode: 'RBI_P2_DESC',
      mode,
      routineDay,
      rewriteOfId: typeof body?.rewriteOfId === 'string' ? body.rewriteOfId : null,
      status: 'IN_PROGRESS',
      durationMinutes,
      totalMaxMarks,
      startedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + durationMinutes * 60 * 1000).toISOString(),
      tasks: chosen.map((p, idx) => ({
        taskIndex: idx + 1,
        promptId: p.id,
        domain: p.domain,
        title: p.title,
        promptText: p.promptText,
        maxMarks: marksPerTask,
        minWords: RBI_PRACTICE_CONFIG.paper2.defaultMinWords,
        maxWords: RBI_PRACTICE_CONFIG.paper2.defaultMaxWords,
        responseText: '',
        wordCount: 0,
      })),
    });

    return NextResponse.json({ submissionId: id }, { status: 201 });
  } catch (err: any) {
    console.error('RBI essays start error:', err);
    return NextResponse.json({ error: err.message || 'Failed to start essay session' }, { status: 500 });
  }
}
