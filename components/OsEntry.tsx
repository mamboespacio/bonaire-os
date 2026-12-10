import {getServerSession} from 'next-auth';
import {authOptions,allowed} from '../lib/auth';
import OsDashboard from './OsDashboard';
import Login from './OsLogin';
export type Tab = 'Eventos' | 'Bebidas' | 'Nuevo';
export default async function OsEntry({tab='Eventos'}:{tab?:Tab}) {
  const configured=Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.NEXTAUTH_SECRET && process.env.ALLOWED_EMAILS);
  if (!configured) return <Login configured={false}/>;
  const session=await getServerSession(authOptions);
  if (!allowed(session?.user?.email)) return <Login configured/>;
  return <OsDashboard initialTab={tab}/>;
}
