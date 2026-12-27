import mongoose from 'mongoose';

const SebiDescriptiveTaskSchema = new mongoose.Schema(
  {
    taskIndex: { type: Number, required: true },
    taskType: { type: String, enum: ['essay', 'precis', 'comprehension'], required: true },
    sourceId: { type: String, required: true },
    domain: { type: String, default: '' },
    title: { type: String, required: true },
    promptText: { type: String, required: true },
    passageText: { type: String, default: '' },
    maxMarks: { type: Number, required: true },
    targetMinWords: { type: Number, default: 0 },
    targetMaxWords: { type: Number, default: 0 },
    // Essay/Precis typed response OR Comprehension descriptive answers
    responseText: { type: String, default: '' },
    titleInput: { type: String, default: '' }, // For precis title
    wordCount: { type: Number, default: 0 },
    // Optional passage MCQs (for comprehension practice)
    mcqQuestions: [
      {
        idx: Number,
        question: String,
        options: [String],
        correctAnswer: String,
        explanation: String,
        selectedAnswer: String,
      },
    ],
    // Descriptive sub-questions (for official-style comprehension)
    subQuestions: [
      {
        idx: Number,
        question: String,
        skillTag: String,
        marks: Number,
        responseText: String,
        modelPoint: String,
      },
    ],
    modelAnswer: { type: String, default: '' },
    modelTitle: { type: String, default: '' },
    evaluation: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { _id: false }
);

const SebiDescriptiveSubmissionSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  examCode: { type: String, enum: ['SEBI'], default: 'SEBI', required: true, index: true },
  moduleCode: { type: String, default: 'SEBI_P2_P1_ENG', index: true },
  mode: {
    type: String,
    enum: ['full_english_mock', 'essay', 'guided_essay', 'precis', 'comprehension'],
    required: true,
  },
  guidedStep: { type: String, default: null }, // 'intro' | 'fix_intro' | 'body' | 'pros_cons' | 'conclusion' | 'short_essay' | 'full_essay'
  status: {
    type: String,
    enum: ['IN_PROGRESS', 'EVALUATING', 'EVALUATED', 'EVALUATION_FAILED'],
    default: 'IN_PROGRESS',
    index: true,
  },
  durationMinutes: { type: Number, required: true, default: 60 },
  totalMaxMarks: { type: Number, required: true, default: 100 },
  totalScore: { type: Number, default: 0 },
  percentage: { type: Number, default: 0 },
  essayScore: { type: Number, default: null },
  precisScore: { type: Number, default: null },
  comprehensionScore: { type: Number, default: null },
  grammarScoreOutOf10: { type: Number, default: null },
  recurringWeaknesses: [{ type: String }], // Tracked for adaptive English feedback
  tasks: [SebiDescriptiveTaskSchema],
  startedAt: { type: String, required: true },
  expiresAt: { type: String, default: null },
  submittedAt: { type: String, default: null },
  evaluatedAt: { type: String, default: null },
  lastSavedAt: { type: String, default: null },
  evaluationError: { type: String, default: null },
});

SebiDescriptiveSubmissionSchema.index({ userId: 1, examCode: 1, startedAt: -1 });

export const SebiDescriptiveSubmission =
  mongoose.models.SebiDescriptiveSubmission ||
  mongoose.model('SebiDescriptiveSubmission', SebiDescriptiveSubmissionSchema);
