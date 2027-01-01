import mongoose from 'mongoose';

const QuizAnswerSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  attemptId: { type: String, required: true, index: true },
  userId: { type: String, required: true, index: true },
  examCode: { type: String, enum: ['TRE', 'GATE', 'SEBI', 'RBI'], required: true, index: true },
  paperCode: { type: String, default: 'DEFAULT', index: true },
  dailyQuizId: { type: String, required: true, index: true },
  quizDate: { type: String, required: true },
  questionId: { type: String, required: true, index: true },
  questionNumber: { type: Number, required: true },
  subjectCode: { type: String, required: true, index: true },
  difficulty: { type: String, enum: ['easy', 'medium', 'hard', 'advanced'], required: true },
  questionType: { type: String, enum: ['MCQ', 'NAT', 'CODING'], required: true },
  selectedAnswer: { type: String, default: '' },
  correctAnswer: { type: String, required: true },
  marksAwarded: { type: Number, default: 0 },
  maxMarks: { type: Number, default: 1 },
  language: { type: String, default: '' },
  countedInTier: { type: Boolean, default: true },
  evaluationJson: { type: mongoose.Schema.Types.Mixed, default: null },
  isCorrect: { type: Boolean, required: true, default: false },
  isAttempted: { type: Boolean, required: true, default: false },
  isMarkedForReview: { type: Boolean, default: false },
  answeredAt: { type: String, required: true },
});

QuizAnswerSchema.index({ attemptId: 1, questionId: 1 }, { unique: true });
QuizAnswerSchema.index({ userId: 1, examCode: 1, isAttempted: 1, isCorrect: 1 });
QuizAnswerSchema.index({ userId: 1, examCode: 1, subjectCode: 1 });
QuizAnswerSchema.index({ userId: 1, examCode: 1, questionId: 1, answeredAt: -1 });

export const QuizAnswer =
  mongoose.models.QuizAnswer ||
  mongoose.model('QuizAnswer', QuizAnswerSchema);
