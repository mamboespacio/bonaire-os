import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { allowed, authOptions } from '../../../lib/auth';
import WebsiteEditor from '../../../components/WebsiteEditor';
import './website.css';

export const dynamic = 'force-dynamic';

export default async function WebsitePage() {
  const session = await getServerSession(authOptions);
  if (!allowed(session?.user?.email)) redirect('/os');

  return <WebsiteEditor />;
}
