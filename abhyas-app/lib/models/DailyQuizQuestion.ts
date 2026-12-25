import mongoose from 'mongoose';

const DailyQuizQuestionSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  dailyQuizId: { type: String, required: true, index: true },
  examCode: { type: String, enum: ['TRE', 'GATE', 'SEBI', 'RBI'], required: true, index: true },
  questionId: { type: String, required: true },
  order: { type: Number, required: true }, // 1..80
});

// Strict DB-level no-repeat guarantee: a Question can NEVER appear in more than one DailyQuiz per exam
DailyQuizQuestionSchema.index({ examCode: 1, questionId: 1 }, { unique: true });
DailyQuizQuestionSchema.index({ dailyQuizId: 1, order: 1 }, { unique: true });

export const DailyQuizQuestion =
  mongoose.models.DailyQuizQuestion ||
  mongoose.model('DailyQuizQuestion', DailyQuizQuestionSchema);
