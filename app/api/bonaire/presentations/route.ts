import type { NextRequest } from 'next/server';
import { ApiError, tokenFor } from '../../../../lib/google';
import { requireOsOrigin } from '../../../../lib/events';
import { createPresentation, listPresentations } from '../../../../lib/presentations';
import { apiFailure, privateHeaders } from '../../../../lib/website/http';

export async function GET(req: NextRequest) {
  try {
    const token = await tokenFor(req);
    return Response.json({ presentations: await listPresentations(token) }, { headers: privateHeaders });
  } catch (error) {
    return apiFailure(error, 'No se pudieron abrir las presentaciones en Drive.');
  }
}

export async function POST(req: NextRequest) {
  try {
    requireOsOrigin(req);
    const token = await tokenFor(req);
    const input = await req.json().catch(() => null);
    const name = typeof input?.name === 'string' ? input.name.trim() : '';
    if (!name || name.length > 120) throw new ApiError(400, 'Ingresá un título de hasta 120 caracteres.');
    const file = await createPresentation(token, name);
    return Response.json({ id: file.id }, { status: 201, headers: privateHeaders });
  } catch (error) {
    return apiFailure(error, 'No se pudo crear la presentación en Drive.');
  }
}
