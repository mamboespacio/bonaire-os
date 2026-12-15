import type { EventBrochure } from '../event-brochure';
import { initialContent, locales } from './content';
import { renderLanding } from './render';
import { getPublished } from './storage';

export async function renderPresentation(content: EventBrochure, format: 'html' | 'pdf') {
  const published = await Promise.resolve().then(getPublished).catch(() => null);
  const base = published?.content ?? initialContent;
  const capacity = content.capacity ? Number(content.capacity).toLocaleString('es-AR') : '';
  const copy = { ...base.copy };

  for (const locale of locales) {
    copy[locale] = {
      ...base.copy[locale],
      navArtweek: content.title.toUpperCase(),
      heroEvent: content.title,
      heroCity: content.city,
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
