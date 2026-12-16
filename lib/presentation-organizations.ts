import { ApiError, listChildren } from './google';
import { eventRoot } from './events';
import { parseBrochureOrganization, type BrochureOrganization, type EventBrochure } from './event-brochure';
import { download, upload } from './website/storage';

export type OrganizationKind = 'sponsor' | 'partner';
type CatalogFile = { id: string; kind: OrganizationKind };
export type CatalogEntry = CatalogFile & BrochureOrganization;

export function isOrganizationKind(kind: unknown): kind is OrganizationKind {
  return kind === 'sponsor' || kind === 'partner';
}

const mime = 'application/json';
const marker = 'bonaireCatalogOrganization';

async function catalogFiles(token: string): Promise<CatalogFile[]> {
  const children = await listChildren(token, eventRoot());
  return children.flatMap(file => {
    const kind = file.appProperties?.[marker];
    return file.mimeType === mime && isOrganizationKind(kind) ? [{ id: file.id, kind }] : [];
  });
}

async function readCatalogEntry(token: string, file: CatalogFile): Promise<CatalogEntry> {
  const bytes = await download(token, file.id, 32 * 1024);
  const content = parseBrochureOrganization(JSON.parse(bytes.toString('utf8')), file.kind === 'partner');
  return { ...content, ...file };
}

export async function listCatalog(token: string, kind?: OrganizationKind) {
  const files = (await catalogFiles(token)).filter(file => !kind || file.kind === kind);
  const entries = await Promise.all(files.map(file => readCatalogEntry(token, file)));
  return entries.sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export async function saveCatalogEntry(token: string, kind: OrganizationKind, entry: BrochureOrganization, id?: string) {
  if (id && !(await catalogFiles(token)).some(file => file.id === id && file.kind === kind)) {
    throw new ApiError(404, 'La entrada del catálogo no está disponible.');
  }
  const target = id ? { id } : { parent: eventRoot(), appProperties: { [marker]: kind } };
  const saved = await upload(token, entry.name, mime, Buffer.from(JSON.stringify(entry)), target);
  return { ...entry, id: saved.id, kind };
}

async function selectedCatalogFiles(token: string, content: EventBrochure) {
  if (!content.sponsorIds.length && !content.partnerIds.length) return [];
  const files = await catalogFiles(token);
  const selected = [
    ...content.sponsorIds.map(id => files.find(file => file.kind === 'sponsor' && file.id === id)),
    ...content.partnerIds.map(id => files.find(file => file.kind === 'partner' && file.id === id)),
  ];
  return selected;
}

export async function validateCatalogSelection(token: string, content: EventBrochure) {
  if ((await selectedCatalogFiles(token, content)).some(file => !file)) {
    throw new ApiError(400, 'Una entrada seleccionada ya no está disponible en el catálogo.');
  }
}

export async function resolveCatalogSelection(token: string, content: EventBrochure, requireAll = false) {
  const selected = await selectedCatalogFiles(token, {
    ...content,
    sponsorIds: content.sections.sponsors ? content.sponsorIds : [],
    partnerIds: content.sections.partners ? content.partnerIds : [],
  });
  if (requireAll && selected.some(file => !file)) throw new ApiError(400, 'Una entrada seleccionada ya no está disponible en el catálogo.');
  const files = selected.filter(file => file !== undefined);
  const entries = await Promise.all(files.map(file => readCatalogEntry(token, file)));
  return {
    sponsors: content.sections.sponsors ? [...content.sponsors, ...entries.filter(entry => entry.kind === 'sponsor')] : [],
    partners: content.sections.partners ? [...content.partners, ...entries.filter(entry => entry.kind === 'partner')] : [],
  };
}
