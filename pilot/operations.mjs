import { createHash } from 'node:crypto';
import { appDistrict } from '../city-demo/studio-apps.js';
import { templates } from '../city-demo/studio-story.js';
import { validateCity } from './validate.mjs';

export function sampleData(credentials) {
  const customers=[
    ['lumiere','Lumière Renovations','saint-martin','Saint-Martin',appDistrict()],
    ['atelier','Petit Atelier','le-marais','Le Marais',templates[1]],
    ['belle','Belle Maison','montmartre','Montmartre',templates[0]]
  ].map(([id,name,cityId,cityName,example])=>({
    id,name,cities:[validateCity({...structuredClone(example),id:cityId,name:cityName,draft:true})]
  }));
  const users=[{id:'admin',name:'Studio Admin',customerId:null,role:'admin'},
    ...customers.map(({id,name})=>({id,name,customerId:id,role:'customer'}))]
    .map(user=>({...user,email:user.id+'@parallax.test',...credentials(user.id)}));
  return {customers,users};
}

const problem=(status,message)=>{throw Object.assign(new Error(message),{status})};
const sessionId=token=>createHash('sha256').update('pilot-tab:'+token).digest('base64url');

const cookieName=secure=>secure?'__Host-parallax_pilot':'parallax_pilot';
const cookie=(token,secure)=>cookieName(secure)+'='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+(token?28800:0)+(secure?'; Secure':'');

export async function readJSON(req,limit) {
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

// Shared authorization and validation for the local and hosted pilots.
// Return the result to the caller so the backing store can commit before a
// successful response or session cookie is sent to the browser.
export function dispatch(store,{method,path,headers,body,secure=false},attempts) {
  const send=(body,status=200,extra={})=>({body,status,headers:extra});
  const prefix=cookieName(secure)+'=';
  const cookies=headers.cookie?.split(/;\s*/).filter(c=>c.startsWith(prefix))||[];
  let token=cookies.length===1?cookies[0].slice(prefix.length):undefined;
  const session=path==='/api/session';
  const signingIn=session&&method==='POST';
  if(signingIn){
    const now=Date.now();
    while(attempts.length&&attempts[0]<now-60000)attempts.shift();
    if(attempts.length>=12)problem(429,'Please wait a minute before trying again.');
    const {email,password}=body;
    const next=store.login(email,password);
    if(!next){attempts.push(now);problem(401,'Check the email and password.')}
    store.logout(token);token=next;
  }
  const user=store.user(token);
  if(!user)problem(401,'Sign in to continue.');
  const scope=sessionId(token);
  if(session&&(method==='GET'||signingIn)){
    return send({user,sessionId:scope,folders:store.list(user),preference:store.preference(user)},200,
      signingIn?{'Set-Cookie':cookie(token,secure)}:{});
  }
  if(method!=='GET'&&headers['x-pilot-session']!==scope)problem(403,'This sign-in changed. Reload City Studio.');
  if(session&&method==='DELETE'){
    store.logout(token);
    return send({signedOut:true},200,{'Set-Cookie':cookie('',secure)});
  }
  if(path==='/api/preference'&&method==='PUT'){
    const {customerId,cityId,view}=body;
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
    const {city,version}=body;
    const safe=validateCity(city);
    if(safe.id!==cityId)problem(400,'Neighborhood ID mismatch.');
    const old=version?store.read(user,customerId,cityId).city:null;
    return send(store.save(user,customerId,safe,version,changeLabel(old,safe)));
  }
  problem(405,'Method not allowed.');
}
