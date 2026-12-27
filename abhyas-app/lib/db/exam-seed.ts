import connectToDatabase from '@/lib/db/mongoose';
import { Exam } from '@/lib/models/Exam';
import { ExamSubject } from '@/lib/models/ExamSubject';
import { EXAM_CODES, EXAM_META, GATE_CS_SUBJECTS, TRE_SUBJECTS, SEBI_ALL_SUBJECTS } from '@/lib/types';
import { RBI_SUBJECTS } from '@/lib/types/rbi';

let seededOnce = false;

/**
 * Idempotently seeds Exam metadata for all 4 examinations (TRE, GATE, SEBI, RBI),
 * GATE CS/IT (11), TRE (8), and SEBI Grade A IT Paper 2 (9 Phase I + 4 Phase II) ExamSubject records.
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

  for (const subj of SEBI_ALL_SUBJECTS) {
    const phasePrefix = subj.paperCode === 'SEBI_P1_P2' ? 'P1' : 'P2';
    const uniqueCode = `${phasePrefix}_${subj.code}`;
    await ExamSubject.findOneAndUpdate(
      { examCode: 'SEBI', code: uniqueCode },
      {
        $set: {
          id: `SEBI-${uniqueCode}`,
          examCode: 'SEBI',
          code: uniqueCode,
          name: `${phasePrefix === 'P1' ? 'Phase I' : 'Phase II'} • ${subj.name}`,
          shortName: subj.shortName,
          slug: `${phasePrefix.toLowerCase()}-${subj.code.toLowerCase()}`,
          icon: subj.icon,
          color: subj.color,
          order: subj.paperCode === 'SEBI_P1_P2' ? subj.order : 100 + subj.order,
          targetDailyCount: subj.weightPercent,
          targetNatCount: 0,
          description: subj.description,
          syllabusTopics: subj.topics.map((t) => ({ title: t, subtopics: [] })),
          studyMaterials: [],
        },
      },
      { upsert: true, returnDocument: 'after' }
    );
  }

  for (const subj of RBI_SUBJECTS) {
    await ExamSubject.findOneAndUpdate(
      { examCode: 'RBI', code: subj.code },
      {
        $set: {
          id: `RBI-${subj.code}`,
          examCode: 'RBI',
          code: subj.code,
          name: subj.name,
          shortName: subj.shortName,
          slug: subj.code.toLowerCase(),
          icon: subj.icon,
          color: subj.color,
          order: subj.order,
          targetDailyCount: subj.fullMockCount,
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
