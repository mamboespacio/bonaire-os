import type { NextRequest } from 'next/server';
import { ApiError, tokenFor } from '../../lib/google';
import { isPresentationSlug, presentationBySlug } from '../../lib/presentations';
import { apiFailure } from '../../lib/website/http';
import { renderPresentation } from '../../lib/website/presentation';

export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await params;
    if (!isPresentationSlug(slug)) throw new ApiError(404, 'Presentación no encontrada.');
    const token = await tokenFor(req);
    const presentation = await presentationBySlug(token, slug);
    return await renderPresentation(token, presentation, req.nextUrl.searchParams.get('format') === 'pdf' ? 'pdf' : 'html');
  } catch (error) {
    return apiFailure(error, 'No se pudo abrir la presentación.');
  }
}
