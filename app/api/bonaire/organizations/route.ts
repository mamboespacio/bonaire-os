import type { NextRequest } from 'next/server';
import { requireOsOrigin } from '../../../../lib/events';
import { parseBrochureOrganization } from '../../../../lib/event-brochure';
import { ApiError, tokenFor } from '../../../../lib/google';
import { isOrganizationKind, listCatalog, saveCatalogEntry } from '../../../../lib/presentation-organizations';
import { apiFailure, privateHeaders } from '../../../../lib/website/http';

export async function GET(req: NextRequest) {
  try {
    const entries = await listCatalog(await tokenFor(req));
    return Response.json({ entries }, { headers: privateHeaders });
  } catch (error) {
    return apiFailure(error, 'No se pudo abrir el catálogo en Drive.');
  }
}

export async function POST(req: NextRequest) {
  try {
    requireOsOrigin(req);
    const token = await tokenFor(req);
    const input = await req.json().catch(() => null);
    if (!isOrganizationKind(input?.kind) || (input.id !== undefined && !/^[\w-]{1,150}$/.test(input.id))) {
      throw new ApiError(400, 'Revisá la entrada del catálogo.');
    }
    let entry;
    try {
      entry = parseBrochureOrganization(input, input.kind === 'partner');
    } catch {
      throw new ApiError(400, 'Completá los campos y usá enlaces HTTPS para la imagen y el sitio.');
    }
    const saved = await saveCatalogEntry(token, input.kind, entry, input.id);
    return Response.json(saved, { status: input.id ? 200 : 201, headers: privateHeaders });
  } catch (error) {
    return apiFailure(error, 'No se pudo guardar la entrada en Drive.');
  }
}
