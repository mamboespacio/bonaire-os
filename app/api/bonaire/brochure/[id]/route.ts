import { validateCatalogSelection } from '../../../../../lib/presentation-organizations';
import { renderPresentation } from '../../../../../lib/website/presentation';
import type { NextRequest } from 'next/server';
import { ApiError, drive, google, tokenFor } from '../../../../../lib/google';
import { requireEvent, requireOsOrigin } from '../../../../../lib/events';
import { brochureFileName, brochureFileLimit, initialBrochure, parseBrochure } from '../../../../../lib/event-brochure';
import { apiFailure, privateHeaders } from '../../../../../lib/website/http';
import { download, upload } from '../../../../../lib/website/storage';

type Context = { params: Promise<{ id: string }> };

async function latestBrochure(token: string, parent: string) {
  const query = new URLSearchParams({
    q: `'${parent}' in parents and trashed=false and name='${brochureFileName}' and mimeType='application/json' and properties has { key='bonaire' and value='event-brochure' }`,
    fields: 'files(id)', orderBy: 'createdTime desc', pageSize: '1',
    supportsAllDrives: 'true', includeItemsFromAllDrives: 'true',
  });
  const { files } = await google<{ files: { id: string }[] }>(token, `${drive}?${query}`);
  return files[0];
}

export async function GET(req: NextRequest, { params }: Context) {
  try {
    const token = await tokenFor(req);
    const event = await requireEvent(token, (await params).id);
    const saved = await latestBrochure(token, event.id);
    const content = saved
      ? parseBrochure(JSON.parse((await download(token, saved.id, brochureFileLimit)).toString('utf8')))
      : initialBrochure(event);
    const format = req.nextUrl.searchParams.get('format');
    if (format === 'html' || format === 'pdf') return await renderPresentation(token, content, format);
    return Response.json({ content, revision: saved?.id ?? null }, { headers: privateHeaders });
  } catch (error) {
    return apiFailure(error, 'No se pudo abrir el brochure en Drive.');
  }
}

export async function POST(req: NextRequest, { params }: Context) {
  try {
    requireOsOrigin(req);
    const token = await tokenFor(req);
    const event = await requireEvent(token, (await params).id);
    let content;
    let input;
    try {
      input = await req.json();
      content = parseBrochure(input?.content);
    } catch (error) {
      throw new ApiError(400, error instanceof Error && error.message.startsWith('Revisá el campo') ? error.message : 'Revisá los datos del brochure.');
    }
    await validateCatalogSelection(token, content);
    const current = await latestBrochure(token, event.id);
    if (input.revision !== (current?.id ?? null)) throw new ApiError(409, 'Hay una versión más reciente. Recargá antes de guardar.');
    const saved = await upload(token, brochureFileName, 'application/json', Buffer.from(JSON.stringify(content)), { parent: event.id, properties: { bonaire: 'event-brochure' } });
    return Response.json({ content, revision: saved.id }, { headers: privateHeaders });
  } catch (error) {
    return apiFailure(error, 'No se pudo guardar el brochure en Drive. Revisá el permiso de edición de la carpeta del evento.');
  }
}
