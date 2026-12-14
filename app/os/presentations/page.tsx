import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import Presentations from '../../../components/Presentations';
import { allowed, authOptions } from '../../../lib/auth';

export default async function PresentationsPage() {
  const session = await getServerSession(authOptions);
  if (!allowed(session?.user?.email)) redirect('/os');
  return <Presentations />;
}
