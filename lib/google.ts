import {getToken} from 'next-auth/jwt';
import type {NextRequest} from 'next/server';
import {allowed} from './auth';
export class ApiError extends Error {constructor(public status:number,message:string){super(message)}}
export async function tokenFor(req:NextRequest){
 const t=await getToken({req,secret:process.env.NEXTAUTH_SECRET});
 if(!t || !allowed(t.email)) throw new ApiError(401,'Iniciá sesión con una cuenta autorizada.');
 if(typeof t.googleAccess==='string' && Number(t.googleExpiry)>Date.now()+60000)return t.googleAccess;
 if(typeof t.googleRefresh!=='string')throw new ApiError(401,'Volvé a iniciar sesión para renovar el acceso.');
 const res=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams({client_id:process.env.GOOGLE_CLIENT_ID!,client_secret:process.env.GOOGLE_CLIENT_SECRET!,refresh_token:t.googleRefresh,grant_type:'refresh_token'}),cache:'no-store'});
 const data=await res.json();if(!res.ok||!data.access_token)throw new ApiError(401,'No se pudo renovar el acceso a Google. Volvé a iniciar sesión.');return data.access_token as string;
}
export async function google<T=any>(token:string,url:string,method='GET',body?:unknown):Promise<T>{
 const r=await fetch(url,{method,headers:{Authorization:`Bearer ${token}`,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,cache:'no-store'});
 const d=await r.json();if(!r.ok)throw new ApiError(r.status,d.error?.message || 'Error de Google');return d as T;
}
export const drive='https://www.googleapis.com/drive/v3/files';
export const sheets='https://sheets.googleapis.com/v4/spreadsheets';
export type FileEntry={id:string;name:string;mimeType:string;webViewLink?:string;createdTime?:string;description?:string;appProperties?:Record<string,string>;parents?:string[]};
export async function listChildren(token:string,parent:string){let result:FileEntry[]=[];let pageToken='';do{const p=new URLSearchParams({q:`'${parent}' in parents and trashed = false`,fields:'nextPageToken,files(id,name,mimeType,webViewLink,createdTime,description,appProperties,parents)',pageSize:'100',orderBy:'createdTime desc',supportsAllDrives:'true',includeItemsFromAllDrives:'true'});if(pageToken)p.set('pageToken',pageToken);const d=await google<{files:FileEntry[];nextPageToken?:string}>(token,`${drive}?${p}`);result.push(...d.files);pageToken=d.nextPageToken||'';}while(pageToken);return result;}
