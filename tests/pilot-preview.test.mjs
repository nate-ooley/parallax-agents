import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomBytes, scryptSync } from 'node:crypto';
import { servePreview } from '../pilot/preview.mjs';

const origin='https://fictional-preview.vercel.app';
const accounts=['admin','atelier','lumiere','belle'];
const passwords=Object.fromEntries(accounts.map(id=>[id,randomBytes(18).toString('base64url')]));
const verifiers=Object.fromEntries(accounts.map(id=>{
  const salt=randomBytes(16);
  return [id,[salt.toString('base64url'),scryptSync(passwords[id],salt,32).toString('base64url')]];
}));
const env={PARALLAX_PREVIEW_KEY:randomBytes(32).toString('base64url'),VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'codex/city-studio-preview',PARALLAX_PREVIEW_USERS:JSON.stringify(verifiers)};
function request(path,{method='GET',body,session,source=origin,snapshot=null}={}){
  const headers={'X-Pilot-Method':method,Origin:source,'Content-Type':'application/json'};
  if(session){
    headers.Cookie=session.cookie;
    headers['x-pilot-session']=session.sessionId;
  }
  return new Request(origin+'/api/pilot?path='+encodeURIComponent(path),{method:'POST',headers,body:JSON.stringify({body,snapshot})});
}
test('hosted pilot rejects production, other branches, missing config, missing session and foreign origins before storage access',async()=>{
  for(const override of [{VERCEL_ENV:'production'},{VERCEL_GIT_COMMIT_REF:'main'},{PARALLAX_PREVIEW_USERS:''}])
    assert.equal((await servePreview(request('session'),{...env,...override})).status,404);
  assert.equal((await servePreview(request('session'),env)).status,401);
  assert.equal((await servePreview(request('session',{method:'POST',source:'https://example.org'}),env)).status,403);
  assert.equal((await servePreview(request('session',{method:'POST',body:{password:'x'.repeat(2049)}}),env)).status,413);
  assert.equal((await servePreview(request('../highlevel'),env)).status,404);
});
test('hosted admin and customer use server-side sessions with independent folder permissions',async()=>{
  let snapshot=null;
  const call=async (path,options)=>{
    const r=await servePreview(request(path,{snapshot,...options}),env);
    if(r.ok){
      const data=await r.clone().json();
      if(data.snapshot)snapshot=data.snapshot;
    }
    return r;
  };
  async function login(id){
    const response=await call('session',{method:'POST',body:{email:id+'@parallax.test',password:passwords[id]}});
    assert.equal(response.status,200);
    assert.match(response.headers.get('cache-control'),/no-store/);
    const header=response.headers.get('set-cookie');
    assert.ok(header.startsWith('__Host-parallax_pilot=') && header.includes('HttpOnly') && header.includes('Secure') && header.includes('SameSite=Strict'));
    const data=await response.json();
    assert.equal(data.user.role,id==='admin'?'admin':'customer');
    assert.ok(!JSON.stringify(data).includes(passwords[id]));
    return {...data,cookie:header.split(';')[0]};
  }
  const admin=await login('admin');
  assert.ok(snapshot && !snapshot.includes('Lumière') && !snapshot.includes('admin@parallax.test'));
  assert.equal((await call('session',{session:admin,snapshot:'x'+snapshot})).status,409);
  assert.equal((await call('session',{session:admin,snapshot:null})).status,401);
  const customer=await login('atelier');
  assert.equal(admin.folders.length,3);
  assert.deepEqual(customer.folders.map(f=>f.id),['atelier']);
  const other='folders/lumiere/cities/saint-martin';
  assert.equal((await call(other,{session:customer})).status,404);
  const record=await (await call(other,{session:admin})).json();
  assert.equal((await call(other,{session:customer,method:'PUT',body:record})).status,404);
  const path='folders/atelier/cities/le-marais';
  const {city,version}=await (await call(path,{session:customer})).json();
  const body={city:{...city,name:'Updated Paris'},version};
  assert.equal((await call(path,{method:'PUT',session:customer,body})).status,200);
  assert.equal((await call(path,{method:'PUT',session:admin,body})).status,409);
  assert.equal((await (await call(path,{session:admin})).json()).city.name,body.city.name);
  assert.equal((await call('session',{method:'DELETE',session:customer})).status,200);
  assert.equal((await call('session',{session:customer})).status,401);
  assert.equal((await call('session',{session:admin})).status,200);
});
