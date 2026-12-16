import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { BrochureOrganization, BrochureSections } from '../event-brochure';
import { mediaPath, originalImage, type Slot, type WebsiteContent } from './content';

const escapes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, char => escapes[char]);
}

function imageMarkup(content: WebsiteContent, slot: Slot) {
  const { asset, alt } = content.images[slot];
  const hero = slot === 'hero';
  const src = asset ? mediaPath(asset, hero ? 1920 : 1200) : originalImage(slot);
  const variants = asset ? (hero ? [480, 1200, 1920] as const : [480, 1200] as const) : [];
  const srcset = asset && variants.map(width => `${mediaPath(asset, width)} ${width}w`).join(', ');
  const sizes = hero ? '100vw' : '(max-width: 700px) 100vw, 50vw';
  return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt.es)}" data-alt-en="${escapeHtml(alt.en)}" data-alt-es="${escapeHtml(alt.es)}"${srcset ? ` srcset="${srcset}" sizes="${sizes}"` : ''} ${hero ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}>`;
}

function organizationSection(id: 'sponsors' | 'partners', title: string, entries: BrochureOrganization[], inEvent = false) {
  if (!entries.length) return '';
  const organizations = entries.map(({ name, image, description, website }) => `
    <article>
      <img src="${escapeHtml(image)}" alt="" referrerpolicy="no-referrer">
      <div>
        <h3>${escapeHtml(name)}</h3>
        ${description ? `<p>${escapeHtml(description)}</p>` : ''}
        ${website ? `<a href="${escapeHtml(website)}" target="_blank" rel="noopener noreferrer">Website</a>` : ''}
      </div>
    </article>`).join('');
  return `<section class="section presentation-organizations${inEvent ? ' presentation-event-partners' : ''}" id="${id}">
    <div class="section-head"><h2>${title}</h2></div>
    <div class="artweek-coprod-grid">${organizations}</div>
  </section>`;
}

export async function renderLanding(content: WebsiteContent, presentation?: { title: string; print: boolean; sections: BrochureSections; sponsors: BrochureOrganization[]; partners: BrochureOrganization[] }) {
  let template = await readFile(join(process.cwd(), 'site', 'landing.html'), 'utf8');
  const hidden = presentation ? ['siteSponsors', 'originalEventDetails'] : ['presentationEventDetails'];
  if (presentation && !presentation.sections.pastEvent) hidden.push('pastEvent');
  if (presentation && !presentation.sections.archive) hidden.push('archive');
  for (const key of hidden) {
    template = template.replace(new RegExp(`<!-- section:${key} -->[\\s\\S]*?<!-- /section:${key} -->`, 'g'), '');
  }
  // Replace only original template markers. Inserted text is never parsed as template syntax.
  let html = template.replace(/\/\* website-copy \*\/|<!-- website-image:(hero|artweekCrowd|artweekLive|artweekAtmosphere) -->|(<[\w]+\b[^<>]*\bdata-i="(\w+)"[^<>]*>)[^<>]*(<\/[\w]+>)/g,
    (marker, slot: Slot | undefined, opening: string | undefined, key: string | undefined, closing: string | undefined) => {
      if (slot) return imageMarkup(content, slot);
      if (marker === '/* website-copy */') return JSON.stringify(content.copy).replaceAll('<', '\\u003c');
      if (key && Object.hasOwn(content.copy.es, key)) return opening + escapeHtml(content.copy.es[key]) + closing;
      return marker;
    });
  if (presentation) {
    const sponsors = presentation.sections.sponsors ? presentation.sponsors : [];
    const partners = presentation.sections.partners ? presentation.partners : [];
    html = html.replace('<!-- presentation-organization-links -->',
      (sponsors.length ? '<a href="#sponsors">SPONSORS</a>' : '') +
      (partners.length ? '<a href="#partners">PARTNERS</a>' : ''));
    const partnersInEvent = presentation.sections.pastEvent;
    const partnerSection = organizationSection('partners', 'Partners', partners, partnersInEvent);
    html = html.replace('<!-- presentation-event-partners -->', () => partnerSection);
    html = html.replace('<!-- presentation-organizations -->', () =>
      organizationSection('sponsors', 'Sponsors', sponsors) + (partnersInEvent ? '' : partnerSection));
    html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${escapeHtml(presentation.title)}</title>`);
    if (presentation.print) {
      html = html.replace('</body>', '<style media="print">body > header{display:none}body{print-color-adjust:exact}</style><script>window.addEventListener("load", async () => { await document.fonts.ready; window.print(); }, { once: true });</script></body>');
    }
  }
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': presentation ? 'private, no-store' : 'public, max-age=0, must-revalidate',
      ...(presentation && { 'X-Robots-Tag': 'noindex, nofollow' }),
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
