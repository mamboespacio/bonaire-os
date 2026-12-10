import {publicPage} from '../../lib/public-site';
export const dynamic='force-static';
export async function GET(){return publicPage('brochure')}
