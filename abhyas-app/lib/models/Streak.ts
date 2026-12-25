import mongoose from 'mongoose';

const StreakSchema = new mongoose.Schema({
  userId: { type: String, required: true, index: true },
  examCode: { type: String, enum: ['TRE', 'GATE', 'SEBI', 'RBI'], required: true, index: true },
  currentStreak: { type: Number, default: 0 },
  longestStreak: { type: Number, default: 0 },
  lastCompletedDate: { type: String, default: null }, // YYYY-MM-DD (IST)
  completedDates: [{ type: String }],
  totalCompletedDays: { type: Number, default: 0 },
  updatedAt: { type: String, required: true },
});

StreakSchema.index({ userId: 1, examCode: 1 }, { unique: true });

export const Streak =
  mongoose.models.Streak ||
  mongoose.model('Streak', StreakSchema);
