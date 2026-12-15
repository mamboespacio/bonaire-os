import type { EventBrochure } from '../event-brochure';
import { initialContent, locales } from './content';
import { renderLanding } from './render';
import { getPublished } from './storage';

const months = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

function formatHeroDate(value: string) {
  const numeric = value.replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1');
  const parts = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(numeric);
  const named = /^(\d{1,2}) de ([a-z]+)(?: de)? (\d{4})$/i.exec(value);
  if (!parts && !named) return value;
  const [, day, rawMonth, year] = parts ?? named!;
  const month = parts ? Number(rawMonth) : months.findIndex(name => name.toLowerCase() === rawMonth.toLowerCase()) + 1;
  const date = new Date(Date.UTC(Number(year), month - 1, Number(day)));
  if (date.getUTCFullYear() !== Number(year) || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== Number(day)) return value;
  return `${Number(day)} de ${months[month - 1]} ${year}`;
}

export async function renderPresentation(content: EventBrochure, format: 'html' | 'pdf') {
  const published = await Promise.resolve().then(getPublished).catch(() => null);
  const base = published?.content ?? initialContent;
  const capacity = content.capacity ? Number(content.capacity).toLocaleString('es-AR') : '';
  const date = formatHeroDate(content.date);
  const copy = { ...base.copy };

  for (const locale of locales) {
    copy[locale] = {
      ...base.copy[locale],
      navArtweek: content.title.toUpperCase(),
      heroEvent: content.city,
      heroCity: date,
      artweekTitle: content.title,
      artweekEdition: content.date,
      artweekDescription: content.description,
      artweekVenue: content.venue,
      artweekAttendance: capacity,
      artweekArtistsLabel: locale === 'es' ? 'PROGRAMACIÓN' : 'PROGRAM',
      artweekArtists: content.program,
      artweekSponsorsLabel: locale === 'es' ? 'CONTACTO' : 'CONTACT',
      artweekSponsors: content.contact,
    };
  }

  return renderLanding({ ...base, copy }, { title: content.title, print: format === 'pdf' });
}
