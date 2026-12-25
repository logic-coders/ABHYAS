import { enforcePageExamAccess } from '@/lib/utils/exam-guard';

export default async function TreExamGuardLayout({ children }: { children: React.ReactNode }) {
  await enforcePageExamAccess('TRE');
  return <>{children}</>;
}
