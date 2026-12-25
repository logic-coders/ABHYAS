import mongoose from 'mongoose';

const ExamSchema = new mongoose.Schema({
  code: { type: String, enum: ['TRE', 'GATE', 'SEBI', 'RBI'], required: true, unique: true },
  name: { type: String, required: true },
  fullName: { type: String, required: true },
  tagline: { type: String },
  description: { type: String },
  icon: { type: String, default: '📚' },
  accentColor: { type: String, default: '#3b82f6' },
  status: { type: String, enum: ['ACTIVE', 'COMING_SOON'], default: 'ACTIVE' },
  dashboardPath: { type: String, required: true },
  dailyQuizConfig: {
    questionCount: { type: Number, default: 20 },
    durationMinutes: { type: Number, default: 20 },
    mcqCount: { type: Number },
    natCount: { type: Number },
  },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

export const Exam = mongoose.models.Exam || mongoose.model('Exam', ExamSchema);
