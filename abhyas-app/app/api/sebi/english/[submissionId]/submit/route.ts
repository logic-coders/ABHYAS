import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { SebiDescriptiveSubmission } from '@/lib/models/SebiDescriptiveSubmission';
import {
  countSebiWords,
  evaluateSebiComprehension,
  evaluateSebiEssay,
  evaluateSebiPrecis,
} from '@/lib/services/sebi-english-evaluator';

export const dynamic = 'force-dynamic';
export const maxDuration = 240;

/**
 * POST /api/sebi/english/[submissionId]/submit
 * Finalizes & evaluates Essay, Précis, and/or Comprehension tasks in parallel.
 * Stores recurringWeaknesses for adaptive dashboard tracking.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { submissionId: string } }
) {
  try {
    const guard = await requireExamApiAccess(request, 'SEBI');
    if (guard.response) return guard.response;
    const user = guard.user;
    const { submissionId } = params;

    let body: any = {};
    try { body = await request.json(); } catch { body = {}; }

    await connectToDatabase();
    const doc = (await SebiDescriptiveSubmission.findOne({
      id: submissionId,
      userId: user.id,
      examCode: 'SEBI',
    })) as any;
    if (!doc) return NextResponse.json({ error: 'Submission not found' }, { status: 404 });
    if (doc.status === 'EVALUATED') {
      return NextResponse.json({ success: true, alreadyEvaluated: true, totalScore: doc.totalScore, totalMaxMarks: doc.totalMaxMarks });
    }

    // Apply latest incoming edits before evaluating
    if (Array.isArray(body?.tasks)) {
      for (const patch of body.tasks) {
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
    }

    const nowIso = new Date().toISOString();
    doc.status = 'EVALUATING';
    doc.submittedAt = nowIso;
    doc.markModified('tasks');
    await doc.save();

    let totalScore = 0;
    let essayScore: number | null = null;
    let precisScore: number | null = null;
    let comprehensionScore: number | null = null;
    const grammarList: number[] = [];
    const weaknesses = new Set<string>();

    try {
      await Promise.all(
        doc.tasks.map(async (t: any) => {
          if (t.taskType === 'essay') {
            const ev = await evaluateSebiEssay({
              domain: t.domain || 'SEBI and Capital Market Regulation',
              title: t.title,
              promptText: t.promptText,
              responseText: t.responseText || '',
              maxMarks: t.maxMarks,
              minWords: t.targetMinWords || 260,
              maxWords: t.targetMaxWords || 420,
              guidedStep: doc.guidedStep,
            });
            t.evaluation = ev;
            t.modelAnswer = ev.modelEssay || t.modelAnswer;
            essayScore = ev.score;
            totalScore += ev.score;
            const gParam = ev.parameters.find((p) => p.key === 'grammar');
            if (gParam) grammarList.push(gParam.scoreOutOf10);
            (ev.weaknessTags || []).forEach((w) => weaknesses.add(w));
          } else if (t.taskType === 'precis') {
            const ev = await evaluateSebiPrecis({
              title: t.title,
              passageText: t.passageText,
              responseText: t.responseText || '',
              titleInput: t.titleInput || '',
              maxMarks: t.maxMarks,
              targetMinWords: t.targetMinWords || 80,
              targetMaxWords: t.targetMaxWords || 105,
              modelTitle: t.modelTitle || t.title,
              modelPrecis: t.modelAnswer || '',
            });
            t.evaluation = ev;
            precisScore = ev.score;
            totalScore += ev.score;
            const gParam = ev.parameters.find((p) => p.key === 'grammar');
            if (gParam) grammarList.push(gParam.scoreOutOf10);
            (ev.weaknessTags || []).forEach((w) => weaknesses.add(w));
          } else if (t.taskType === 'comprehension') {
            const ev = await evaluateSebiComprehension({
              passageText: t.passageText,
              mcqQuestions: t.mcqQuestions || [],
              subQuestions: t.subQuestions || [],
              maxMarks: t.maxMarks,
            });
            t.evaluation = ev;
            comprehensionScore = ev.score;
            totalScore += ev.score;
            (ev.weaknessTags || []).forEach((w) => weaknesses.add(w));
          }
        })
      );

      totalScore = Math.round(totalScore * 100) / 100;
      const pct = doc.totalMaxMarks > 0 ? Math.round((totalScore / doc.totalMaxMarks) * 100) : 0;
      const grammarAvg =
        grammarList.length > 0
          ? Math.round((grammarList.reduce((a, b) => a + b, 0) / grammarList.length) * 10) / 10
          : null;

      doc.status = 'EVALUATED';
      doc.totalScore = totalScore;
      doc.percentage = pct;
      doc.essayScore = essayScore;
      doc.precisScore = precisScore;
      doc.comprehensionScore = comprehensionScore;
      doc.grammarScoreOutOf10 = grammarAvg;
      doc.recurringWeaknesses = Array.from(weaknesses).slice(0, 8);
      doc.evaluatedAt = new Date().toISOString();
      doc.evaluationError = null;
      doc.markModified('tasks');
      await doc.save();

      return NextResponse.json({
        success: true,
        status: 'EVALUATED',
        totalScore,
        totalMaxMarks: doc.totalMaxMarks,
        percentage: pct,
        essayScore,
        precisScore,
        comprehensionScore,
        grammarScoreOutOf10: grammarAvg,
        recurringWeaknesses: doc.recurringWeaknesses,
      });
    } catch (evalErr: any) {
      doc.status = 'EVALUATION_FAILED';
      doc.evaluationError = String(evalErr?.message || evalErr).slice(0, 280);
      await doc.save();
      return NextResponse.json({ error: `Evaluation failed: ${doc.evaluationError}` }, { status: 500 });
    }
  } catch (err: any) {
    console.error('SEBI english submit error:', err);
    return NextResponse.json({ error: err.message || 'Submit failed' }, { status: 500 });
  }
}
