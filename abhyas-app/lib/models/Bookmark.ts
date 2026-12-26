import mongoose from 'mongoose';

const BookmarkSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  examCode: { type: String, enum: ['TRE', 'GATE', 'SEBI', 'RBI'], required: true, index: true },
  paperCode: { type: String, default: 'DEFAULT', index: true },
  questionId: { type: String, required: true, index: true },
  note: { type: String, default: '' },
  createdAt: { type: String, required: true },
});

BookmarkSchema.index({ userId: 1, examCode: 1, questionId: 1 }, { unique: true });

export const Bookmark =
  mongoose.models.Bookmark ||
  mongoose.model('Bookmark', BookmarkSchema);
