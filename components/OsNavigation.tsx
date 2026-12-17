'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { CalendarDays, Presentation, Handshake, Wine, Globe, Plus, Menu, LogOut, ChevronRight, ArrowUpRight, BadgeCheck } from 'lucide-react';
import { Button } from './ui/button';
import { Sheet, SheetTrigger, SheetContent, SheetTitle, SheetDescription } from './ui/sheet';
import { cn } from '../lib/utils';

const modules = [
  { href: '/os/events', label: 'Eventos', icon: CalendarDays },
  { href: '/os/presentations', label: 'Presentaciones', icon: Presentation },
  { href: '/os/sponsors', label: 'Sponsors', icon: BadgeCheck },
  { href: '/os/partners', label: 'Partners', icon: Handshake },
  { href: '/os/website', label: 'Website', icon: Globe },
  { href: '/os/beverages', label: 'Bebidas', icon: Wine },
] as const;

function Brand() {
  return <Link className="flex items-center gap-2.5 whitespace-nowrap text-foreground no-underline" href="/os">
    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-lg font-black tracking-tight text-primary-foreground">B.</span>
    <span className="text-lg font-black tracking-[-.07em]">BONAIRE <span className="font-medium text-muted-foreground">/ OS</span></span>
  </Link>;
}
export default function OsNavigation({children, name}: {children: ReactNode; name: string}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isNew = pathname === '/os/events/new';
  const current = modules.find(m => pathname.startsWith(m.href)) ?? modules[0];
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const media = window.matchMedia('(min-width: 768px)');
    const close = () => { if (media.matches) setOpen(false); };
    media.addEventListener('change', close);
    return () => media.removeEventListener('change', close);
  }, []);
  function Links() {
    return <nav aria-label="Módulos" className="mt-8 flex w-full flex-col gap-1">
      {modules.map(({href, label, icon: Icon}) => {
        const active = href === current.href;
        return <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={active && !isNew ? 'page' : undefined}
          className={cn('flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold no-underline transition-colors', active ? 'bg-primary/20 text-foreground ring-1 ring-primary/35' : 'text-muted-foreground hover:bg-secondary hover:text-foreground')}>
          <Icon size={18} className="shrink-0" /><span className="flex-1">{label}</span>{active && <ChevronRight size={15} />}
        </Link>;
      })}
      <Button asChild className="mt-4"><Link href="/os/events/new" onClick={() => setOpen(false)}><Plus/> Nuevo evento</Link></Button>
    </nav>;
  }
  function Account() {
    return <div className="mt-auto space-y-3 border-t border-border pt-4 text-xs text-muted-foreground">
      <a className="flex items-center gap-2 no-underline hover:text-foreground" href="/brochure" target="_blank" rel="noreferrer"><ArrowUpRight size={16}/> Brochure general</a>
      <button type="button" className="flex items-center gap-2 text-muted-foreground hover:text-foreground" onClick={() => signOut({callbackUrl:'/os'})}><LogOut size={16}/> Cerrar sesión</button>
    </div>;
  }
  return <div className="os-shell min-h-dvh md:grid md:grid-cols-[215px_minmax(0,1fr)] xl:grid-cols-[232px_minmax(0,1fr)]">
    <aside className="sticky top-0 hidden h-dvh flex-col border-r border-border bg-card px-4 py-6 md:flex">
      <Brand/><Links/><Account/>
    </aside>
    <div className="min-w-0">
      <div className="sticky top-0 z-30 flex h-15 items-center justify-between gap-3 border-b border-border bg-background/95 px-4 backdrop-blur md:hidden">
        <Brand/>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild><Button variant="outline" size="icon" aria-label="Abrir menú de módulos"><Menu/></Button></SheetTrigger>
          <SheetContent><SheetTitle className="sr-only">Módulos de Bonaire OS</SheetTitle><SheetDescription className="sr-only">Seleccioná un módulo.</SheetDescription><Brand/><Links/><Account/></SheetContent>
        </Sheet>
      </div>
      <div className="mx-auto hidden h-[65px] max-w-[1550px] items-center justify-between border-b border-border px-6 text-xs text-muted-foreground md:flex xl:px-8">
        <div className="flex items-center gap-2"><span>Bonaire OS</span><ChevronRight size={13}/><span className="font-semibold text-foreground">{isNew ? 'Nuevo evento' : current.label}</span></div>
        <div className="flex items-center gap-3"><span>{name}</span><span className="grid size-8 place-items-center rounded-full border border-border bg-primary/20 font-bold text-foreground">{name.charAt(0).toUpperCase() || 'B'}</span></div>
      </div>
      {children}
    </div>
  </div>;
}
