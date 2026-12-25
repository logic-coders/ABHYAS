import { enforcePageExamAccess } from '@/lib/utils/exam-guard';

export default async function TrePrevYearGuardLayout({ children }: { children: React.ReactNode }) {
  await enforcePageExamAccess('TRE');
  return <>{children}</>;
}
