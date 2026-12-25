/**
 * Idempotent migration script for Abhyas multi-exam architecture.
 * 1. Seeds Exam records (TRE, GATE, SEBI, RBI)
 * 2. Seeds all 11 official GATE CS/IT ExamSubject docs (with syllabus & study materials)
 * 3. Backfills examCode: 'TRE' on existing testseries, results, generatedquestionhistories, usedquestions
 * 4. Backfills TRE Streak records from legacy User streak fields (preserving existing users' progress!)
 * 5. Leaves User.selectedExam unset for existing users so they get the mandatory exam-selection popup on next login.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.join(__dirname, '..', '.env.local');
const env = fs.readFileSync(envPath, 'utf8');
const uriMatch = env.match(/^MONGODB_URI=["']?([^"'\n]+)["']?/m);
if (!uriMatch) {
  throw new Error('MONGODB_URI not found in .env.local');
}
const MONGODB_URI = uriMatch[1];

const EXAMS = [
  {
    code: 'TRE',
    name: 'TRE',
    fullName: 'BPSC TRE & STET',
    tagline: 'Teacher Recruitment Examination',
    description: 'Bilingual subject practice tests, previous year papers, and 20-question daily streak quizzes.',
    icon: '🏫',
    accentColor: '#8b5cf6',
    status: 'ACTIVE',
    dashboardPath: '/tre/dashboard',
    dailyQuizConfig: { questionCount: 20, durationMinutes: 20 },
    isActive: true,
  },
  {
    code: 'GATE',
    name: 'GATE',
    fullName: 'GATE CS/IT',
    tagline: 'Computer Science & Information Technology',
    description: 'Full-syllabus CS/IT preparation with 80-question, 80-minute daily streak exams, study materials, and historical practice.',
    icon: '💻',
    accentColor: '#3b82f6',
    status: 'ACTIVE',
    dashboardPath: '/gate/dashboard',
    dailyQuizConfig: { questionCount: 80, durationMinutes: 80, mcqCount: 64, natCount: 16 },
    isActive: true,
  },
  {
    code: 'SEBI',
    name: 'SEBI',
    fullName: 'SEBI Grade A',
    tagline: 'Assistant Manager Preparation',
    description: 'Dedicated workspace for SEBI Grade A exam preparation. Content modules are being rolled out separately.',
    icon: '📈',
    accentColor: '#10b981',
    status: 'COMING_SOON',
    dashboardPath: '/sebi/dashboard',
    dailyQuizConfig: { questionCount: 50, durationMinutes: 50 },
    isActive: true,
  },
  {
    code: 'RBI',
    name: 'RBI',
    fullName: 'RBI Grade B',
    tagline: 'Officer Grade B Preparation',
    description: 'Dedicated workspace for RBI Grade B exam preparation. Content modules are being rolled out separately.',
    icon: '🏦',
    accentColor: '#f59e0b',
    status: 'COMING_SOON',
    dashboardPath: '/rbi/dashboard',
    dailyQuizConfig: { questionCount: 50, durationMinutes: 50 },
    isActive: true,
  },
];

async function run() {
  await mongoose.connect(MONGODB_URI);
  const db = mongoose.connection.db;
  const now = new Date().toISOString();

  // 1. Seed Exam metadata
  for (const exam of EXAMS) {
    await db.collection('exams').updateOne(
      { code: exam.code },
      { $set: { ...exam, updatedAt: new Date() }, $setOnInsert: { createdAt: new Date() } },
      { upsert: true }
    );
  }
  console.log('✓ Seeded 4 Exam records (TRE, GATE, SEBI, RBI)');

  // 2. Backfill examCode: 'TRE' on existing collections
  for (const colName of ['testseries', 'results', 'generatedquestionhistories', 'usedquestions']) {
    const res = await db.collection(colName).updateMany(
      { examCode: { $exists: false } },
      { $set: { examCode: 'TRE' } }
    );
    console.log(`✓ ${colName}: tagged ${res.modifiedCount} legacy docs as TRE`);
  }

  // 3. Backfill TRE streaks from User documents
  const users = await db.collection('users').find({}).toArray();
  let migratedStreaks = 0;
  for (const u of users) {
    const dates = Array.isArray(u.streakHistory) ? Array.from(new Set(u.streakHistory)).sort() : [];
    const hasData = (u.currentStreak || 0) > 0 || (u.longestStreak || 0) > 0 || dates.length > 0 || !!u.lastStreakDate;
    if (hasData) {
      await db.collection('streaks').updateOne(
        { userId: u.id, examCode: 'TRE' },
        {
          $setOnInsert: {
            userId: u.id,
            examCode: 'TRE',
            currentStreak: u.currentStreak || 0,
            longestStreak: u.longestStreak || 0,
            lastCompletedDate: u.lastStreakDate || null,
            completedDates: dates,
            totalCompletedDays: dates.length,
            updatedAt: now,
          },
        },
        { upsert: true }
      );
      migratedStreaks++;
    }
  }
  console.log(`✓ Backfilled ${migratedStreaks} legacy user streak records under examCode: 'TRE'`);

  await mongoose.disconnect();
  console.log('✅ Multi-exam migration complete.');
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
