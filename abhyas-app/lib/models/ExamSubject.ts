import mongoose from 'mongoose';

const SyllabusTopicSchema = new mongoose.Schema({
  title: { type: String, required: true },
  subtopics: [{ type: String }],
  weightageHint: { type: String },
}, { _id: false });

const StudyMaterialSchema = new mongoose.Schema({
  id: { type: String, required: true },
  title: { type: String, required: true },
  type: { type: String, enum: ['notes', 'formula', 'reference', 'checklist'], required: true },
  summary: { type: String, required: true },
  content: { type: String, required: true },
}, { _id: false });

const ExamSubjectSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  examCode: { type: String, enum: ['TRE', 'GATE', 'SEBI', 'RBI'], required: true, index: true },
  code: { type: String, required: true },
  name: { type: String, required: true },
  shortName: { type: String },
  slug: { type: String, required: true },
  icon: { type: String, default: '📘' },
  color: { type: String, default: '#3b82f6' },
  order: { type: Number, default: 0 },
  targetDailyCount: { type: Number, default: 0 },
  targetNatCount: { type: Number, default: 0 },
  description: { type: String },
  syllabusTopics: [SyllabusTopicSchema],
  studyMaterials: [StudyMaterialSchema],
});

ExamSubjectSchema.index({ examCode: 1, code: 1 }, { unique: true });
ExamSubjectSchema.index({ examCode: 1, slug: 1 }, { unique: true });

export const ExamSubject =
  mongoose.models.ExamSubject ||
  mongoose.model('ExamSubject', ExamSubjectSchema);
