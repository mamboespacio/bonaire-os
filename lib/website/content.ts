import defaults from './defaults.json';

export const locales = ['es', 'en'] as const;
export type Locale = typeof locales[number];
export const slots = ['hero', 'artweekCrowd', 'artweekLive', 'artweekAtmosphere'] as const;
export type Slot = typeof slots[number];
export const widths = [480, 1200, 1920] as const;
export type Width = typeof widths[number];
export const assetIdPattern = /^[a-f0-9]{64}$/;

export type ImageSelection = { asset: string | null; alt: Record<Locale, string> };
export type WebsiteContent = {
  version: 1;
  copy: Record<Locale, Record<string, string>>;
  images: Record<Slot, ImageSelection>;
};

const englishAlt: Record<Slot, string> = {
  hero: 'Crowd enjoying live music',
  artweekCrowd: 'Bonaire Artweek 2026 — crowd',
  artweekLive: 'Bonaire Artweek 2026 — live music',
  artweekAtmosphere: 'Bonaire Artweek 2026 — atmosphere',
};

export const initialContent: WebsiteContent = {
  version: 1,
  copy: defaults.copy,
  images: {
    hero: { asset: null, alt: { es: defaults.images.hero.alt, en: englishAlt.hero } },
    artweekCrowd: { asset: null, alt: { es: defaults.images.artweekCrowd.alt, en: englishAlt.artweekCrowd } },
    artweekLive: { asset: null, alt: { es: defaults.images.artweekLive.alt, en: englishAlt.artweekLive } },
    artweekAtmosphere: { asset: null, alt: { es: defaults.images.artweekAtmosphere.alt, en: englishAlt.artweekAtmosphere } },
  },
};

export function originalImage(slot: Slot) {
  return defaults.images[slot].src;
}

export function orderedCopyKeys() {
  return Object.keys(defaults.copy.es);
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Contenido inválido.');
  return value as Record<string, unknown>;
}

function plainText(value: unknown, max: number): string {
  if (typeof value !== 'string' || value.length > max) throw new Error('Texto inválido o demasiado largo.');
  return value;
}

export function parseContent(value: unknown): WebsiteContent {
  const input = record(value);
  if (input.version !== 1) throw new Error('Versión de contenido inválida.');
  const copy = record(input.copy);
  const images = record(input.images);
  const content = structuredClone(initialContent);
  for (const locale of locales) {
    const strings = record(copy[locale]);
    for (const key of orderedCopyKeys()) content.copy[locale][key] = plainText(strings[key], 1500);
  }
  for (const slot of slots) {
    const image = record(images[slot]);
    const asset = image.asset;
    if (asset !== null && (typeof asset !== 'string' || !assetIdPattern.test(asset))) {
      throw new Error('Referencia de imagen inválida.');
    }
    const alt = record(image.alt);
    content.images[slot] = { asset, alt: { es: plainText(alt.es, 200), en: plainText(alt.en, 200) } };
  }
  return content;
}

export function mediaPath(asset: string, width: Width, preview: boolean) {
  return `/api/${preview ? 'website' : 'site'}/media/${asset}/${width}`;
}
