import { enforcePageExamAccess } from '@/lib/utils/exam-guard';

export default async function GateLayout({ children }: { children: React.ReactNode }) {
  await enforcePageExamAccess('GATE');
  return <>{children}</>;
}
