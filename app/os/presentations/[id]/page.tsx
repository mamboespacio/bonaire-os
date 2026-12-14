import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import EventBrochureEditor from '../../../../components/EventBrochureEditor';
import { allowed, authOptions } from '../../../../lib/auth';
import '../../brochure.css';

export default async function PresentationEditorPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getServerSession(authOptions);
  if (!allowed(session?.user?.email)) redirect('/os');
  return <EventBrochureEditor id={(await params).id} standalone />;
}
