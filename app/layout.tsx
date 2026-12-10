import type { Metadata } from 'next';
export const metadata: Metadata = {title:'Bonaire',description:'Música, encuentros y celebración.'};
export default function Layout({children}:{children:React.ReactNode}) {return <html lang="es"><body>{children}</body></html>}
