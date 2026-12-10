import type { NextRequest } from 'next/server';
import { tokenFor } from '../../../../lib/google';
import { initialContent } from '../../../../lib/website/content';
import { apiFailure } from '../../../../lib/website/http';
import { renderLanding } from '../../../../lib/website/render';
import { folderId, readRevision } from '../../../../lib/website/storage';

export async function GET(req: NextRequest) {
  try {
    const token = await tokenFor(req);
    const draft = await readRevision(token, folderId('BONAIRE_CMS_DRAFT_FOLDER_ID'), 'draft');
    return renderLanding(draft?.content ?? initialContent, true);
  } catch (error) {
    return apiFailure(error);
  }
}
