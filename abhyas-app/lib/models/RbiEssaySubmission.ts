import mongoose from 'mongoose';

const RbiEssayTaskSchema = new mongoose.Schema(
  {
    taskIndex: { type: Number, required: true }, // 1 or 2
    promptId: { type: String, required: true },
    domain: { type: String, required: true },
    title: { type: String, required: true },
    promptText: { type: String, required: true },
    maxMarks: { type: Number, required: true, default: 15 },
    minWords: { type: Number, default: 200 },
    maxWords: { type: Number, default: 450 },
    responseText: { type: String, default: '' },
    wordCount: { type: Number, default: 0 },
    evaluation: {
      score: { type: Number, default: 0 },
      maxMarks: { type: Number, default: 15 },
      weightedPercent: { type: Number, default: 0 },
      parameters: [
        {
          key: String,
          label: String,
          weight: Number,
          scoreOutOf10: Number,
          weightedContribution: Number,
          whatWasWeak: String,
          whyItWasWeak: String,
          howToImprove: String,
        },
      ],
      grammarCorrections: [
        {
          original: String,
          corrected: String,
          reason: String,
        },
      ],
      weakArguments: [{ type: String }],
      missingDimensions: [{ type: String }],
      repetitiveSentences: [{ type: String }],
      vocabularyUpgrades: [
        {
          original: String,
          suggested: String,
          context: String,
        },
      ],
      improvedIntroduction: { type: String, default: '' },
      improvedConclusion: { type: String, default: '' },
      modelEssay: { type: String, default: '' },
      overallSummary: { type: String, default: '' },
    },
  },
  { _id: false }
);

const RbiEssaySubmissionSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  examCode: { type: String, enum: ['RBI'], default: 'RBI', required: true, index: true },
  paperCode: { type: String, default: 'RBI_P2_DESC', index: true },
  mode: {
    type: String,
    enum: ['timed_mock_2_essay', 'single_practice', 'daily_routine'],
    required: true,
    default: 'timed_mock_2_essay',
  },
  routineDay: { type: Number, default: null }, // 1..7 if started from 7-day writing programme
  rewriteOfId: { type: String, default: null },
  status: {
    type: String,
    enum: ['IN_PROGRESS', 'EVALUATING', 'EVALUATED', 'EVALUATION_FAILED'],
    default: 'IN_PROGRESS',
    index: true,
  },
  durationMinutes: { type: Number, required: true, default: 45 },
  totalMaxMarks: { type: Number, required: true, default: 30 },
  totalScore: { type: Number, default: 0 },
  percentage: { type: Number, default: 0 },
  avgGrammarScore: { type: Number, default: 0 },
  tasks: [RbiEssayTaskSchema],
  startedAt: { type: String, required: true },
  expiresAt: { type: String, default: null },
  submittedAt: { type: String, default: null },
  evaluatedAt: { type: String, default: null },
  lastSavedAt: { type: String, default: null },
  evaluationError: { type: String, default: null },
});

RbiEssaySubmissionSchema.index({ userId: 1, examCode: 1, startedAt: -1 });

export const RbiEssaySubmission =
  mongoose.models.RbiEssaySubmission ||
  mongoose.model('RbiEssaySubmission', RbiEssaySubmissionSchema);
