import mongoose from 'mongoose';

const ExamSwitchEventSchema = new mongoose.Schema({
  examCode: { type: String, enum: ['TRE', 'GATE', 'SEBI', 'RBI'], required: true },
  selectedAt: { type: String, required: true },
}, { _id: false });

const CandidateExamSelectionSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true, index: true },
  examCode: { type: String, enum: ['TRE', 'GATE', 'SEBI', 'RBI'], required: true, index: true },
  selectedAt: { type: String, required: true },
  updatedAt: { type: String, required: true },
  history: [ExamSwitchEventSchema],
});

export const CandidateExamSelection =
  mongoose.models.CandidateExamSelection ||
  mongoose.model('CandidateExamSelection', CandidateExamSelectionSchema);
