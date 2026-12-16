import { ApiError, drive, google } from '../../../../../lib/google';
import { readPublicShare } from '../../../../../lib/public-presentations';
import { webp } from '../../../../../lib/website/http';
import { download } from '../../../../../lib/website/storage';

export async function GET(_req: Request, { params }: { params: Promise<{ key: string; id: string }> }) {
  try {
    const { key, id } = await params;
    const match = /^(0|[1-9]\d{0,2})-([\w-]{1,150})$/.exec(id);
    if (!match) throw new ApiError(404, 'Imagen no disponible.');
    const { reader, parent, assets } = await readPublicShare(key);
    const asset = assets[Number(match[1])];
    if (!asset || asset !== match[2]) throw new ApiError(404, 'Imagen no disponible.');
    const file = await google<{ mimeType: string; trashed?: boolean; parents?: string[]; properties?: Record<string, string> }>(
      reader, `${drive}/${asset}?supportsAllDrives=true&fields=mimeType,parents,trashed,properties`);
    if (file.trashed || !file.parents?.includes(parent) || file.mimeType !== 'image/webp' || file.properties?.presentationImage !== '1') {
      throw new ApiError(404, 'Imagen no disponible.');
    }
    return webp(await download(reader, asset, 2 * 1024 * 1024), {
      'Cache-Control': 'public, max-age=0, must-revalidate', 'Vercel-CDN-Cache-Control': 'public, s-maxage=30',
    });
  } catch (error) {
    return new Response(null, { status: error instanceof ApiError && error.status === 404 ? 404 : 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
