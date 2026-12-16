const modules = [
  { id: 'events', href: '/os/events', label: 'Eventos' },
  { id: 'presentations', href: '/os/presentations', label: 'Presentaciones' },
  { id: 'sponsors', href: '/os/sponsors', label: 'Sponsors' },
  { id: 'partners', href: '/os/partners', label: 'Partners' },
  { id: 'website', href: '/os/website', label: 'Website' },
  { id: 'beverages', href: '/os/beverages', label: 'Bebidas' },
  { id: 'newEvent', href: '/os/events/new', label: '+ Evento' },
] as const;

export default function OsNavigation({ active }: { active: typeof modules[number]['id'] }) {
  return <nav className="os-navigation" aria-label="Módulos">
    {modules.map(module => <a key={module.id} href={module.href}
      className={active === module.id ? 'active' : undefined}
      aria-current={active === module.id ? 'page' : undefined}>{module.label}</a>)}
    <a className="public-link" href="/brochure" target="_blank" rel="noreferrer">Brochure general ↗</a>
  </nav>;
}
