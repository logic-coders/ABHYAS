import mongoose from 'mongoose';

const UserSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String },
  role: { type: String, enum: ['admin', 'user'], default: 'user' },
  accountStatus: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED'], default: 'APPROVED' },
  createdAt: { type: String, required: true },
  resetOtp: { type: String },
  resetOtpExpiry: { type: String },
  currentStreak: { type: Number, default: 0 },
  longestStreak: { type: Number, default: 0 },
  lastStreakDate: { type: String },
  streakHistory: [{ type: String }],
  selectedExam: { type: String, enum: ['TRE', 'GATE', 'SEBI', 'RBI'], default: null, index: true },
});

export const User = mongoose.models.User || mongoose.model('User', UserSchema);
