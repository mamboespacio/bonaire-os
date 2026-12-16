import { validateCatalogSelection } from '../../../../../lib/presentation-organizations';
import { renderPresentation } from '../../../../../lib/website/presentation';
import type { NextRequest } from 'next/server';
import { ApiError, tokenFor } from '../../../../../lib/google';
import { requireOsOrigin } from '../../../../../lib/events';
import { parseBrochure } from '../../../../../lib/event-brochure';
import { readPresentation, savePresentation } from '../../../../../lib/presentations';
import { apiFailure, privateHeaders } from '../../../../../lib/website/http';

type Context = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Context) {
  try {
    const token = await tokenFor(req);
    const data = await readPresentation(token, (await params).id);
    const format = req.nextUrl.searchParams.get('format');
    if (format === 'html' || format === 'pdf') return await renderPresentation(token, data.content, format);
    return Response.json(data, { headers: privateHeaders });
  } catch (error) {
    return apiFailure(error, 'No se pudo leer la presentación en Drive.');
  }
}

export async function POST(req: NextRequest, { params }: Context) {
  try {
    requireOsOrigin(req);
    const token = await tokenFor(req);
    const input = await req.json().catch(() => null);
    let content;
    try {
      content = parseBrochure(input?.content, false);
    } catch {
      throw new ApiError(400, 'Revisá el título y los textos de la presentación.');
    }
    await validateCatalogSelection(token, content);
    const data = await savePresentation(token, (await params).id, input.revision, content);
    return Response.json(data, { headers: privateHeaders });
  } catch (error) {
    return apiFailure(error, 'No se pudo guardar la presentación en Drive.');
  }
}
