import './style.css';
import type { Metadata } from 'next';
export const metadata: Metadata = {title:'Bonaire OS',description:'Producción interna',robots:{index:false,follow:false}};
export default function Layout({children}:{children:React.ReactNode}) {return <>{children}</>}
