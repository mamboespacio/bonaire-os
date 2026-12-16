import type { NextRequest } from 'next/server';
import { ApiError } from '../../../lib/google';
import { readPublicShare } from '../../../lib/public-presentations';
import { renderPresentationDocument } from '../../../lib/website/presentation';

export async function GET(req: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  try {
    const snapshot = await readPublicShare((await params).key);
    const response = await renderPresentationDocument(snapshot.content, snapshot.organizations,
      req.nextUrl.searchParams.get('format') === 'pdf' ? 'pdf' : 'html');
    response.headers.set('Referrer-Policy', 'no-referrer');
    return response;
  } catch (error) {
    const missing = error instanceof ApiError && error.status === 404;
    return new Response(missing ? 'Presentación no disponible.' : 'No se pudo abrir la presentación.', {
      status: missing ? 404 : 503, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
    });
  }
}
