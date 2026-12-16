import type { NextRequest } from 'next/server';
import { tokenFor } from '../../../../../lib/google';
import { organizationImage } from '../../../../../lib/organization-images';
import { apiFailure, privateHeaders, webp } from '../../../../../lib/website/http';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const token = await tokenFor(req);
    return webp(await organizationImage(token, (await params).id), privateHeaders);
  } catch (error) {
    return apiFailure(error, 'No se pudo abrir la imagen.');
  }
}
