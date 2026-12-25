import { redirect } from 'next/navigation';
import { getFreshAuthenticatedUser } from '@/lib/utils/exam-guard';
import { getExamDashboardPath } from '@/lib/types';
import ExamSelectionModal from '@/components/auth/ExamSelectionModal';

export default async function SelectExamPage() {
  const user = await getFreshAuthenticatedUser();
  if (!user) {
    redirect('/login');
  }

  if (user.selectedExam) {
    redirect(getExamDashboardPath(user.selectedExam));
  }

  return (
    <div style={{ minHeight: 'calc(100vh - var(--header-height))' }}>
      <ExamSelectionModal />
    </div>
  );
}
