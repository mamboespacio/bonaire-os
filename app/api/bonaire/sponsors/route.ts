import type { NextRequest } from 'next/server';
import { getCatalog, postCatalog } from '../../../../lib/catalog-api';

export function GET(req: NextRequest) {
  return getCatalog(req, 'sponsor');
}

export function POST(req: NextRequest) {
  return postCatalog(req, 'sponsor');
}
