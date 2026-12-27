import mongoose from 'mongoose';

const SebiLearningProgressSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, unique: true, index: true },
  examCode: { type: String, enum: ['SEBI'], default: 'SEBI', required: true },
  // 3 strictly independent progress lists!
  p1CompletedTopics: [{ type: String }],
  p2CompletedTopics: [{ type: String }],
  engCompletedLessons: [{ type: String }], // e.g. 'essay:fundamentals', 'essay:framework', 'precis:guide', 'comp:guide', 'guided:intro'
  updatedAt: { type: String, required: true },
});

export const SebiLearningProgress =
  mongoose.models.SebiLearningProgress ||
  mongoose.model('SebiLearningProgress', SebiLearningProgressSchema);
