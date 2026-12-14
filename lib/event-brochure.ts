import type { FileEntry } from './google';

export const brochureFileName = 'brochure.evento.json';
export const brochureFields = [
  { key: 'title', label: 'Nombre público', max: 120, required: true },
  { key: 'city', label: 'Ciudad', max: 80 },
  { key: 'venue', label: 'Lugar', max: 100 },
  { key: 'date', label: 'Fecha', max: 80 },
  { key: 'description', label: 'Presentación', max: 900, rows: 5, required: true },
  { key: 'program', label: 'Programación', max: 600, rows: 4 },
  { key: 'contact', label: 'Contacto', max: 140 },
] as const;

export type BrochureField = typeof brochureFields[number]['key'];
export type EventBrochure = Record<BrochureField, string>;

export function initialBrochure(event: FileEntry): EventBrochure {
  const date = event.appProperties?.date ?? '';
  return {
    title: date && event.name.endsWith(` — ${date}`) ? event.name.slice(0, -date.length - 3) : event.name,
    city: event.appProperties?.city ?? '',
    venue: event.appProperties?.venue ?? '',
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date.split('-').reverse().join('/') : date,
    description: '',
    program: '',
    contact: '',
  };
}

export function parseBrochure(value: unknown, requireDescription = true): EventBrochure {
  if (!value || typeof value !== 'object') throw new Error('Completá los campos del brochure.');
  const input = value as Record<string, unknown>;
  const content = {} as EventBrochure;
  for (const field of brochureFields) {
    const text = input[field.key];
    if (typeof text !== 'string' || text.trim().length > field.max || ('required' in field && (field.key !== 'description' || requireDescription) && !text.trim())) {
      throw new Error(`Revisá el campo «${field.label}».`);
    }
    content[field.key] = text.trim();
  }
  return content;
}
