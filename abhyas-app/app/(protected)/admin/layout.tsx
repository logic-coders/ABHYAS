import { redirect } from 'next/navigation';
import { getFreshAuthenticatedUser } from '@/lib/utils/exam-guard';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getFreshAuthenticatedUser();

  if (!user || user.role !== 'admin') {
    redirect('/');
  }

  return <>{children}</>;
}
