import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { SebiDescriptiveSubmission } from '@/lib/models/SebiDescriptiveSubmission';
import { countSebiWords } from '@/lib/services/sebi-english-evaluator';

export const dynamic = 'force-dynamic';

/**
 * GET /api/sebi/english/[submissionId]
 * Strictly strips modelAnswer, modelTitle, mcq.correctAnswer, mcq.explanation, and subQuestions.modelPoint
 * while status === 'IN_PROGRESS'!
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { submissionId: string } }
) {
  try {
    const guard = await requireExamApiAccess(request, 'SEBI');
    if (guard.response) return guard.response;
    const user = guard.user;
    const { submissionId } = params;

    await connectToDatabase();
    const doc = (await SebiDescriptiveSubmission.findOne({
      id: submissionId,
      userId: user.id,
      examCode: 'SEBI',
    }).lean()) as any;
    if (!doc) return NextResponse.json({ error: 'Submission not found' }, { status: 404 });

    const isActive = doc.status === 'IN_PROGRESS';
    const sanitizedTasks = (doc.tasks || []).map((t: any) => ({
      taskIndex: t.taskIndex,
      taskType: t.taskType,
      sourceId: t.sourceId,
      domain: t.domain,
      title: t.title,
      promptText: t.promptText,
      passageText: t.passageText || '',
      maxMarks: t.maxMarks,
      targetMinWords: t.targetMinWords || 0,
      targetMaxWords: t.targetMaxWords || 0,
      responseText: t.responseText || '',
      titleInput: t.titleInput || '',
      wordCount: t.wordCount || 0,
      mcqQuestions: (t.mcqQuestions || []).map((m: any) =>
        isActive
          ? { idx: m.idx, question: m.question, options: m.options, selectedAnswer: m.selectedAnswer || '' }
          : m
      ),
      subQuestions: (t.subQuestions || []).map((sq: any) =>
        isActive
          ? { idx: sq.idx, question: sq.question, skillTag: sq.skillTag, marks: sq.marks, responseText: sq.responseText || '' }
          : sq
      ),
      modelAnswer: isActive ? undefined : t.modelAnswer,
      modelTitle: isActive ? undefined : t.modelTitle,
      evaluation: isActive ? null : t.evaluation,
    }));

    return NextResponse.json({
      id: doc.id,
      mode: doc.mode,
      guidedStep: doc.guidedStep,
      status: doc.status,
      durationMinutes: doc.durationMinutes,
      totalMaxMarks: doc.totalMaxMarks,
      totalScore: doc.totalScore,
      percentage: doc.percentage,
      essayScore: doc.essayScore,
      precisScore: doc.precisScore,
      comprehensionScore: doc.comprehensionScore,
      grammarScoreOutOf10: doc.grammarScoreOutOf10,
      recurringWeaknesses: doc.recurringWeaknesses || [],
      startedAt: doc.startedAt,
      expiresAt: doc.expiresAt,
      serverNow: new Date().toISOString(),
      submittedAt: doc.submittedAt,
      evaluatedAt: doc.evaluatedAt,
      lastSavedAt: doc.lastSavedAt,
      evaluationError: doc.evaluationError || null,
      tasks: sanitizedTasks,
    });
  } catch (err: any) {
    console.error('SEBI english GET submission error:', err);
    return NextResponse.json({ error: err.message || 'Failed to load submission' }, { status: 500 });
  }
}

/**
 * PATCH /api/sebi/english/[submissionId]
 * Autosaves essay/precis/comprehension responses while IN_PROGRESS.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: { submissionId: string } }
) {
  try {
    const guard = await requireExamApiAccess(request, 'SEBI');
    if (guard.response) return guard.response;
    const user = guard.user;
    const { submissionId } = params;
    const body = await request.json();

    await connectToDatabase();
    const doc = (await SebiDescriptiveSubmission.findOne({
      id: submissionId,
      userId: user.id,
      examCode: 'SEBI',
    })) as any;
    if (!doc) return NextResponse.json({ error: 'Submission not found' }, { status: 404 });
    if (doc.status !== 'IN_PROGRESS') {
      return NextResponse.json({ error: 'Submission already finalized', status: doc.status }, { status: 409 });
    }

    const incomingTasks = Array.isArray(body?.tasks) ? body.tasks : [];
    for (const patch of incomingTasks) {
      const idx = Number(patch?.taskIndex);
      const target = doc.tasks.find((t: any) => t.taskIndex === idx);
      if (!target) continue;
      if (typeof patch?.responseText === 'string') {
        target.responseText = patch.responseText.slice(0, 15000);
        target.wordCount = countSebiWords(target.responseText);
      }
      if (typeof patch?.titleInput === 'string') {
        target.titleInput = patch.titleInput.slice(0, 180);
      }
      if (Array.isArray(patch?.mcqAnswers)) {
        for (const ma of patch.mcqAnswers) {
          const mcq = target.mcqQuestions.find((m: any) => m.idx === Number(ma?.idx));
          if (mcq) mcq.selectedAnswer = String(ma?.selectedAnswer || '').toUpperCase().slice(0, 1);
        }
      }
      if (Array.isArray(patch?.subAnswers)) {
        for (const sa of patch.subAnswers) {
          const sq = target.subQuestions.find((s: any) => s.idx === Number(sa?.idx));
          if (sq && typeof sa?.responseText === 'string') {
            sq.responseText = sa.responseText.slice(0, 3000);
          }
        }
      }
    }

    doc.lastSavedAt = new Date().toISOString();
    doc.markModified('tasks');
    await doc.save();

    return NextResponse.json({ success: true, savedAt: doc.lastSavedAt });
  } catch (err: any) {
    console.error('SEBI english autosave error:', err);
    return NextResponse.json({ error: err.message || 'Autosave failed' }, { status: 500 });
  }
}
