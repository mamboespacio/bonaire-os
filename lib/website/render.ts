import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { mediaPath, originalImage, type Slot, type WebsiteContent } from './content';

const escapes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, char => escapes[char]);
}

function imageMarkup(content: WebsiteContent, slot: Slot, preview: boolean) {
  const { asset, alt } = content.images[slot];
  const hero = slot === 'hero';
  const src = asset ? mediaPath(asset, hero ? 1920 : 1200, preview) : originalImage(slot);
  const variants = asset ? (hero ? [480, 1200, 1920] as const : [480, 1200] as const) : [];
  const srcset = asset && variants.map(width => `${mediaPath(asset, width, preview)} ${width}w`).join(', ');
  const sizes = hero ? '100vw' : '(max-width: 700px) 100vw, 50vw';
  return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt.es)}" data-alt-en="${escapeHtml(alt.en)}" data-alt-es="${escapeHtml(alt.es)}"${srcset ? ` srcset="${srcset}" sizes="${sizes}"` : ''} ${hero ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}>`;
}

export async function renderLanding(content: WebsiteContent, preview = false) {
  const template = await readFile(join(process.cwd(), 'site', 'landing.html'), 'utf8');
  // Replace only original template markers. Inserted text is never parsed as template syntax.
  const html = template.replace(/\/\* website-copy \*\/|<!-- website-image:(hero|artweekCrowd|artweekLive|artweekAtmosphere) -->|(<[\w]+\b[^<>]*\bdata-i="(\w+)"[^<>]*>)[^<>]*(<\/[\w]+>)/g,
    (marker, slot: Slot | undefined, opening: string | undefined, key: string | undefined, closing: string | undefined) => {
      if (slot) return imageMarkup(content, slot, preview);
      if (marker === '/* website-copy */') return JSON.stringify(content.copy).replaceAll('<', '\\u003c');
      if (key && Object.hasOwn(content.copy.es, key)) return opening + escapeHtml(content.copy.es[key]) + closing;
      return marker;
    });
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': preview ? 'private, no-store' : 'public, max-age=0, must-revalidate',
      'X-Content-Type-Options': 'nosniff',
      ...(preview && { 'X-Robots-Tag': 'noindex, nofollow', 'X-Frame-Options': 'SAMEORIGIN' }),
    },
  });
}
