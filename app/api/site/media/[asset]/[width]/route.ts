import type { NextRequest } from 'next/server';
import { slots } from '../../../../../../lib/website/content';
import { mediaParams, webp } from '../../../../../../lib/website/http';
import { download, findVariant, folderId, getPublished, publicationReader } from '../../../../../../lib/website/storage';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: Promise<{ asset: string; width: string }> }) {
  try {
    const { asset, width } = mediaParams(await params);
    const published = await getPublished();
    if (published && slots.some(slot => published.content.images[slot].asset === asset)) {
      const reader = await publicationReader();
      const file = await findVariant(reader, folderId('BONAIRE_CMS_PUBLIC_FOLDER_ID'), asset, width);
      if (file) {
        const headers = { 'Cache-Control': 'public, max-age=60, must-revalidate', ETag: `"${file.md5Checksum || file.id}"` };
        if (req.headers.get('if-none-match') === headers.ETag) return new Response(null, { status: 304, headers });
        return webp(await download(reader, file.id, 8 * 1024 * 1024), headers);
      }
    }
  } catch (error) {
    if (!(error instanceof Error && 'status' in error && error.status === 404)) {
      return new Response(null, { status: 503, headers: { 'Cache-Control': 'no-store' } });
    }
  }
  return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
}
