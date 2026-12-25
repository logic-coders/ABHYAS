import { enforcePageExamAccess } from '@/lib/utils/exam-guard';

export default async function RbiLayout({ children }: { children: React.ReactNode }) {
  await enforcePageExamAccess('RBI');
  return <>{children}</>;
}
