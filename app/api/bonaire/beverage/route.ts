import { NextRequest, NextResponse } from 'next/server';
import { ApiError, tokenFor, google, drive, sheets, listChildren, type FileEntry } from '../../../../lib/google';
import { requireEvent, requireOsOrigin } from '../../../../lib/events';

export const dynamic = 'force-dynamic';

function fail(error: unknown) {
  return NextResponse.json(
    { error: error instanceof Error ? error.message : 'Error inesperado' },
    { status: error instanceof ApiError ? error.status : 500 }
  );
}

type SheetMeta = { properties: { sheetId: number; title: string; gridProperties?: { rowCount?: number; columnCount?: number } } };
type SpreadsheetMeta = { spreadsheetId: string; properties?: { title?: string }; sheets?: SheetMeta[] };

async function findBeverageSheets(token: string, eventId: string) {
  await requireEvent(token, eventId);
  const files = await listChildren(token, eventId);
  const spreadsheets = files.filter(file => file.mimeType === 'application/vnd.google-apps.spreadsheet');
  const matches: Array<{ file: FileEntry; meta: SpreadsheetMeta; sheet: SheetMeta['properties'] }> = [];
  for (const file of spreadsheets) {
    const meta = await google<SpreadsheetMeta>(
      token,
      `${sheets}/${encodeURIComponent(file.id)}?fields=spreadsheetId,properties(title),sheets(properties(sheetId,title,gridProperties(rowCount,columnCount)))`
    );
    const sheet = meta.sheets?.find(item => item.properties.title.trim().toLowerCase() === 'bebida');
    if (sheet) matches.push({ file, meta, sheet: sheet.properties });
  }
  return matches;
}

const editableHeaders = new Set([
  'item', 'stock', 'sponsor', 'compra', 'conteo', 'abierto',
  'cerrado', 'cocktail', 'backstage', 'devolucion'
]);
function normalize(value: unknown) {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
}
function columnName(index: number) {
  let n = index + 1, out = '';
  while (n > 0) { const r = (n - 1) % 26; out = String.fromCharCode(65 + r) + out; n = Math.floor((n - 1) / 26); }
  return out;
}

export async function GET(req: NextRequest) {
  try {
    const token = await tokenFor(req);
    const eventId = req.nextUrl.searchParams.get('eventId') || '';
    if (!/^[A-Za-z0-9_-]{10,}$/.test(eventId)) throw new ApiError(400, 'Evento inválido.');
    const matches = await findBeverageSheets(token, eventId);
    if (!matches.length) throw new ApiError(404, 'No encontré una planilla del evento con una pestaña llamada Bebida.');
    if (matches.length > 1) {
      return NextResponse.json({ choices: matches.map(({ file, meta }) => ({ id: file.id, name: file.name, title: meta.properties?.title || file.name })) });
    }
    const { file, meta, sheet } = matches[0];
    const range = `'Bebida'!A1:Z${Math.min(sheet.gridProperties?.rowCount || 500, 1000)}`;
    const q = new URLSearchParams({ valueRenderOption: 'UNFORMATTED_VALUE' });
    const data = await google<{ values?: unknown[][]; range?: string }>(
      token,
      `${sheets}/${encodeURIComponent(file.id)}/values/${encodeURIComponent(range)}?${q}`
    );
    return NextResponse.json({
      eventId, spreadsheetId: file.id, spreadsheetName: meta.properties?.title || file.name,
      spreadsheetUrl: file.webViewLink || `https://docs.google.com/spreadsheets/d/${file.id}/edit`,
      sheetId: sheet.sheetId, range: data.range || range, values: data.values || []
    });
  } catch (error) { return fail(error); }
}

export async function POST(req: NextRequest) {
  try {
    requireOsOrigin(req);
    const token = await tokenFor(req);
    const body = await req.json();
    const eventId = String(body.eventId || '');
    const spreadsheetId = String(body.spreadsheetId || '');
    const row = Number(body.row);
    const values = body.values && typeof body.values === 'object' ? body.values as Record<string, unknown> : {};
    if (!/^[A-Za-z0-9_-]{10,}$/.test(eventId) || !/^[A-Za-z0-9_-]{10,}$/.test(spreadsheetId) || !Number.isInteger(row) || row < 2 || row > 1000) {
      throw new ApiError(400, 'Datos de fila inválidos.');
    }
    await requireEvent(token, eventId);
    const files = await listChildren(token, eventId);
    if (!files.some(file => file.id === spreadsheetId && file.mimeType === 'application/vnd.google-apps.spreadsheet')) {
      throw new ApiError(403, 'La planilla no pertenece a esta carpeta de evento.');
    }
    const meta = await google<SpreadsheetMeta>(
      token,
      `${sheets}/${encodeURIComponent(spreadsheetId)}?fields=sheets(properties(sheetId,title,gridProperties(rowCount,columnCount)))`
    );
    const sheet = meta.sheets?.find(item => item.properties.title.trim().toLowerCase() === 'bebida');
    if (!sheet) throw new ApiError(404, 'La planilla ya no contiene la pestaña Bebida.');
    const headerRange = `'Bebida'!A1:Z1`;
    const headerData = await google<{ values?: unknown[][] }>(
      token,
      `${sheets}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(headerRange)}`
    );
    const headers = headerData.values?.[0] || [];
    const updates: Array<{ range: string; values: unknown[][] }> = [];
    for (const [key, value] of Object.entries(values)) {
      const headerIndex = headers.findIndex(header => normalize(header) === normalize(key));
      if (headerIndex < 0 || !editableHeaders.has(normalize(headers[headerIndex]))) continue;
      if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') continue;
      updates.push({ range: `'Bebida'!${columnName(headerIndex)}${row}`, values: [[value]] });
    }
    if (!updates.length) throw new ApiError(400, 'No hay campos editables para guardar.');
    const result = await google<{ totalUpdatedCells?: number }>(
      token,
      `${sheets}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
      'POST',
      { valueInputOption: 'USER_ENTERED', data: updates }
    );
    return NextResponse.json({ saved: true, updatedCells: result.totalUpdatedCells || 0 });
  } catch (error) { return fail(error); }
}
