import connectToDatabase from '@/lib/db/mongoose';
import { Exam } from '@/lib/models/Exam';
import { ExamSubject } from '@/lib/models/ExamSubject';
import { EXAM_CODES, EXAM_META, GATE_CS_SUBJECTS, TRE_SUBJECTS } from '@/lib/types';

let seededOnce = false;

/**
 * Idempotently seeds Exam metadata for all 4 examinations (TRE, GATE, SEBI, RBI),
 * all 11 official GATE CS/IT ExamSubject records, and all 8 TRE ExamSubject records.
 */
export async function ensureExamsAndGateSubjectsSeeded(): Promise<void> {
  if (seededOnce) return;
  await connectToDatabase();

  for (const code of EXAM_CODES) {
    const meta = EXAM_META[code];
    await Exam.findOneAndUpdate(
      { code },
      {
        $set: {
          code: meta.code,
          name: meta.name,
          fullName: meta.fullName,
          tagline: meta.tagline,
          description: meta.description,
          icon: meta.icon,
          accentColor: meta.accentColor,
          status: meta.status,
          dashboardPath: meta.dashboardPath,
          dailyQuizConfig: meta.dailyQuizConfig,
          isActive: true,
        },
      },
      { upsert: true, returnDocument: 'after' }
    );
  }

  for (const subj of GATE_CS_SUBJECTS) {
    await ExamSubject.findOneAndUpdate(
      { examCode: 'GATE', code: subj.code },
      {
        $set: {
          id: `GATE-${subj.code}`,
          examCode: 'GATE',
          code: subj.code,
          name: subj.name,
          shortName: subj.shortName,
          slug: subj.slug,
          icon: subj.icon,
          color: subj.color,
          order: subj.order,
          targetDailyCount: subj.targetDailyCount,
          targetNatCount: subj.targetNatCount,
          description: subj.description,
          syllabusTopics: subj.syllabusTopics,
          studyMaterials: subj.studyMaterials,
        },
      },
      { upsert: true, returnDocument: 'after' }
    );
  }

  for (const subj of TRE_SUBJECTS) {
    await ExamSubject.findOneAndUpdate(
      { examCode: 'TRE', code: subj.code },
      {
        $set: {
          id: `TRE-${subj.code}`,
          examCode: 'TRE',
          code: subj.code,
          name: subj.name,
          shortName: subj.shortName,
          slug: subj.code.toLowerCase().replace(/_/g, '-'),
          icon: subj.icon,
          color: subj.color,
          order: subj.order,
          targetDailyCount: subj.code === 'MUSIC' ? 80 : subj.generalDayCount,
          targetNatCount: 0,
          description: subj.description,
          syllabusTopics: subj.topics.map((t) => ({ title: t, subtopics: [] })),
          studyMaterials: [],
        },
      },
      { upsert: true, returnDocument: 'after' }
    );
  }

  seededOnce = true;
}
