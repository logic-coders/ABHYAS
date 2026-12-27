import mongoose from 'mongoose';

const RbiLearningProgressSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, unique: true, index: true },
  examCode: { type: String, enum: ['RBI'], default: 'RBI', required: true },
  completedTopicSlugs: [{ type: String }], // e.g. 'qa:percentage', 'reas:syllogism'
  completedGaRevisions: [{ type: String }], // e.g. 'daily:2026-12-27', 'monthly:2026-12', 'banking:monetary-policy'
  completedEssayLevels: [{ type: Number }], // 1, 2, 3
  completedRoutineDays: [{ type: Number }], // 1..7
  updatedAt: { type: String, required: true },
});

export const RbiLearningProgress =
  mongoose.models.RbiLearningProgress ||
  mongoose.model('RbiLearningProgress', RbiLearningProgressSchema);
