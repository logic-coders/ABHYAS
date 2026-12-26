import mongoose from 'mongoose';

const ScheduledRunSchema = new mongoose.Schema({
  executionId: { type: String, required: true, unique: true, index: true },
  scheduleName: { type: String, required: true },
  examCode: { type: String, enum: ['TRE', 'GATE', 'SEBI', 'RBI'], required: true, index: true },
  paperCode: { type: String, default: 'DEFAULT', index: true },
  quizDate: { type: String, required: true, index: true }, // YYYY-MM-DD (IST)
  status: {
    type: String,
    enum: ['RUNNING', 'SKIPPED_PUBLISHED', 'PUBLISHED', 'FAILED'],
    required: true,
    default: 'RUNNING',
  },
  scheduledAt: { type: String, required: true },
  startedAt: { type: String, required: true },
  finishedAt: { type: String, default: null },
  totalQuestions: { type: Number, default: 0 },
  error: { type: String, default: null },
});

ScheduledRunSchema.index({ examCode: 1, startedAt: -1 });

export const ScheduledRun =
  mongoose.models.ScheduledRun ||
  mongoose.model('ScheduledRun', ScheduledRunSchema);
