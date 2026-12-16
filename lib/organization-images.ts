import sharp from 'sharp';
import { ApiError, drive, google, listChildren, type FileEntry } from './google';
import { eventRoot, folderMime } from './events';
import { organizationImagePath, organizationUploadLimit } from './organization-image-ref';
import { download, upload } from './website/storage';

const marker = { bonaireOrganizationImage: '1' };

async function imageFolders(token: string) {
  return (await listChildren(token, eventRoot())).filter(file =>
    file.mimeType === folderMime && file.appProperties?.bonaireOrganizationImages === '1');
}

export async function saveOrganizationImage(token: string, file: File) {
  if (file.size > organizationUploadLimit) throw new ApiError(413, 'La imagen puede pesar hasta 4 MB.');
  let bytes;
  try {
    const input = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 30_000_000 });
    const { format } = await input.metadata();
    if (!format || !['jpeg', 'png', 'webp', 'avif', 'heif'].includes(format)) throw new Error('unsupported format');
    bytes = await input.rotate().resize({ width: 1000, height: 1000, fit: 'inside', withoutEnlargement: true }).webp({ quality: 87 }).toBuffer();
  } catch {
    throw new ApiError(422, 'Elegí una imagen válida en PNG, JPEG, WebP o AVIF.');
  }
  let folder = (await imageFolders(token))[0];
  if (!folder) {
    folder = await google<FileEntry>(token, `${drive}?fields=id&supportsAllDrives=true`, 'POST', {
      name: 'Imágenes de Sponsors y Partners', mimeType: folderMime, parents: [eventRoot()],
      appProperties: { bonaireOrganizationImages: '1' },
    });
  }
  const name = (file.name.replace(/\.[^.]+$/, '').slice(0, 100) || 'Imagen') + '.webp';
  const saved = await upload(token, name, 'image/webp', bytes, { parent: folder.id, appProperties: marker });
  return organizationImagePath(saved.id);
}

export async function requireOrganizationImage(token: string, id: string) {
  if (!/^[\w-]{1,150}$/.test(id)) throw new ApiError(404, 'Imagen no encontrada.');
  const [file, folders] = await Promise.all([
    google<FileEntry & { trashed?: boolean }>(token, `${drive}/${id}?supportsAllDrives=true&fields=id,mimeType,parents,trashed,appProperties`),
    imageFolders(token),
  ]);
  if (file.trashed || file.mimeType !== 'image/webp' || file.appProperties?.bonaireOrganizationImage !== '1' ||
      !folders.some(folder => file.parents?.includes(folder.id))) throw new ApiError(404, 'Imagen no encontrada.');
}

export async function organizationImage(token: string, id: string) {
  await requireOrganizationImage(token, id);
  return download(token, id, 2 * 1024 * 1024);
}
