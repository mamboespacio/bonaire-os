import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { ApiError } from '../google';
import { widths } from './content';
import { download, findVariant, folderId, photoEntry, photoLimit, writeVariant } from './storage';

async function sourcePhoto(token: string, id: string) {
  const photo = await photoEntry(token, id, false);
  if (Number(photo.size) > photoLimit) throw new ApiError(413, 'Elegí una foto de hasta 50 MB.');
  return download(token, id, photoLimit);
}

async function webp(bytes: Buffer, width: number) {
  return sharp(bytes, { limitInputPixels: 80_000_000 })
    .rotate().resize({ width }).webp({ quality: 82 }).toBuffer()
    .catch(() => { throw new ApiError(422, 'Google entregó un formato de foto incompatible o demasiado grande.'); });
}

export async function photoPreview(token: string, id: string) {
  return webp(await sourcePhoto(token, id), 480);
}

export async function optimizePhoto(token: string, id: string) {
  const bytes = await sourcePhoto(token, id);
  const asset = createHash('sha256').update('bonaire-variant-v1\0').update(bytes).digest('hex');
  const folder = folderId('BONAIRE_CMS_DRAFT_FOLDER_ID');
  for (const width of widths) {
    if (await findVariant(token, folder, asset, width)) continue;
    const optimized = await webp(bytes, width);
    await writeVariant(token, folder, asset, width, optimized);
  }
  return asset;
}
