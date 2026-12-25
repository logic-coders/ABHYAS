import mongoose from 'mongoose';

const UsedQuestionSchema = new mongoose.Schema({
  examCode: { type: String, enum: ['TRE', 'GATE', 'SEBI', 'RBI'], default: 'TRE', index: true },
  subject: { type: String, required: true, unique: true },
  keys: [{ type: String }],
});

export const UsedQuestion = mongoose.models.UsedQuestion || mongoose.model('UsedQuestion', UsedQuestionSchema);
