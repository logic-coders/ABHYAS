import mongoose from 'mongoose';

const DailyQuizSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  examCode: { type: String, enum: ['TRE', 'GATE', 'SEBI', 'RBI'], required: true, index: true },
  paperCode: { type: String, default: 'DEFAULT', index: true }, // 'DEFAULT' | 'SEBI_P1_P2' | 'SEBI_P2_P2'
  quizDate: { type: String, required: true }, // YYYY-MM-DD (IST)
  title: { type: String, required: true },
  description: { type: String, default: '' },
  totalQuestions: { type: Number, required: true },
  durationMinutes: { type: Number, required: true },
  dayType: { type: String, default: null }, // e.g. 'MUSIC' | 'GENERAL' for TRE alternate-day quizzes
  curriculumMeta: {
    stage: { type: Number },
    stageName: { type: String },
    weekNumber: { type: Number },
    dayNumber: { type: Number },
    focusSummary: { type: String },
  },
  status: {
    type: String,
    enum: ['GENERATING', 'PUBLISHED', 'FAILED'],
    required: true,
    default: 'GENERATING',
    index: true,
  },
  failureReason: { type: String, default: null },
  progressValidated: { type: Number, default: 0 },
  progressTarget: { type: Number, default: 80 },
  lockOwner: { type: String, default: null },
  lockedAt: { type: String, default: null },
  generatedAt: { type: String, default: null },
  publishedAt: { type: String, default: null },
  generationStats: {
    bySubject: { type: Map, of: Number },
    byDifficulty: { type: Map, of: Number },
    byType: { type: Map, of: Number },
    duplicatesRejected: { type: Number, default: 0 },
    invalidRejected: { type: Number, default: 0 },
    replacementsGenerated: { type: Number, default: 0 },
    embeddingDedupActive: { type: Boolean, default: false },
    twoPassVerifiedCount: { type: Number, default: 0 },
    pass2FixesApplied: { type: Number, default: 0 },
    provider: { type: String },
  },
  createdAt: { type: String, required: true },
});

DailyQuizSchema.index({ examCode: 1, paperCode: 1, quizDate: 1 }, { unique: true });

export const DailyQuiz =
  mongoose.models.DailyQuiz ||
  mongoose.model('DailyQuiz', DailyQuizSchema);
