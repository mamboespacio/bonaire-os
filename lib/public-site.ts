import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
export type PublicDocument = 'landing'|'brochure'|'eventos/pde'|'eventos/bsas'|'eventos/mvd';
// Only fixed, server-controlled file names are accepted. No Drive data enters these pages.
export async function publicPage(name:PublicDocument){
  const html=await readFile(join(process.cwd(),'site',`${name}.html`),'utf8');
  return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'public, max-age=0, must-revalidate','X-Content-Type-Options':'nosniff'}});
}
