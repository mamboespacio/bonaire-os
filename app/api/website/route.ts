import type { NextRequest } from 'next/server';
import { ApiError, tokenFor } from '../../../lib/google';
import { initialContent, parseContent, slots, widths } from '../../../lib/website/content';
import { apiFailure, jsonAction, privateHeaders, webp } from '../../../lib/website/http';
import { optimizePhoto, photoPreview } from '../../../lib/website/optimize';
import { browsePhotos, findVariant, folderId, publish, readRevision, requireEditorFolder, saveRevision, validId } from '../../../lib/website/storage';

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
    const draftVariable = 'BONAIRE_CMS_DRAFT_FOLDER_ID';
    const publishedVariable = 'BONAIRE_CMS_PUBLIC_FOLDER_ID';
    const draftFolder = folderId(draftVariable);
    const publishedFolder = folderId(publishedVariable);
    await Promise.all([
      requireEditorFolder(token, draftFolder, draftVariable),
      requireEditorFolder(token, publishedFolder, publishedVariable),
    ]);
    const [draft, published] = await Promise.all([
      readRevision(token, draftFolder, 'draft'),
      readRevision(token, publishedFolder, 'published'),
    ]);
    return Response.json({
      content: draft?.content ?? published?.content ?? initialContent,
      revision: draft?.id ?? null, publishedAt: published?.date ?? null,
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
    if (input.action === 'optimize' && validId(input.id)) {
      return Response.json({ asset: await optimizePhoto(token, input.id) }, { headers: privateHeaders });
    }
    if (input.action !== 'save' && input.action !== 'publish') throw new ApiError(400, 'Acción de Website inválida.');
    const parent = folderId('BONAIRE_CMS_DRAFT_FOLDER_ID');
    const draft = await readRevision(token, parent, 'draft');
    if (input.revision !== (draft?.id ?? null)) throw new ApiError(409, 'Hay un borrador más reciente. Recargá la página antes de continuar.');
    if (input.action === 'publish') {
      if (!draft) throw new ApiError(409, 'Guardá un borrador antes de publicar.');
      const saved = await publish(token, draft.content);
      return Response.json({ publishedAt: saved.createdTime }, { headers: privateHeaders });
    }
    let content;
    try {
      content = parseContent(input.content);
    } catch {
      throw new ApiError(400, 'Revisá los textos y las imágenes del borrador.');
    }
    for (const asset of new Set(slots.flatMap(slot => content.images[slot].asset ?? []))) {
      if (!(await Promise.all(widths.map(width => findVariant(token, parent, asset, width)))).every(Boolean)) {
        throw new ApiError(400, 'Falta una variante de la foto. Volvé a seleccionarla.');
      }
    }
    const saved = await saveRevision(token, parent, 'draft', content);
    return Response.json({ revision: saved.id }, { headers: privateHeaders });
  } catch (error) {
    return apiFailure(error);
  }
}
