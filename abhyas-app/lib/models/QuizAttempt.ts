import mongoose from 'mongoose';

const SubjectBreakdownItemSchema = new mongoose.Schema({
  subjectCode: { type: String, required: true },
  subjectName: { type: String, required: true },
  total: { type: Number, required: true },
  attempted: { type: Number, required: true },
  correct: { type: Number, required: true },
  incorrect: { type: Number, required: true },
  unanswered: { type: Number, required: true },
  accuracy: { type: Number, required: true },
}, { _id: false });

const QuizAttemptSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  examCode: { type: String, enum: ['TRE', 'GATE', 'SEBI', 'RBI'], required: true, index: true },
  paperCode: { type: String, default: 'DEFAULT', index: true },
  dailyQuizId: { type: String, required: true, index: true },
  quizDate: { type: String, required: true }, // YYYY-MM-DD (IST)
  quizTitle: { type: String, required: true },
  mode: { type: String, enum: ['official', 'retake'], required: true, default: 'official' },
  status: {
    type: String,
    enum: ['IN_PROGRESS', 'SUBMITTED', 'AUTO_SUBMITTED'],
    required: true,
    default: 'IN_PROGRESS',
    index: true,
  },
  startedAt: { type: String, required: true },
  expiresAt: { type: String, required: true },
  submittedAt: { type: String, default: null },
  durationMinutes: { type: Number, required: true, default: 80 },
  totalQuestions: { type: Number, required: true, default: 80 },
  attemptedCount: { type: Number, default: 0 },
  correctCount: { type: Number, default: 0 },
  incorrectCount: { type: Number, default: 0 },
  unansweredCount: { type: Number, default: 0 },
  markedForReviewCount: { type: Number, default: 0 },
  score: { type: Number, default: 0 },
  maxScore: { type: Number, default: 0 },
  negativeMarks: { type: Number, default: 0 },
  percentage: { type: Number, default: 0 },
  // Server-persisted draft state so refreshing never loses answers or resets the holistic timer
  draftAnswers: { type: Map, of: String, default: () => new Map() },
  timeSpentByQuestion: { type: Map, of: Number, default: () => new Map() }, // seconds per question
  codingLanguages: { type: Map, of: String, default: () => new Map() },
  codingEvaluations: { type: Map, of: mongoose.Schema.Types.Mixed, default: () => new Map() },
  markedQuestionNumbers: [{ type: Number }],
  visitedQuestionNumbers: [{ type: Number }],
  subjectBreakdown: [SubjectBreakdownItemSchema],
  weakTopics: [{ type: String }],
  isUntimed: { type: Boolean, default: false },
  negativeMarkRate: { type: Number, default: 0 },
  quizConfigMeta: { type: mongoose.Schema.Types.Mixed, default: null },
  streakUpdated: { type: Boolean, default: false },
});

QuizAttemptSchema.index({ userId: 1, examCode: 1, startedAt: -1 });
QuizAttemptSchema.index({ userId: 1, examCode: 1, dailyQuizId: 1, status: 1 });
QuizAttemptSchema.index({ userId: 1, examCode: 1, paperCode: 1, quizDate: -1 });

export const QuizAttempt =
  mongoose.models.QuizAttempt ||
  mongoose.model('QuizAttempt', QuizAttemptSchema);
