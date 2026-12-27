import mongoose from 'mongoose';

const RbiCurrentAffairSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  examCode: { type: String, enum: ['RBI'], default: 'RBI', required: true, index: true },
  monthKey: { type: String, required: true, index: true }, // '2026-12'
  date: { type: String, required: true, index: true }, // '2026-12-04'
  category: {
    type: String,
    enum: [
      'RBI Policy',
      'Banking & Finance',
      'Indian Economy',
      'National & International',
      'Government Schemes',
      'Appointments & Awards',
      'Reports & Indices',
      'Summits & Science-Tech',
      'Static Reference',
    ],
    required: true,
    index: true,
  },
  isHistoricalFact: { type: Boolean, default: false },
  headline: { type: String, required: true },
  whatHappened: { type: String, required: true },
  whyImportant: { type: String, required: true },
  background: { type: String, required: true },
  economicImplications: { type: String, required: true },
  possibleExamQuestions: [{ type: String }],
  sourceLabel: { type: String, required: true },
  sourceUrl: { type: String, required: true },
  verified: { type: Boolean, default: true },
  createdAt: { type: String, required: true },
});

RbiCurrentAffairSchema.index({ examCode: 1, monthKey: -1, date: -1 });

export const RbiCurrentAffair =
  mongoose.models.RbiCurrentAffair ||
  mongoose.model('RbiCurrentAffair', RbiCurrentAffairSchema);
