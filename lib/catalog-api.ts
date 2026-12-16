import type { NextRequest } from 'next/server';
import { organizationImageId } from './organization-image-ref';
import { requireOrganizationImage } from './organization-images';
import { requireOsOrigin } from './events';
import { parseBrochureOrganization } from './event-brochure';
import { ApiError, tokenFor } from './google';
import { isOrganizationKind, listCatalog, saveCatalogEntry, type OrganizationKind } from './presentation-organizations';
import { apiFailure, privateHeaders } from './website/http';

export async function getCatalog(req: NextRequest, kind?: OrganizationKind) {
  try {
    const entries = await listCatalog(await tokenFor(req), kind);
    return Response.json({ entries }, { headers: privateHeaders });
  } catch (error) {
    return apiFailure(error, 'No se pudo abrir el catálogo en Drive.');
  }
}

export async function postCatalog(req: NextRequest, category?: OrganizationKind) {
  try {
    requireOsOrigin(req);
    const token = await tokenFor(req);
    const input = await req.json().catch(() => null);
    const kind = category ?? input?.kind;
    if (!isOrganizationKind(kind) || (input?.id !== undefined &&
      (typeof input.id !== 'string' || !/^[\w-]{1,150}$/.test(input.id)))) {
      throw new ApiError(400, 'Revisá la entrada del catálogo.');
    }
    let entry;
    try {
      entry = parseBrochureOrganization(input, kind === 'partner');
    } catch {
      throw new ApiError(400, 'Completá los campos y usá enlaces HTTPS para la imagen y el sitio.');
    }
    const imageId = organizationImageId(entry.image);
    if (imageId) await requireOrganizationImage(token, imageId);
    const saved = await saveCatalogEntry(token, kind, entry, input?.id);
    return Response.json(saved, { status: input?.id ? 200 : 201, headers: privateHeaders });
  } catch (error) {
    return apiFailure(error, 'No se pudo guardar la entrada en Drive.');
  }
}
