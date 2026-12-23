import * as vercelBlob from '@vercel/blob';
import { withWorkspace } from './cloud-store.mjs';
import { sampleData, dispatch, readJSON } from './operations.mjs';

const attempts=[];
const branch='codex/city-studio-preview';
const headers={
  'Cache-Control':'private, no-store',
  'CDN-Cache-Control':'no-store',
  'Vercel-CDN-Cache-Control':'no-store',
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
};
const json=(body,status,extra={})=>Response.json(body,{status,headers:{...headers,...extra}});

export function previewSeed(encoded){
  const verifiers=JSON.parse(encoded);
  return sampleData(id=>{
    const values=verifiers[id];
    if(!Array.isArray(values) || !/^[\w-]{22}$/.test(values[0]) || !/^[\w-]{43}$/.test(values[1]))
      throw Error('Invalid preview configuration');
    return {salt:Buffer.from(values[0],'base64url'),passwordHash:Buffer.from(values[1],'base64url')};
  });
}

export async function servePreview(request,env=process.env,blob=vercelBlob){
  if(env.VERCEL_ENV!=='preview' || env.VERCEL_GIT_COMMIT_REF!==branch || !env.PARALLAX_PREVIEW_USERS?.trim() ||
     !/^[\w-]{43}$/.test(env.PARALLAX_PREVIEW_KEY) || !(env.BLOB_STORE_ID?.trim() || env.BLOB_READ_WRITE_TOKEN?.trim()))
    return json({error:'Not found.'},404);
  const url=new URL(request.url);
  const method=request.method;
  if(url.protocol!=='https:' || (method!=='GET' && request.headers.get('origin')!==url.origin))
    return json({error:'Open City Studio and try again.'},403);
  const route=url.searchParams.get('path');
  if(!/^(session|preference|folders\/[\w-]{1,64}(?:\/cities\/[\w-]{1,64})?)$/.test(route))
    return json({error:'Not found.'},404);
  const allowed=route==='session'?['GET','POST','DELETE']:route==='preference'?['PUT']:
    route.includes('/cities/')?['GET','PUT']:['GET'];
  if(!allowed.includes(method))return json({error:'Method not allowed.'},405,{Allow:allowed.join(', ')});
  if(method!=='POST' && !request.headers.get('cookie')?.match(/(?:^|;\s*)__Host-parallax_pilot=[\w-]{43}(?:;|$)/))
    return json({error:'Sign in to continue.'},401);
  try {
    const incoming=Object.fromEntries(request.headers);
    const cityEdit=method==='PUT' && route.includes('/cities/');
    let body=null;
    if(method==='PUT'||method==='POST'){
      if(!request.body)return json({error:'Missing body.'},400);
      const stream={headers:incoming,[Symbol.asyncIterator]:()=>request.body[Symbol.asyncIterator]()};
      body=await readJSON(stream,cityEdit?4*1024*1024:2048);
    }
    const operation={method,path:'/api/'+route,headers:incoming,body,secure:true};
    const result=await withWorkspace({
      blob, key:Buffer.from(env.PARALLAX_PREVIEW_KEY,'base64url'),
      seed:previewSeed(env.PARALLAX_PREVIEW_USERS), write:method!=='GET', cityEdit,
    },store=>dispatch(store,operation,attempts));
    return json(result.body,result.status,result.headers);
  }catch(error){
    if(error.status>=400 && error.status<500)return json({error:error.message},error.status);
    console.error('City Studio preview request failed',error.name);
    return json({error:'Shared storage is unavailable. Please try again.'},503);
  }
}
