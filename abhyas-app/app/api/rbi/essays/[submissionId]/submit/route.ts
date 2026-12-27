import { NextRequest, NextResponse } from 'next/server';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { RbiEssaySubmission } from '@/lib/models/RbiEssaySubmission';
import { countWords, evaluateRbiEssay } from '@/lib/services/rbi-essay-evaluator';

export const dynamic = 'force-dynamic';
export const maxDuration = 180;

export async function POST(
  request: NextRequest,
  { params }: { params: { submissionId: string } }
) {
  try {
    const guard = await requireExamApiAccess(request, 'RBI');
    if (guard.response) return guard.response;
    const user = guard.user;

    let body: any = {};
    try { body = await request.json(); } catch { body = {}; }
    const incoming: Record<string, string> = body?.responses || {};

    await connectToDatabase();
    const doc = await RbiEssaySubmission.findOne({ id: params.submissionId, userId: user.id, examCode: 'RBI' });
    if (!doc) return NextResponse.json({ error: 'Essay session not found' }, { status: 404 });
    if (doc.status === 'EVALUATED') {
      return NextResponse.json({ submission: doc });
    }

    for (const task of doc.tasks) {
      const k = String(task.taskIndex);
      if (typeof incoming[k] === 'string') {
        task.responseText = incoming[k].slice(0, 12000);
        task.wordCount = countWords(task.responseText);
      }
    }

    const nowIso = new Date().toISOString();
    doc.status = 'EVALUATING';
    doc.submittedAt = doc.submittedAt || nowIso;
    await doc.save();

    let totalScore = 0;
    let grammarSum = 0;
    let grammarCount = 0;

    try {
      for (const task of doc.tasks) {
        const evaluation = await evaluateRbiEssay({
          domain: task.domain,
          title: task.title,
          promptText: task.promptText,
          responseText: task.responseText || '',
          maxMarks: task.maxMarks || 15,
          minWords: task.minWords || 200,
          maxWords: task.maxWords || 450,
        });
        (task as any).evaluation = evaluation;
        totalScore += evaluation.score;
        const gParam = evaluation.parameters.find((p) => p.key === 'grammar');
        if (gParam) {
          grammarSum += gParam.scoreOutOf10;
          grammarCount++;
        }
      }

      doc.totalScore = Math.round(totalScore * 100) / 100;
      doc.percentage = doc.totalMaxMarks > 0 ? Math.round((doc.totalScore / doc.totalMaxMarks) * 100) : 0;
      doc.avgGrammarScore = grammarCount > 0 ? Math.round((grammarSum / grammarCount) * 10) / 10 : 0;
      doc.status = 'EVALUATED';
      doc.evaluatedAt = new Date().toISOString();
      doc.evaluationError = null;
      await doc.save();

      return NextResponse.json({ success: true, submission: doc });
    } catch (evalErr: any) {
      doc.status = 'EVALUATION_FAILED';
      doc.evaluationError = evalErr?.message || 'AI evaluation failed';
      await doc.save();
      return NextResponse.json({ error: doc.evaluationError }, { status: 500 });
    }
  } catch (err: any) {
    console.error('RBI essay submit error:', err);
    return NextResponse.json({ error: err.message || 'Essay submission failed' }, { status: 500 });
  }
}
