import { initialContent } from '../lib/website/content';
import { renderLanding } from '../lib/website/render';
import { getPublished } from '../lib/website/storage';

export const dynamic = 'force-dynamic';

export async function GET() {
  const published = await getPublished().catch(() => {
    console.error('Website: no se pudo leer la publicación de Drive.');
    return null;
  });
  return renderLanding(published?.content ?? initialContent);
}
