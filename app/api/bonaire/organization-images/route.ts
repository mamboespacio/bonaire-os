import type { NextRequest } from 'next/server';
import { requireOsOrigin } from '../../../../lib/events';
import { ApiError, tokenFor } from '../../../../lib/google';
import { saveOrganizationImage } from '../../../../lib/organization-images';
import { apiFailure, privateHeaders } from '../../../../lib/website/http';

export async function POST(req: NextRequest) {
  try {
    requireOsOrigin(req);
    const token = await tokenFor(req);
    const data = await req.formData().catch(() => null);
    const image = data?.get('image');
    if (!(image instanceof File) || !image.size) throw new ApiError(400, 'Elegí un archivo de imagen.');
    return Response.json({ image: await saveOrganizationImage(token, image) }, { status: 201, headers: privateHeaders });
  } catch (error) {
    return apiFailure(error, 'No se pudo subir la imagen a Drive.');
  }
}
