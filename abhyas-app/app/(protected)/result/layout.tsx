import { enforcePageExamAccess } from '@/lib/utils/exam-guard';

export default async function TreResultGuardLayout({ children }: { children: React.ReactNode }) {
  await enforcePageExamAccess('TRE');
  return <>{children}</>;
}
