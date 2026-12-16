import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import OrganizationCatalog from '../../../../components/OrganizationCatalog';
import { allowed, authOptions } from '../../../../lib/auth';
import '../../brochure.css';

export default async function OrganizationCatalogPage() {
  const session = await getServerSession(authOptions);
  if (!allowed(session?.user?.email)) redirect('/os');
  return <OrganizationCatalog />;
}
