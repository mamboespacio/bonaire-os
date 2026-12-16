import { resolveCatalogSelection } from '../presentation-organizations';
import { formatHeroDate } from '../brochure-date';
import type { BrochureOrganization, EventBrochure } from '../event-brochure';
import { initialContent, locales } from './content';
import { renderLanding } from './render';
import { getPublished } from './storage';

export async function renderPresentation(token: string, content: EventBrochure, format: 'html' | 'pdf') {
  return renderPresentationDocument(content, await resolveCatalogSelection(token, content), format);
}

export async function renderPresentationDocument(
  content: EventBrochure,
  organizations: { sponsors: BrochureOrganization[]; partners: BrochureOrganization[] },
  format: 'html' | 'pdf',
) {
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
      artweekEdition: date,
      artweekDescription: content.description,
      artweekVenue: content.venue,
      artweekAttendanceLabel: locale === 'es' ? 'CAPACIDAD' : 'CAPACITY',
      artweekAttendance: capacity,
      artweekArtistsLabel: locale === 'es' ? 'ARTISTAS' : 'ARTISTS',
      artweekArtists: content.program,
      artweekSponsorsLabel: locale === 'es' ? 'CONTACTO' : 'CONTACT',
      artweekSponsors: content.contact,
    };
    for (const key of Object.keys(copy[locale])) {
      if (key.startsWith('coprod')) delete copy[locale][key];
    }
  }

  return renderLanding({ ...base, copy }, { title: content.title, print: format === 'pdf', sections: content.sections, ...organizations });
}
