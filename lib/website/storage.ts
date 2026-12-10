import { createSign, randomUUID } from 'node:crypto';
import { unstable_cache, revalidateTag } from 'next/cache';
import { ApiError, drive, google } from '../google';
import { WebsiteSetupError } from './http';
import { parseContent, slots, widths, type WebsiteContent, type Width } from './content';

const folderMime = 'application/vnd.google-apps.folder';
const uploadUrl = 'https://www.googleapis.com/upload/drive/v3/files';
const fields = 'id,name,mimeType,parents,trashed,size,createdTime,md5Checksum,properties';
type DriveFile = {
  id: string; name: string; mimeType: string; parents?: string[]; trashed?: boolean;
  size?: string; createdTime: string; md5Checksum?: string; properties?: Record<string, string>;
};
const driveId = /^[\w-]{1,150}$/;
export const photoTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/heic', 'image/heif', 'image/tiff'];
export const photoLimit = 50 * 1024 * 1024;
const publicationTag = 'bonaire-website-publication';

export function validId(id: unknown): id is string {
  return typeof id === 'string' && driveId.test(id);
}

type FolderVariable = 'BONAIRE_FOLDER_ID' | 'BONAIRE_CMS_DRAFT_FOLDER_ID' | 'BONAIRE_CMS_PUBLIC_FOLDER_ID';

export function folderId(name: FolderVariable) {
  const id = process.env[name];
  if (!validId(id)) throw new WebsiteSetupError(`Configurá ${name} en Vercel con el ID de la carpeta de Drive, sin la URL completa. Aplicá la variable al Preview de staging y redesplegá.`);
  const configured = [
    process.env.BONAIRE_FOLDER_ID,
    process.env.BONAIRE_CMS_DRAFT_FOLDER_ID,
    process.env.BONAIRE_CMS_PUBLIC_FOLDER_ID,
  ].filter(Boolean);
  if (new Set(configured).size !== configured.length) {
    throw new WebsiteSetupError('Usá tres carpetas distintas para Sandbox, borradores y publicaciones.');
  }
  return id;
}

export async function requireEditorFolder(token: string, id: string, variable: FolderVariable) {
  type EditorFolder = DriveFile & { capabilities?: { canAddChildren?: boolean } };
  try {
    const file = await google<EditorFolder>(token, `${drive}/${id}?supportsAllDrives=true&fields=id,mimeType,trashed,capabilities(canAddChildren)`);
    if (file.trashed || file.mimeType !== folderMime) {
      throw new WebsiteSetupError(`El ID de ${variable} debe apuntar a una carpeta activa de Drive.`);
    }
    if (file.capabilities?.canAddChildren !== true) {
      throw new WebsiteSetupError(`Tu cuenta de Google necesita permiso de edición en la carpeta de ${variable}.`);
    }
  } catch (error) {
    if (error instanceof ApiError && (error.status === 403 || error.status === 404)) {
      throw new WebsiteSetupError(`Drive no encuentra la carpeta de ${variable} o tu cuenta no tiene acceso. Revisá el ID y compartí la carpeta con tu cuenta como editora.`);
    }
    throw error;
  }
}

export async function photoEntry(token: string, id: string, wantFolder: boolean) {
  const root = folderId('BONAIRE_FOLDER_ID');
  const blocked = [folderId('BONAIRE_CMS_DRAFT_FOLDER_ID'), folderId('BONAIRE_CMS_PUBLIC_FOLDER_ID')];
  if (!validId(id)) throw new ApiError(400, 'Identificador de Drive inválido.');
  let current: string | undefined = id;
  let original: DriveFile | undefined;
  for (let depth = 0; current && depth < 40; depth++) {
    if (blocked.includes(current)) break;
    const entry: DriveFile = await google(token, `${drive}/${current}?supportsAllDrives=true&fields=${fields}`);
    if (entry.trashed) break;
    original ??= entry;
    if (entry.id === root) {
      if (wantFolder ? original.mimeType !== folderMime : !photoTypes.includes(original.mimeType)) break;
      return original;
    }
    current = entry.parents?.[0];
  }
  throw new ApiError(404, 'La foto o carpeta no está disponible en el Sandbox.');
}

async function files(token: string, parent: string, filter: string, orderBy = 'name', pageSize = '100', cursor?: string) {
  const query = new URLSearchParams({
    q: `'${parent}' in parents and trashed=false and (${filter})`,
    fields: `nextPageToken,files(${fields})`, orderBy, pageSize,
    supportsAllDrives: 'true', includeItemsFromAllDrives: 'true',
  });
  if (cursor) query.set('pageToken', cursor);
  return google<{ files: DriveFile[]; nextPageToken?: string }>(token, `${drive}?${query}`);
}

export async function browsePhotos(token: string, parent: string, cursor?: string) {
  await photoEntry(token, parent, true);
  const result = await files(token, parent, [folderMime, ...photoTypes].map(mime => `mimeType='${mime}'`).join(' or '), 'folder,name', '100', cursor);
  const folders = [folderId('BONAIRE_CMS_DRAFT_FOLDER_ID'), folderId('BONAIRE_CMS_PUBLIC_FOLDER_ID')];
  return {
    entries: result.files.filter(file => !folders.includes(file.id)).map(file => ({
      id: file.id, name: file.name, folder: file.mimeType === folderMime,
    })),
    nextPage: result.nextPageToken,
  };
}

export async function download(token: string, id: string, limit: number) {
  const res = await fetch(`${drive}/${encodeURIComponent(id)}?alt=media&supportsAllDrives=true`, {
    headers: { Authorization: `Bearer ${token}` }, cache: 'no-store',
  });
  if (!res.ok || !res.body) throw new ApiError(502, 'Drive no pudo entregar el archivo.');
  if (Number(res.headers.get('content-length')) > limit) {
    await res.body.cancel();
    throw new ApiError(413, 'El archivo excede el tamaño permitido.');
  }
  const reader = res.body.getReader();
  const chunks: Buffer[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new ApiError(413, 'El archivo excede el tamaño permitido.');
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks, size);
}

export async function upload(token: string, parent: string, name: string, mime: string, bytes: Buffer, properties?: Record<string, string>) {
  const boundary = randomUUID();
  const data = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name, parents: [parent], mimeType: mime, properties })}\r\n--${boundary}\r\nContent-Type: ${mime}\r\n\r\n`),
    bytes, Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);
  const result = await fetch(`${uploadUrl}?uploadType=multipart&supportsAllDrives=true&fields=id,createdTime`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': `multipart/related; boundary=${boundary}` },
    body: new Uint8Array(data), cache: 'no-store',
  });
  if (!result.ok) throw new ApiError(502, 'Drive no pudo guardar el archivo. Revisá los permisos de edición.');
  return (await result.json()) as { id: string; createdTime: string };
}

export async function readRevision(token: string, parent: string, kind: 'draft' | 'published') {
  const name = `homepage.${kind}.json`;
  const result = await files(token, parent, `name='${name}' and mimeType='application/json' and properties has { key='website' and value='${kind}' }`, 'createdTime desc,name', '1');
  const file = result.files[0];
  if (!file) return null;
  const bytes = await download(token, file.id, 1024 * 1024);
  return { id: file.id, date: file.createdTime, content: parseContent(JSON.parse(bytes.toString('utf8'))) };
}

export function saveRevision(token: string, parent: string, kind: 'draft' | 'published', content: WebsiteContent) {
  return upload(token, parent, `homepage.${kind}.json`, 'application/json', Buffer.from(JSON.stringify(content)), { website: kind });
}

export async function findVariant(token: string, parent: string, asset: string, width: Width) {
  const result = await files(token, parent, `name='${asset}-${width}.webp' and mimeType='image/webp' and properties has { key='website' and value='variant-v1' }`, 'createdTime,name', '1');
  return result.files[0];
}

export async function writeVariant(token: string, parent: string, asset: string, width: Width, bytes: Buffer) {
  return upload(token, parent, `${asset}-${width}.webp`, 'image/webp', bytes, { website: 'variant-v1' });
}

let readerToken: { token: string; expires: number } | undefined;

export async function publicationReader() {
  if (readerToken && readerToken.expires > Date.now()) return readerToken.token;
  const email = process.env.BONAIRE_CMS_READER_EMAIL;
  const key = process.env.BONAIRE_CMS_READER_PRIVATE_KEY;
  if (!email || !key) throw new WebsiteSetupError('Para publicar, configurá BONAIRE_CMS_READER_EMAIL y BONAIRE_CMS_READER_PRIVATE_KEY en el Preview de staging.');
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const endpoint = 'https://oauth2.googleapis.com/token';
  const claims = encode({
    iss: email, aud: endpoint, scope: 'https://www.googleapis.com/auth/drive.readonly',
    iat: now, exp: now + 3600,
  });
  const payload = `${encode({ alg: 'RS256', typ: 'JWT' })}.${claims}`;
  const signature = createSign('RSA-SHA256').update(payload).sign(key.replaceAll('\\n', '\n'), 'base64url');
  const res = await fetch(endpoint, {
    method: 'POST', body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${payload}.${signature}`,
    }), cache: 'no-store',
  });
  const data = await res.json();
  if (!res.ok || typeof data.access_token !== 'string') throw new ApiError(503, 'Google rechazó la cuenta de lectura de Website.');
  readerToken = { token: data.access_token, expires: Date.now() + (Number(data.expires_in) - 60) * 1000 };
  return readerToken.token;
}

export async function checkPublicFolder(reader: string, parent: string) {
  const file = await google<DriveFile>(reader, `${drive}/${parent}?supportsAllDrives=true&fields=${fields}`);
  if (file.trashed || file.mimeType !== folderMime) throw new ApiError(503, 'La carpeta de publicación no está disponible.');
}

export function getPublished() {
  if (!process.env.BONAIRE_CMS_PUBLIC_FOLDER_ID) return Promise.resolve(null);
  const parent = folderId('BONAIRE_CMS_PUBLIC_FOLDER_ID');
  return unstable_cache(async () => {
    const reader = await publicationReader();
    await checkPublicFolder(reader, parent);
    return readRevision(reader, parent, 'published');
  }, ['website-published-v1', parent], { revalidate: 60, tags: [publicationTag] })();
}

export async function publish(token: string, content: WebsiteContent) {
  const parent = folderId('BONAIRE_CMS_PUBLIC_FOLDER_ID');
  const draft = folderId('BONAIRE_CMS_DRAFT_FOLDER_ID');
  const reader = await publicationReader();
  await checkPublicFolder(reader, parent);
  const assets = new Set(slots.flatMap(slot => content.images[slot].asset ?? []));
  for (const asset of assets) {
    for (const width of widths) {
      const staged = await findVariant(token, draft, asset, width);
      if (!staged) throw new ApiError(409, 'Falta una variante de la foto. Volvé a seleccionarla.');
      const existing = await findVariant(reader, parent, asset, width);
      if (existing?.md5Checksum && existing.md5Checksum === staged.md5Checksum) continue;
      if (existing) throw new ApiError(409, 'La variante publicada no coincide con la foto preparada.');
      const bytes = await download(token, staged.id, 8 * 1024 * 1024);
      const saved = await writeVariant(token, parent, asset, width, bytes);
      await google(reader, `${drive}/${saved.id}?supportsAllDrives=true&fields=id`);
    }
  }
  const saved = await saveRevision(token, parent, 'published', content);
  revalidateTag(publicationTag);
  return saved;
}
