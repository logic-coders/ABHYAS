import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { requireExamApiAccess } from '@/lib/utils/exam-guard';
import connectToDatabase from '@/lib/db/mongoose';
import { SebiDescriptiveSubmission } from '@/lib/models/SebiDescriptiveSubmission';
import {
  SEBI_ESSAY_BRIEFS,
  SEBI_GUIDED_EXERCISES,
  SEBI_PRECIS_PASSAGES,
  SEBI_COMP_PASSAGES,
} from '@/lib/data/sebi-english-content';

export const dynamic = 'force-dynamic';

/**
 * POST /api/sebi/english/start
 * Starts an independent Phase II English Descriptive session:
 * - 'full_english_mock': Essay (30M) + Précis (30M) + Comprehension (40M) = 100M / 60m (configurable!)
 * - 'essay' | 'guided_essay' | 'precis' | 'comprehension'
 */
export async function POST(request: NextRequest) {
  try {
    const guard = await requireExamApiAccess(request, 'SEBI');
    if (guard.response) return guard.response;
    const user = guard.user;

    const body = await request.json();
    const mode = String(body?.mode || 'full_english_mock');
    if (!['full_english_mock', 'essay', 'guided_essay', 'precis', 'comprehension'].includes(mode)) {
      return NextResponse.json({ error: 'Invalid English Descriptive mode' }, { status: 400 });
    }

    const pickEssay = () => {
      if (body?.essayBriefId) {
        const hit = SEBI_ESSAY_BRIEFS.find((b) => b.id === body.essayBriefId);
        if (hit) return hit;
      }
      return SEBI_ESSAY_BRIEFS[Math.floor(Math.random() * SEBI_ESSAY_BRIEFS.length)];
    };
    const pickPrecis = () => {
      if (body?.precisId) {
        const hit = SEBI_PRECIS_PASSAGES.find((p) => p.id === body.precisId);
        if (hit) return hit;
      }
      return SEBI_PRECIS_PASSAGES[Math.floor(Math.random() * SEBI_PRECIS_PASSAGES.length)];
    };
    const pickComp = () => {
      if (body?.compId) {
        const hit = SEBI_COMP_PASSAGES.find((c) => c.id === body.compId);
        if (hit) return hit;
      }
      return SEBI_COMP_PASSAGES[Math.floor(Math.random() * SEBI_COMP_PASSAGES.length)];
    };

    const tasks: any[] = [];
    let guidedStep: string | null = null;
    let durationMinutes = Number(body?.durationMinutes) || 60;

    if (mode === 'full_english_mock') {
      const essayMarks = Math.min(60, Math.max(10, Number(body?.essayMarks) || 30));
      const precisMarks = Math.min(60, Math.max(10, Number(body?.precisMarks) || 30));
      const compMarks = Math.min(60, Math.max(10, Number(body?.compMarks) || 40));
      durationMinutes = Math.min(180, Math.max(15, Number(body?.durationMinutes) || 60));

      const e = pickEssay();
      const p = pickPrecis();
      const c = pickComp();

      tasks.push({
        taskIndex: 0,
        taskType: 'essay',
        sourceId: e.id,
        domain: e.domain,
        title: e.title,
        promptText: e.promptText,
        maxMarks: essayMarks,
        targetMinWords: 280,
        targetMaxWords: 420,
        responseText: '',
        wordCount: 0,
      });
      tasks.push({
        taskIndex: 1,
        taskType: 'precis',
        sourceId: p.id,
        domain: p.topicArea,
        title: p.title,
        promptText: `Write a concise third-person précis with an appropriate title in approximately one-third (${p.targetMinWords}–${p.targetMaxWords} words) of the ${p.originalWordCount}-word passage.`,
        passageText: p.passageText,
        maxMarks: precisMarks,
        targetMinWords: p.targetMinWords,
        targetMaxWords: p.targetMaxWords,
        responseText: '',
        titleInput: '',
        wordCount: 0,
        modelTitle: p.modelTitle,
        modelAnswer: p.modelPrecis,
      });
      tasks.push({
        taskIndex: 2,
        taskType: 'comprehension',
        sourceId: c.id,
        domain: c.topicArea,
        title: c.title,
        promptText: 'Answer all passage-based objective and descriptive comprehension questions strictly based on the text.',
        passageText: c.passageText,
        maxMarks: compMarks,
        mcqQuestions: c.mcqs.map((m, idx) => ({
          idx,
          question: m.question,
          options: m.options,
          correctAnswer: m.correctAnswer,
          explanation: m.explanation,
          selectedAnswer: '',
        })),
        subQuestions: c.descriptiveQuestions.map((dq, idx) => ({
          idx,
          question: dq.question,
          skillTag: dq.skillTag,
          marks: dq.marks,
          responseText: '',
          modelPoint: dq.modelPoint,
        })),
      });
    } else if (mode === 'essay') {
      const e = pickEssay();
      durationMinutes = Math.min(90, Math.max(10, Number(body?.durationMinutes) || 25));
      tasks.push({
        taskIndex: 0,
        taskType: 'essay',
        sourceId: e.id,
        domain: e.domain,
        title: e.title,
        promptText: e.promptText,
        maxMarks: Number(body?.essayMarks) || 30,
        targetMinWords: 260,
        targetMaxWords: 450,
        responseText: '',
        wordCount: 0,
      });
    } else if (mode === 'guided_essay') {
      const stepObj = SEBI_GUIDED_EXERCISES.find((g) => g.key === body?.guidedStep) || SEBI_GUIDED_EXERCISES[0];
      guidedStep = stepObj.key;
      const e = pickEssay();
      durationMinutes = Math.min(60, Math.max(5, Number(body?.durationMinutes) || 15));
      tasks.push({
        taskIndex: 0,
        taskType: 'essay',
        sourceId: e.id,
        domain: e.domain,
        title: `${stepObj.title}: ${e.title}`,
        promptText: `${stepObj.instruction}\n\nTopic Prompt: ${e.promptText}`,
        maxMarks: stepObj.maxMarks,
        targetMinWords: stepObj.minWords,
        targetMaxWords: stepObj.maxWords,
        responseText: '',
        wordCount: 0,
      });
    } else if (mode === 'precis') {
      const p = pickPrecis();
      durationMinutes = Math.min(60, Math.max(10, Number(body?.durationMinutes) || 20));
      tasks.push({
        taskIndex: 0,
        taskType: 'precis',
        sourceId: p.id,
        domain: p.topicArea,
        title: p.title,
        promptText: `Write a concise third-person précis with an appropriate title in approximately one-third (${p.targetMinWords}–${p.targetMaxWords} words) of the ${p.originalWordCount}-word passage.`,
        passageText: p.passageText,
        maxMarks: Number(body?.precisMarks) || 30,
        targetMinWords: p.targetMinWords,
        targetMaxWords: p.targetMaxWords,
        responseText: '',
        titleInput: '',
        wordCount: 0,
        modelTitle: p.modelTitle,
        modelAnswer: p.modelPrecis,
      });
    } else if (mode === 'comprehension') {
      const c = pickComp();
      durationMinutes = Math.min(60, Math.max(10, Number(body?.durationMinutes) || 25));
      tasks.push({
        taskIndex: 0,
        taskType: 'comprehension',
        sourceId: c.id,
        domain: c.topicArea,
        title: c.title,
        promptText: 'Read the passage carefully and answer both objective and descriptive comprehension questions.',
        passageText: c.passageText,
        maxMarks: Number(body?.compMarks) || 40,
        mcqQuestions: c.mcqs.map((m, idx) => ({
          idx,
          question: m.question,
          options: m.options,
          correctAnswer: m.correctAnswer,
          explanation: m.explanation,
          selectedAnswer: '',
        })),
        subQuestions: c.descriptiveQuestions.map((dq, idx) => ({
          idx,
          question: dq.question,
          skillTag: dq.skillTag,
          marks: dq.marks,
          responseText: '',
          modelPoint: dq.modelPoint,
        })),
      });
    }

    const totalMaxMarks = tasks.reduce((acc, t) => acc + t.maxMarks, 0);
    const submissionId = uuidv4();
    const now = Date.now();

    await connectToDatabase();
    await SebiDescriptiveSubmission.create({
      id: submissionId,
      userId: user.id,
      examCode: 'SEBI',
      moduleCode: 'SEBI_P2_P1_ENG',
      mode,
      guidedStep,
      status: 'IN_PROGRESS',
      durationMinutes,
      totalMaxMarks,
      tasks,
      startedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + durationMinutes * 60 * 1000).toISOString(),
    });

    return NextResponse.json({
      success: true,
      submissionId,
      mode,
      durationMinutes,
      totalMaxMarks,
      redirectPath: `/sebi/english/${submissionId}`,
    });
  } catch (err: any) {
    console.error('SEBI english start error:', err);
    return NextResponse.json({ error: err.message || 'Failed to start English session' }, { status: 500 });
  }
}
