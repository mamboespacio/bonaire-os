import type { NextRequest } from 'next/server';
import { ApiError, tokenFor } from '../../../../../../lib/google';
import { apiFailure, mediaParams, privateHeaders, webp } from '../../../../../../lib/website/http';
import { download, findVariant, folderId } from '../../../../../../lib/website/storage';

export async function GET(req: NextRequest, { params }: { params: Promise<{ asset: string; width: string }> }) {
  try {
    const token = await tokenFor(req);
    const { asset, width } = mediaParams(await params);
    const file = await findVariant(token, folderId('BONAIRE_CMS_DRAFT_FOLDER_ID'), asset, width);
    if (!file) throw new ApiError(404, 'Imagen no encontrada.');
    return webp(await download(token, file.id, 8 * 1024 * 1024), privateHeaders);
  } catch (error) {
    return apiFailure(error);
  }
}
