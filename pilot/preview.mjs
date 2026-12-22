import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { openStore } from './store.mjs';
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

// No customer data or credentials from the Mac are deployed. Recreate the
// synthetic workspace on each request from a server-authenticated snapshot.
// The browser has the ciphertext and a separate HttpOnly session cookie.
function seal(state,key,origin){
  const iv=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',key,iv);
  cipher.setAAD(Buffer.from('studio-v1 '+origin));
  const data=Buffer.concat([cipher.update(JSON.stringify(state),'utf8'),cipher.final()]);
  return Buffer.concat([iv,cipher.getAuthTag(),data]).toString('base64url');
}

function unseal(encoded,key,origin){
  const data=Buffer.from(encoded,'base64url');
  if(data.length<29 || data.toString('base64url')!==encoded)throw Error('Invalid snapshot');
  const cipher=createDecipheriv('aes-256-gcm',key,data.subarray(0,12));
  cipher.setAAD(Buffer.from('studio-v1 '+origin));
  cipher.setAuthTag(data.subarray(12,28));
  return JSON.parse(Buffer.concat([cipher.update(data.subarray(28)),cipher.final()]).toString('utf8'));
}

export async function servePreview(request,env=process.env){
  if(env.VERCEL_ENV!=='preview' || env.VERCEL_GIT_COMMIT_REF!==branch || !env.PARALLAX_PREVIEW_USERS ||
     !/^[\w-]{43}$/.test(env.PARALLAX_PREVIEW_KEY))
    return json({error:'Not found.'},404);
  if(request.method!=='POST')return json({error:'Method not allowed.'},405,{Allow:'POST'});
  const url=new URL(request.url);
  if(url.protocol!=='https:' || request.headers.get('origin')!==url.origin)
    return json({error:'Open City Studio and try again.'},403);
  const route=url.searchParams.get('path');
  const method=request.headers.get('x-pilot-method');
  if(!/^(session|preference|folders\/[\w-]{1,64}(?:\/cities\/[\w-]{1,64})?)$/.test(route) ||
     !['GET','POST','PUT','DELETE'].includes(method))return json({error:'Not found.'},404);
  const login=method==='POST' && route==='session';
  if(!login && !request.headers.get('cookie')?.match(/(?:^|;\s*)__Host-parallax_pilot=[\w-]{43}(?:;|$)/))
    return json({error:'Sign in to continue.'},401);
  let store;
  try {
    const incoming=Object.fromEntries(request.headers);
    if(!request.body)return json({error:'Missing body.'},400);
    const stream={headers:incoming,[Symbol.asyncIterator]:()=>request.body[Symbol.asyncIterator]()};
    const {snapshot,body}=await readJSON(stream,4*1024*1024);
    if(method==='PUT'||method==='POST'){
      if(!body||typeof body!=='object'||Array.isArray(body))return json({error:'Invalid request.'},400);
      if(!route.startsWith('folders/')&&Buffer.byteLength(JSON.stringify(body))>2048)
        return json({error:'Too much data.'},413);
    }
    const key=Buffer.from(env.PARALLAX_PREVIEW_KEY,'base64url');
    let state;
    if(snapshot!==null){
      try{state=unseal(snapshot,key,url.origin)}
      catch{return json({error:'Cannot read this saved preview. Open the link in a private window for a fresh sample.'},409)}
    }else if(!login)return json({error:'Sign in to continue.'},401);
    store=openStore(':memory:',previewSeed(env.PARALLAX_PREVIEW_USERS),state);
    const operation={method,path:'/api/'+route,headers:incoming,body,secure:true};
    const result=dispatch(store,operation,attempts);
    if(method!=='GET'){
      const next=seal(store.snapshot(),key,url.origin);
      // Leave space for the edit payload on the next read and the returned record.
      if(next.length>2*1024*1024)return json({error:'Preview storage is full. Try a smaller sign or fewer new buildings.'},413);
      result.body.snapshot=next;
    }
    return json(result.body,result.status,result.headers);
  }catch(error){
    if(error.status>=400 && error.status<500)return json({error:error.message},error.status);
    console.error('City Studio preview request failed',error.name);
    return json({error:'The preview is unavailable. Please try again.'},503);
  }finally{store?.close()}
}
