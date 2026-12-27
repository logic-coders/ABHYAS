import { redirect } from 'next/navigation';
import { getFreshAuthenticatedUser } from '@/lib/utils/exam-guard';
import { getUserById } from '@/lib/db/user-store';
import { getAllExamStreaksForUser } from '@/lib/db/streak-store';
import { getResultsByUserId } from '@/lib/db/result-store';
import connectToDatabase from '@/lib/db/mongoose';
import { QuizAttempt } from '@/lib/models/QuizAttempt';
import { PracticeHistory } from '@/lib/models/PracticeHistory';
import ProfileView from '@/components/profile/ProfileView';
import { ExamCode } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function ProfilePage() {
  const authUser = await getFreshAuthenticatedUser();

  if (!authUser) {
    redirect('/login');
  }

  const user = await getUserById(authUser.id);
  const streaks = await getAllExamStreaksForUser(authUser.id);

  await connectToDatabase();
  const [treResults, gateAttemptsCount, gatePracticeCount, sebiAttemptsCount, sebiPracticeCount, rbiAttemptsCount, rbiPracticeCount] = await Promise.all([
    getResultsByUserId(authUser.id, 'TRE'),
    QuizAttempt.countDocuments({ userId: authUser.id, examCode: 'GATE', status: { $in: ['SUBMITTED', 'AUTO_SUBMITTED'] } }),
    PracticeHistory.countDocuments({ userId: authUser.id, examCode: 'GATE' }),
    QuizAttempt.countDocuments({ userId: authUser.id, examCode: 'SEBI', status: { $in: ['SUBMITTED', 'AUTO_SUBMITTED'] } }),
    PracticeHistory.countDocuments({ userId: authUser.id, examCode: 'SEBI' }),
    QuizAttempt.countDocuments({ userId: authUser.id, examCode: 'RBI', status: { $in: ['SUBMITTED', 'AUTO_SUBMITTED'] } }),
    PracticeHistory.countDocuments({ userId: authUser.id, examCode: 'RBI' }),
  ]);

  const examSummaries: Record<ExamCode, { attempts: number; practiceCount: number; currentStreak: number; longestStreak: number; completedDays: number }> = {
    TRE: {
      attempts: treResults.length,
      practiceCount: 0,
      currentStreak: streaks.TRE.currentStreak,
      longestStreak: streaks.TRE.longestStreak,
      completedDays: streaks.TRE.totalCompletedDays,
    },
    GATE: {
      attempts: gateAttemptsCount,
      practiceCount: gatePracticeCount,
      currentStreak: streaks.GATE.currentStreak,
      longestStreak: streaks.GATE.longestStreak,
      completedDays: streaks.GATE.totalCompletedDays,
    },
    SEBI: {
      attempts: sebiAttemptsCount,
      practiceCount: sebiPracticeCount,
      currentStreak: streaks.SEBI.currentStreak,
      longestStreak: streaks.SEBI.longestStreak,
      completedDays: streaks.SEBI.totalCompletedDays,
    },
    RBI: {
      attempts: rbiAttemptsCount,
      practiceCount: rbiPracticeCount,
      currentStreak: streaks.RBI.currentStreak,
      longestStreak: streaks.RBI.longestStreak,
      completedDays: streaks.RBI.totalCompletedDays,
    },
  };

  return (
    <ProfileView
      user={{
        id: authUser.id,
        name: authUser.name,
        email: authUser.email,
        role: authUser.role,
        accountStatus: authUser.accountStatus,
        createdAt: user?.createdAt,
        selectedExam: authUser.selectedExam || null,
      }}
      examSummaries={examSummaries}
    />
  );
}
