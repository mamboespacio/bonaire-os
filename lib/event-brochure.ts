import { organizationImageId } from './organization-image-ref';
import type { FileEntry } from './google';

export const capacityPattern = '[1-9][0-9]{0,5}';
export const capacityError = 'Ingresá un número entero, sin puntos ni comas.';

export function validBrochureCapacity(value: string) {
  const clean = value.trim();
  return !clean || new RegExp(`^${capacityPattern}$`).test(clean);
}

export const brochureFileName = 'brochure.evento.json';
export const brochureDetails = [
  { key: 'date', label: 'Fecha del evento', max: 80 },
  { key: 'venue', label: 'Venue', max: 100 },
  { key: 'city', label: 'Ciudad', max: 80 },
  { key: 'capacity', label: 'Capacidad de asistentes', max: 6 },
] as const;

export const brochureFields = [
  { key: 'title', label: 'Nombre público', max: 120, required: true },
  ...brochureDetails,
  { key: 'description', label: 'Presentación', max: 900, rows: 5, required: true },
  { key: 'program', label: 'Programación', max: 600, rows: 4 },
  { key: 'contact', label: 'Contacto', max: 140 },
] as const;

export type BrochureField = typeof brochureFields[number]['key'];
export const defaultBrochureSections = { archive: true, pastEvent: true, sponsors: true, partners: true };
export type BrochureSections = typeof defaultBrochureSections;
export type BrochureOrganization = { name: string; image: string; description?: string; website?: string };
export const brochureOrganizationLimit = 12;
export const brochureFileLimit = 256 * 1024;
export type EventBrochure = Record<BrochureField, string> & {
  sections: BrochureSections;
  sponsors: BrochureOrganization[];
  partners: BrochureOrganization[];
  sponsorIds: string[];
  partnerIds: string[];
};

function httpsUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function parseBrochureOrganization(value: unknown, partners: boolean): BrochureOrganization {
  const input = value as Partial<BrochureOrganization> | null;
  const message = partners ? 'Revisá los datos de Partners.' : 'Revisá los datos de Sponsors.';
  const name = typeof input?.name === 'string' ? input.name.trim() : '';
  const image = typeof input?.image === 'string' ? input.image.trim() : '';
  if (!name || name.length > 120 || image.length > 750 || (!organizationImageId(image) && !httpsUrl(image))) throw new Error(message);
  if (!partners) return { name, image };
  const description = typeof input?.description === 'string' ? input.description.trim() : '';
  const website = typeof input?.website === 'string' ? input.website.trim() : '';
  if (description.length > 1200 || website.length > 750 || (website && !httpsUrl(website))) {
    throw new Error(message);
  }
  return { name, image, description, website };
}

function parseOrganizations(value: unknown, partners: boolean): BrochureOrganization[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > brochureOrganizationLimit) throw new Error('Revisá las organizaciones de la presentación.');
  return value.map(entry => parseBrochureOrganization(entry, partners));
}

function parseOrganizationIds(value: unknown, legacyCount: number): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length + legacyCount > brochureOrganizationLimit ||
      !value.every(id => typeof id === 'string' && /^[\w-]{1,150}$/.test(id)) ||
      new Set(value).size !== value.length) throw new Error('Revisá la selección del catálogo.');
  return value;
}

function parseSections(value: unknown): BrochureSections {
  if (value === undefined) return { ...defaultBrochureSections };
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Revisá las secciones de la presentación.');
  const input = value as Partial<Record<keyof BrochureSections, unknown>>;
  const sections = { ...defaultBrochureSections };
  for (const key of Object.keys(sections) as (keyof BrochureSections)[]) {
    const visible = input[key];
    if (visible === undefined) continue;
    if (typeof visible !== 'boolean') throw new Error('Revisá las secciones de la presentación.');
    sections[key] = visible;
  }
  return sections;
}

export function initialBrochure(event: FileEntry): EventBrochure {
  const date = event.appProperties?.date ?? '';
  return {
    title: date && event.name.endsWith(` — ${date}`) ? event.name.slice(0, -date.length - 3) : event.name,
    city: event.appProperties?.city ?? '',
    venue: event.appProperties?.venue ?? '',
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date.split('-').reverse().join('/') : date,
    capacity: '',
    description: '',
    program: '',
    contact: '',
    sections: { ...defaultBrochureSections },
    sponsors: [],
    partners: [],
    sponsorIds: [],
    partnerIds: [],
  };
}

export function parseBrochure(value: unknown, requireDescription = true): EventBrochure {
  if (!value || typeof value !== 'object') throw new Error('Completá los campos del brochure.');
  const input = value as Record<string, unknown>;
  const sponsors = parseOrganizations(input.sponsors, false);
  const partners = parseOrganizations(input.partners, true);
  const content = {
    sections: parseSections(input.sections),
    sponsors, partners,
    sponsorIds: parseOrganizationIds(input.sponsorIds, sponsors.length),
    partnerIds: parseOrganizationIds(input.partnerIds, partners.length),
  } as EventBrochure;
  for (const field of brochureFields) {
    const text = field.key === 'capacity' && input.capacity === undefined ? '' : input[field.key];
    if (typeof text !== 'string' || text.trim().length > field.max || ('required' in field && (field.key !== 'description' || requireDescription) && !text.trim())) {
      throw new Error(`Revisá el campo «${field.label}».`);
    }
    const clean = text.trim();
    if (field.key === 'capacity' && !validBrochureCapacity(clean)) {
      throw new Error(capacityError);
    }
    content[field.key] = clean;
  }
  return content;
}
