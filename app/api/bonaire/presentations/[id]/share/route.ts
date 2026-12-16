import type { NextRequest } from 'next/server';
import { requireOsOrigin } from '../../../../../../lib/events';
import { ApiError, tokenFor } from '../../../../../../lib/google';
import { readPresentation } from '../../../../../../lib/presentations';
import { publicLinkFor, publishPresentation, revokePresentation } from '../../../../../../lib/public-presentations';
import { apiFailure, privateHeaders } from '../../../../../../lib/website/http';

type Context = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Context) {
  try {
    const token = await tokenFor(req);
    const { id } = await params;
    await readPresentation(token, id);
    return Response.json({ link: await publicLinkFor(token, id) }, { headers: privateHeaders });
  } catch (error) {
    return apiFailure(error, 'No se pudo consultar el enlace público.');
  }
}

export async function POST(req: NextRequest, { params }: Context) {
  try {
    requireOsOrigin(req);
    const token = await tokenFor(req);
    const { id } = await params;
    const input = await req.json().catch(() => null);
    const presentation = await readPresentation(token, id);
    if (input?.action === 'revoke') {
      await revokePresentation(token, id);
      return Response.json({ link: null }, { headers: privateHeaders });
    }
    if (input?.action !== 'publish') throw new ApiError(400, 'Acción desconocida.');
    if (input.revision !== presentation.revision) throw new ApiError(409, 'Recargá la presentación antes de publicar.');
    const link = await publishPresentation(token, id, presentation.content);
    return Response.json({ link }, { headers: privateHeaders });
  } catch (error) {
    return apiFailure(error, 'No se pudo actualizar el enlace público.');
  }
}
