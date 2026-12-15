import { ApiError, drive, google, listChildren, type FileEntry } from './google';
import { eventRoot, folderMime } from './events';
import { download, upload } from './website/storage';
import { brochureFields, defaultBrochureSections, parseBrochure, type EventBrochure } from './event-brochure';

const folderMarker = 'bonairePresentations';
const mime = 'application/json';
const fileMarker = { bonairePresentation: '1' };
const reservedSlugs = new Set(['api', 'assets', 'brochure', 'eventos', 'os']);
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function titleSlug(title: string) {
  return title.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

type PresentationEntry = Pick<FileEntry, 'id' | 'name'>;

function requireAvailableSlug(title: string, entries: PresentationEntry[], currentId?: string) {
  const slug = titleSlug(title);
  if (!isPresentationSlug(slug)) {
    throw new ApiError(400, 'Elegí otro título para que la presentación tenga un enlace válido.');
  }
  if (entries.some(entry => entry.id !== currentId && titleSlug(entry.name) === slug)) {
    throw new ApiError(409, 'Ya existe una presentación con ese título o enlace.');
  }
  return slug;
}
type PresentationFile = Pick<FileEntry, 'id' | 'name'> & { version: string };

async function presentationFolders(token: string) {
  return (await listChildren(token, eventRoot())).filter(file =>
    file.mimeType === folderMime && file.appProperties?.[folderMarker] === '1');
}

async function presentationEntries(token: string, folders: FileEntry[]) {
  const groups = await Promise.all(folders.map(folder => listChildren(token, folder.id)));
  return groups.flat().filter(file => file.mimeType === mime && file.appProperties?.bonairePresentation === '1')
    .map(({ id, name }) => ({ id, name }));
}

export async function listPresentations(token: string) {
  const entries = await presentationEntries(token, await presentationFolders(token));
  return entries.sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export async function createPresentation(token: string, title: string) {
  const folders = await presentationFolders(token);
  requireAvailableSlug(title, await presentationEntries(token, folders));
  let folder = folders[0];
  if (!folder) {
    folder = await google<FileEntry>(token, `${drive}?fields=id&supportsAllDrives=true`, 'POST', {
      name: 'Presentaciones', mimeType: folderMime, parents: [eventRoot()], appProperties: { [folderMarker]: '1' },
    });
  }
  const content = Object.fromEntries(brochureFields.map(({ key }) => [key, key === 'title' ? title : ''])) as EventBrochure;
  content.sections = { ...defaultBrochureSections };
  return upload(token, title, mime, Buffer.from(JSON.stringify(content)), { parent: folder.id, appProperties: fileMarker });
}

async function requirePresentation(token: string, id: string) {
  if (!/^[\w-]{1,150}$/.test(id)) throw new ApiError(404, 'Presentación no encontrada.');
  const file = await google<FileEntry & PresentationFile & { trashed?: boolean }>(token,
    `${drive}/${id}?supportsAllDrives=true&fields=id,name,mimeType,parents,trashed,version,appProperties`);
  const folders = await presentationFolders(token);
  if (file.trashed || file.mimeType !== mime || file.appProperties?.bonairePresentation !== '1' ||
      !folders.some(folder => file.parents?.includes(folder.id))) {
    throw new ApiError(404, 'Presentación no encontrada.');
  }
  return { file, folders };
}

async function readPresentationContent(token: string, id: string) {
  const bytes = await download(token, id, 32 * 1024);
  return parseBrochure(JSON.parse(bytes.toString('utf8')), false);
}

export function isPresentationSlug(slug: string) {
  return slug.length <= 150 && slugPattern.test(slug) && !reservedSlugs.has(slug);
}

export async function presentationBySlug(token: string, slug: string) {
  const entries = await presentationEntries(token, await presentationFolders(token));
  const matches = entries.filter(entry => titleSlug(entry.name) === slug);
  if (!matches.length) throw new ApiError(404, 'Presentación no encontrada.');
  if (matches.length > 1) throw new ApiError(409, 'Hay más de una presentación con este enlace. Renombrá una desde el editor.');
  return readPresentationContent(token, matches[0].id);
}

export async function readPresentation(token: string, id: string) {
  const { file, folders } = await requirePresentation(token, id);
  const content = await readPresentationContent(token, file.id);
  const slug = titleSlug(file.name);
  const entries = await presentationEntries(token, folders);
  const unique = !entries.some(entry => entry.id !== id && titleSlug(entry.name) === slug);
  return { content, revision: file.version, slug: unique && isPresentationSlug(slug) ? slug : null };
}

export async function savePresentation(token: string, id: string, revision: unknown, content: EventBrochure) {
  const { file, folders } = await requirePresentation(token, id);
  if (revision !== file.version) throw new ApiError(409, 'Hay una versión más reciente. Recargá antes de guardar.');
  const slug = requireAvailableSlug(content.title, await presentationEntries(token, folders), file.id);
  const saved = await upload(token, content.title, mime, Buffer.from(JSON.stringify(content)), { id: file.id });
  return { content, revision: saved.version, slug };
}
