import { enforcePageExamAccess } from '@/lib/utils/exam-guard';

export default async function TreTestsGuardLayout({ children }: { children: React.ReactNode }) {
  await enforcePageExamAccess('TRE');
  return <>{children}</>;
}
