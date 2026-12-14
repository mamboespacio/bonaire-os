import type { NextRequest } from 'next/server';
import { ApiError, tokenFor } from '../../../lib/google';
import { initialContent, parseContent, slots, widths } from '../../../lib/website/content';
import { apiFailure, jsonAction, privateHeaders, webp } from '../../../lib/website/http';
import { optimizePhoto, photoPreview } from '../../../lib/website/optimize';
import { browsePhotos, checkPublicFolder, findVariant, folderId, publicationReader, publish, readPublication, requireEditorFolder, validId } from '../../../lib/website/storage';

export const maxDuration = 60;

export async function GET(req: NextRequest) {
  try {
    const token = await tokenFor(req);
    const query = req.nextUrl.searchParams;
    const mode = query.get('mode');
    if (mode === 'thumbnail') {
      const id = query.get('photo');
      if (!validId(id)) throw new ApiError(400, 'Identificador de foto inválido.');
      return webp(await photoPreview(token, id), privateHeaders);
    }
    if (mode === 'photos') {
      const parent = query.get('folder') || folderId('BONAIRE_FOLDER_ID');
      const data = await browsePhotos(token, parent, query.get('page') ?? undefined);
      return Response.json(data, { headers: privateHeaders });
    }
    const variable = 'BONAIRE_CMS_PUBLIC_FOLDER_ID';
    const parent = folderId(variable);
    await requireEditorFolder(token, parent, variable);
    const published = await readPublication(token, parent);
    return Response.json({
      content: published?.content ?? initialContent,
      revision: published?.id ?? null, publishedAt: published?.date ?? null,
    }, { headers: privateHeaders });
  } catch (error) {
    return apiFailure(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const token = await tokenFor(req);
    const input = await jsonAction(req);
    if (!input || typeof input !== 'object') throw new ApiError(400, 'Acción de Website inválida.');
    if (input.action !== 'publish') throw new ApiError(400, 'Acción de Website inválida.');
    const parent = folderId('BONAIRE_CMS_PUBLIC_FOLDER_ID');
    const current = await readPublication(token, parent);
    const revision = current?.id ?? null;
    if (input.revision !== revision) throw new ApiError(409, 'Hay una publicación más reciente. Recargá la página antes de publicar.');

    let content;
    try {
      content = parseContent(input.content);
    } catch {
      throw new ApiError(400, 'Revisá los textos y las imágenes antes de publicar.');
    }
    if (!input.photos || typeof input.photos !== 'object' || Array.isArray(input.photos)) {
      throw new ApiError(400, 'Selección de fotos inválida.');
    }
    for (const slot of slots) {
      const original: unknown = input.photos[slot];
      if (original !== undefined && !validId(original)) throw new ApiError(400, 'Identificador de foto inválido.');
      const { asset } = content.images[slot];
      if (asset && asset !== current?.content.images[slot].asset) throw new ApiError(400, 'Seleccioná la foto original desde Drive.');
    }

    const reader = await publicationReader();
    await checkPublicFolder(reader, parent);
    const optimized = new Map<string, string>();
    for (const slot of slots) {
      const original: unknown = input.photos[slot];
      if (!validId(original)) continue;
      let asset = optimized.get(original);
      if (!asset) {
        asset = await optimizePhoto(token, parent, original);
        optimized.set(original, asset);
      }
      content.images[slot].asset = asset;
    }
    const assets = new Set(slots.flatMap(slot => content.images[slot].asset ?? []));
    for (const asset of assets) {
      const variants = await Promise.all(widths.map(width => findVariant(reader, parent, asset, width)));
      if (variants.some(variant => !variant)) throw new ApiError(409, 'Falta una variante de una foto. Volvé a seleccionarla antes de publicar.');
    }
    const saved = await publish(token, parent, content, revision);
    return Response.json({ content, revision: saved.id, publishedAt: saved.createdTime }, { headers: privateHeaders });
  } catch (error) {
    return apiFailure(error);
  }
}
