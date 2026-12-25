import connectToDatabase from '@/lib/db/mongoose';
import { Exam } from '@/lib/models/Exam';
import { ExamSubject } from '@/lib/models/ExamSubject';
import { EXAM_CODES, EXAM_META, GATE_CS_SUBJECTS } from '@/lib/types';

let seededOnce = false;

/**
 * Idempotently seeds Exam metadata for all 4 examinations (TRE, GATE, SEBI, RBI)
 * and all 11 official GATE CS/IT ExamSubject records (with syllabus + study materials).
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
      { upsert: true, new: true }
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
      { upsert: true, new: true }
    );
  }

  seededOnce = true;
}
