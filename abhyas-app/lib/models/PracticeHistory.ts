import mongoose from 'mongoose';

const PracticeHistorySchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  examCode: { type: String, enum: ['TRE', 'GATE', 'SEBI', 'RBI'], required: true, index: true },
  paperCode: { type: String, default: 'DEFAULT', index: true },
  questionId: { type: String, required: true, index: true },
  subjectCode: { type: String, required: true, index: true },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard', 'advanced'], required: true },
  questionType: { type: String, enum: ['MCQ', 'NAT', 'CODING'], required: true },
  selectedAnswer: { type: String, required: true },
  correctAnswer: { type: String, required: true },
  isCorrect: { type: Boolean, required: true },
  marksAwarded: { type: Number, default: 0 },
  maxMarks: { type: Number, default: 1 },
  language: { type: String, default: '' },
  evaluationJson: { type: mongoose.Schema.Types.Mixed, default: null },
  source: {
    type: String,
    enum: ['practice_mode', 'incorrect_review', 'bookmark_review', 'daily_history'],
    default: 'practice_mode',
  },
  practicedAt: { type: String, required: true },
});

PracticeHistorySchema.index({ userId: 1, examCode: 1, practicedAt: -1 });
PracticeHistorySchema.index({ userId: 1, examCode: 1, subjectCode: 1 });
PracticeHistorySchema.index({ userId: 1, examCode: 1, questionId: 1 });

export const PracticeHistory =
  mongoose.models.PracticeHistory ||
  mongoose.model('PracticeHistory', PracticeHistorySchema);
