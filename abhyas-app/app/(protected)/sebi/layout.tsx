import { enforcePageExamAccess } from '@/lib/utils/exam-guard';

export default async function SebiLayout({ children }: { children: React.ReactNode }) {
  await enforcePageExamAccess('SEBI');
  return <>{children}</>;
}
