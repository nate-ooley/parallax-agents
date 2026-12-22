// Local-only City Studio pilot. Deliberately separate from Vercel and the live API.
import { createServer } from 'node:http';
import { randomBytes, createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROJECT_ROOT, PUBLIC_FILES } from '../scripts/build.mjs';
import { appDistrict } from '../city-demo/studio-apps.js';
import { templates } from '../city-demo/studio-story.js';
import { openStore } from './store.mjs';
import { validateCity } from './validate.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const local = join(PROJECT_ROOT, '.local-pilot');
const host = '127.0.0.1';
const mime = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const files = new Map(['index.html','portal.js','portal.css','map.js','map.css'].map(file=>['/'+file, join(here,file)]));
files.set('/',files.get('/index.html'));
for (const file of PUBLIC_FILES) {
  if (file.startsWith('city-demo/') && !/\/(index.html|styles.css|city.js)$/.test(file))
    files.set('/'+file.slice('city-demo/'.length),join(PROJECT_ROOT,file));
}
const headers = {
  'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
  'Content-Security-Policy':"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'",
};
const problem=(status,message)=>{throw Object.assign(new Error(message),{status})};
const sessionId=token=>createHash('sha256').update('pilot-tab:'+token).digest('base64url');
const cookie=token=>'parallax_pilot='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+(token?28800:0);

function seed(directory) {
  const customers=[
    ['lumiere','Lumière Renovations','saint-martin','Saint-Martin',appDistrict()],
    ['atelier','Petit Atelier','le-marais','Le Marais',templates[1]],
    ['belle','Belle Maison','montmartre','Montmartre',templates[0]]
  ].map(([id,name,cityId,cityName,example])=>({
    id,name,cities:[validateCity({...structuredClone(example),id:cityId,name:cityName,draft:true})]
  }));
  const file=join(directory,'accounts.json');
  const users=[{id:'admin',name:'Studio Admin',customerId:null,role:'admin'},
    ...customers.map(({id,name})=>({id,name,customerId:id,role:'customer'}))]
    .map(user=>({...user,email:user.id+'@parallax.test',password:randomBytes(18).toString('base64url')}));
  writeFileSync(file,JSON.stringify(users,null,2)+'\n',{mode:0o600,flag:'wx'});
  return {customers,users};
}
export function openPilot(directory=local) {
  mkdirSync(directory,{mode:0o700,recursive:true});
  const filename=join(directory,'neighborhoods.sqlite');
  return openStore(filename,existsSync(filename)?undefined:seed(directory));
}
async function readJSON(req,limit) {
  if(req.headers['content-type']?.split(';')[0]!=='application/json')problem(415,'Use JSON.');
  if(Number(req.headers['content-length'])>limit)problem(413,'Too much data.');
  let bytes=0;
  const chunks=[];
  for await(const chunk of req){
    bytes+=chunk.length;
    if(bytes>limit)problem(413,'Too much data.');
    chunks.push(chunk);
  }
  try {
    const body=JSON.parse(Buffer.concat(chunks).toString());
    if(body && typeof body==='object'&&!Array.isArray(body))return body;
  }catch{}
  problem(400,'Invalid request.');
}
function changeLabel(old,next){
  if(!old)return 'Created '+next.name;
  if(old.name!==next.name)return 'Renamed '+old.name+' to '+next.name;
  const added=next.buildings.find(site=>!old.buildings.some(b=>b.id===site.id));
  if(added)return 'Added '+added.name;
  const updated=next.buildings.find((site,i)=>JSON.stringify(site)!==JSON.stringify(old.buildings[i]));
  if(updated)return 'Edited '+updated.name;
  const removed=old.routes.find(r=>!next.routes.some(other=>other.id===r.id));
  if(removed)return 'Removed route · '+removed.label;
  const route=next.routes.find((r,i)=>JSON.stringify(r)!==JSON.stringify(old.routes[i]));
  if(route)return (old.routes.some(r=>r.id===route.id)?'Edited':'Added')+' route · '+route.label;
  return 'Saved neighborhood';
}

export async function startPilot({port=4188,directory=local}={}) {
  const store=openPilot(directory);
  const attempts=[];
  const server=createServer(async(req,res)=>{
    const send=(body,status=200,extra={})=>{
      res.writeHead(status,{...headers,'Content-Type':'application/json; charset=utf-8',...extra});
      res.end(JSON.stringify(body));
    };
    try{
      const address=host+':'+server.address().port;
      if(req.headers.host!==address)problem(403,'Use the local pilot address.');
      const origin='http://'+address;
      const path=new URL(req.url,origin).pathname;
      const method=req.method;
      if(method!=='GET'&&req.headers.origin!==origin)problem(403,'Open City Studio and try again.');
      if(method==='GET'&&files.has(path)){
        let body=await readFile(files.get(path));
        if(files.get(path)===files.get('/')){
          // Reuse the original studio controls without the public page or outside assets.
          const source=await readFile(join(PROJECT_ROOT,'city-demo/index.html'),'utf8');
          const fragment=source.match(/<section id="demo"[\s\S]*?<\/section>/)?.[0];
          if(!fragment?.includes('studio-dialog'))throw Error('Cannot load studio');
          body=body.toString().replace('<!-- STUDIO -->',()=>fragment);
        }
        res.writeHead(200,{...headers,'Content-Type':mime[extname(files.get(path))]});
        return res.end(body);
      }
      if(!path.startsWith('/api/'))problem(404,'Not found.');
      let token=req.headers.cookie?.split(/;\s*/).find(c=>c.startsWith('parallax_pilot='))?.slice('parallax_pilot='.length);
      const session=path==='/api/session';
      const signingIn=session&&method==='POST';
      if(signingIn){
        const now=Date.now();
        while(attempts.length&&attempts[0]<now-60000)attempts.shift();
        if(attempts.length>=12)problem(429,'Please wait a minute before trying again.');
        const {email,password}=await readJSON(req,2048);
        const next=store.login(email,password);
        if(!next){attempts.push(now);problem(401,'Check the local email and password.')}
        store.logout(token);token=next;
      }
      const user=store.user(token);
      if(!user)problem(401,'Sign in to continue.');
      const scope=sessionId(token);
      if(session&&(method==='GET'||signingIn)){
        return send({user,sessionId:scope,folders:store.list(user),preference:store.preference(user)},200,
          signingIn?{'Set-Cookie':cookie(token)}:{});
      }
      if(method!=='GET'&&req.headers['x-pilot-session']!==scope)problem(403,'This sign-in changed. Reload City Studio.');
      if(session&&method==='DELETE'){
        store.logout(token);
        return send({signedOut:true},200,{'Set-Cookie':cookie('')});
      }
      if(path==='/api/preference'&&method==='PUT'){
        const {customerId,cityId,view}=await readJSON(req,2048);
        return send(store.setPreference(user,customerId,cityId,view));
      }
      const match=path.match(/^\/api\/folders\/([a-zA-Z0-9_-]+)(?:\/cities\/([a-zA-Z0-9_-]+))?$/);
      if(!match)problem(404,'Not found.');
      const [,customerId,cityId]=match;
      if(method==='GET'){
        if(cityId)return send(store.read(user,customerId,cityId));
        const folder=store.list(user).find(f=>f.id===customerId);
        if(!folder)problem(404,'Neighborhood not found.');
        return send({...folder,cities:folder.cities.map(c=>store.read(user,customerId,c.id))});
      }
      if(method==='PUT'&&cityId){
        if(user.role!=='admin'&&user.customerId!==customerId)problem(404,'Neighborhood not found.');
        const {city,version}=await readJSON(req,5*1024*1024);
        const safe=validateCity(city);
        if(safe.id!==cityId)problem(400,'Neighborhood ID mismatch.');
        const old=version?store.read(user,customerId,cityId).city:null;
        return send(store.save(user,customerId,safe,version,changeLabel(old,safe)));
      }
      problem(405,'Method not allowed.');
    }catch(e){
      if(e.status>=400&&e.status<500)return send({error:e.message},e.status);
      send({error:'The local workspace is unavailable.'},500);
    }
  });
  server.once('close',()=>store.close());
  await new Promise((ok,fail)=>{
    server.once('error',fail);
    server.listen(port,host,()=>{server.off('error',fail);ok()});
  }).catch(e=>{store.close();throw e});
  return server;
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  process.umask(0o077);
  if(process.argv[2]==='--init')openPilot().close();
  else {
    const server=await startPilot();
    const url='http://127.0.0.1:'+server.address().port+'/';
    console.log('Parallax local pilot · '+url);
    console.log('Keep this window open while using City Studio. Press Control+C to stop.');
    for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close());
    if(process.argv[2]==='--open' && process.platform==='darwin'){
      const {execFile}=await import('node:child_process');
      execFile('/usr/bin/open',[url],error=>{if(error)console.log('Open '+url+' in your browser.')});
    }
  }
  console.log('Local test accounts · '+join(local,'accounts.json'));
}
