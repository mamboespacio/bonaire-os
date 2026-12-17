import './style.css';
import type { Metadata } from 'next';
import { getServerSession } from 'next-auth';
import { allowed, authOptions } from '../../lib/auth';
import OsNavigation from '../../components/OsNavigation';

export const metadata: Metadata = { title:'Bonaire OS', description:'Producción interna', robots:{index:false,follow:false} };
export default async function Layout({children}:{children:React.ReactNode}) {
  const configured = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.NEXTAUTH_SECRET && process.env.ALLOWED_EMAILS);
  const session = configured ? await getServerSession(authOptions) : null;
  return allowed(session?.user?.email) ? <OsNavigation name={session?.user?.name || session?.user?.email || 'Equipo'}>{children}</OsNavigation> : <>{children}</>;
}
