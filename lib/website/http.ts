import type { NextRequest } from 'next/server';
import { ApiError } from '../google';
import { assetIdPattern, widths } from './content';

export const privateHeaders = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };

export class WebsiteSetupError extends ApiError {
  constructor(message: string) {
    super(503, message);
  }
}

export function apiFailure(error: unknown) {
  const status = error instanceof ApiError ? error.status : 500;
  const message = error instanceof WebsiteSetupError || (error instanceof ApiError && status < 500)
    ? error.message : 'No se pudo completar la operación de Website. Revisá la configuración y permisos de Drive.';
  if (status >= 500) console.error(error instanceof WebsiteSetupError ? error.message : 'Website: error de configuración o acceso a Drive.');
  return Response.json({ error: message }, { status, headers: privateHeaders });
}

export async function jsonAction(req: NextRequest) {
  if (req.headers.get('x-bonaire-website') !== '1' ||
      !req.headers.get('content-type')?.startsWith('application/json') ||
      ['cross-site', 'same-site'].includes(req.headers.get('sec-fetch-site') ?? '')) {
    throw new ApiError(403, 'Acción de Website no permitida.');
  }
  if (Number(req.headers.get('content-length')) > 1024 * 1024) throw new ApiError(413, 'El contenido excede el tamaño permitido.');
  try {
    return await req.json();
  } catch {
    throw new ApiError(400, 'Contenido JSON inválido.');
  }
}

export function mediaParams({ asset, width }: { asset: string; width: string }) {
  const variant = widths.find(value => String(value) === width);
  if (!assetIdPattern.test(asset) || !variant) throw new ApiError(404, 'Imagen no encontrada.');
  return { asset, width: variant };
}

export function webp(bytes: Buffer, headers: Record<string, string>) {
  return new Response(new Uint8Array(bytes), {
    headers: { ...headers, 'Content-Type': 'image/webp', 'X-Content-Type-Options': 'nosniff' },
  });
}
