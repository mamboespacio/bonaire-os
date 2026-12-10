import {publicPage} from '../../../lib/public-site';
export async function GET(_req:Request,{params}:{params:Promise<{slug:string}>}) {
 const {slug}=await params;
 if(slug==='pde')return publicPage('eventos/pde');
 if(slug==='bsas')return publicPage('eventos/bsas');
 if(slug==='mvd')return publicPage('eventos/mvd');
 return new Response('Evento no encontrado',{status:404});
}
