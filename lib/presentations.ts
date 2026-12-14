import { ApiError, drive, google, listChildren, type FileEntry } from './google';
import { eventRoot, folderMime } from './events';
import { download, upload } from './website/storage';
import { brochureFields, parseBrochure, type EventBrochure } from './event-brochure';

const folderMarker = 'bonairePresentations';
const mime = 'application/json';
const fileMarker = { bonairePresentation: '1' };
type PresentationFile = Pick<FileEntry, 'id' | 'name'> & { version: string };

async function presentationFolders(token: string) {
  return (await listChildren(token, eventRoot())).filter(file =>
    file.mimeType === folderMime && file.appProperties?.[folderMarker] === '1');
}

export async function listPresentations(token: string) {
  const folders = await presentationFolders(token);
  const groups = await Promise.all(folders.map(folder => listChildren(token, folder.id)));
  return groups.flat().filter(file => file.mimeType === mime && file.appProperties?.bonairePresentation === '1')
    .map(({ id, name }) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

export async function createPresentation(token: string, title: string) {
  let folder = (await presentationFolders(token))[0];
  if (!folder) {
    folder = await google<FileEntry>(token, `${drive}?fields=id&supportsAllDrives=true`, 'POST', {
      name: 'Presentaciones', mimeType: folderMime, parents: [eventRoot()], appProperties: { [folderMarker]: '1' },
    });
  }
  const content = Object.fromEntries(brochureFields.map(({ key }) => [key, key === 'title' ? title : ''])) as EventBrochure;
  return upload(token, title, mime, Buffer.from(JSON.stringify(content)), { parent: folder.id, appProperties: fileMarker });
}

async function requirePresentation(token: string, id: string) {
  if (!/^[\w-]{1,150}$/.test(id)) throw new ApiError(404, 'Presentación no encontrada.');
  const file = await google<FileEntry & PresentationFile & { trashed?: boolean }>(token,
    `${drive}/${id}?supportsAllDrives=true&fields=id,name,mimeType,parents,trashed,version,appProperties`);
  if (file.trashed || file.mimeType !== mime || file.appProperties?.bonairePresentation !== '1' ||
      !(await presentationFolders(token)).some(folder => file.parents?.includes(folder.id))) {
    throw new ApiError(404, 'Presentación no encontrada.');
  }
  return file;
}

export async function readPresentation(token: string, id: string) {
  const file = await requirePresentation(token, id);
  const bytes = await download(token, file.id, 32 * 1024);
  return { content: parseBrochure(JSON.parse(bytes.toString('utf8')), false), revision: file.version };
}

export async function savePresentation(token: string, id: string, revision: unknown, content: EventBrochure) {
  const file = await requirePresentation(token, id);
  if (revision !== file.version) throw new ApiError(409, 'Hay una versión más reciente. Recargá antes de guardar.');
  const saved = await upload(token, content.title, mime, Buffer.from(JSON.stringify(content)), { id: file.id });
  return { content, revision: saved.version };
}
