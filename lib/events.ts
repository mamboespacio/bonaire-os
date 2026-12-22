import type { NextRequest } from 'next/server';
import { ApiError, listChildren, type FileEntry } from './google';

export const folderMime = 'application/vnd.google-apps.folder';

export function eventRoot() {
  const root = process.env.BONAIRE_FOLDER_ID;
  if (!root) throw new ApiError(503, 'Configurá BONAIRE_FOLDER_ID.');
  return root;
}

export function isEventFolder(file: FileEntry) {
  // Operaciones contiene exclusivamente carpetas de eventos y algunas carpetas
  // administrativas que no deben aparecer en el archivo.
  return file.mimeType === folderMime &&
    !/^00\s*[—-]\s*Templates$|^01\s*[—-]\s*Templates$|^stock$|^bonaire os$/i.test(file.name);
}

export async function requireEvent(token: string, id: string) {
  const event = (await listChildren(token, eventRoot())).find(file => file.id === id && isEventFolder(file));
  if (!event) throw new ApiError(404, 'No se encontró el evento en la carpeta de Bonaire.');
  return event;
}

export function requireOsOrigin(req: NextRequest) {
  const expected = process.env.NEXTAUTH_URL;
  if (!expected || req.headers.get('origin') !== new URL(expected).origin) throw new ApiError(403, 'Origen no autorizado.');
}
