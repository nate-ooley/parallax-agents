import { mountMap } from './map.js';
import { mountStudio } from './studio.js';

const $=selector=>document.querySelector(selector);
const node=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el};
const count=(n,item,plural=item+'s')=>n+' '+(n===1?item:plural);
const when=value=>new Date(value).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('pilot-account'):null;
let session, current, map, studio;
const isAdmin=()=>session?.user.role==='admin';
const districtKey=(folder,id)=>folder+'/'+id;
const records=new Map();
const queue=[];
let writing=false;
const busy=()=>writing||queue.length>0;
const preview=document.body.dataset.pilot==='preview';
const snapshotKey='parallax.city-studio.preview';
let pending=Promise.resolve();

function savedPreview(){
  let snapshot;
  try{snapshot=localStorage.getItem(snapshotKey)}
  catch{throw Error('Allow site storage in this browser, then reload the preview.')}
  if(snapshot==='' || (snapshot===null && session))throw Error('The saved preview is missing. Reload before editing.');
  return snapshot;
}
function savePreview(previous,snapshot){
  if(typeof snapshot!=='string'||!snapshot)throw Error('The preview did not return a valid save. Reload to try again.');
  if(savedPreview()!==previous)throw Error('Another tab saved changes. Reload the preview and try again.');
  try{localStorage.setItem(snapshotKey,snapshot)}
  catch{throw Error('This browser could not save the preview. Allow site storage or free up space and retry.')}
}

// Each operation reads the latest encrypted snapshot and commits its replacement
// before another tab can use it. Older browsers still serialize this tab's work.
function coordinate(work){
  if(navigator.locks?.request)return navigator.locks.request(snapshotKey,work);
  const result=pending.then(work);
  pending=result.catch(()=>{});
  return result;
}

async function request(path,method='GET',body){
  const headers={'Accept':'application/json'};
  if(session)headers['X-Pilot-Session']=session.sessionId;
  if(!preview)return send('/api/'+path,method,headers,body);
  headers['X-Pilot-Method']=method;
  return coordinate(async()=>{
    const snapshot=savedPreview();
    const data=await send('/api/pilot?path='+encodeURIComponent(path),'POST',headers,{snapshot,body:body??null});
    if(Object.hasOwn(data,'snapshot')){
      savePreview(snapshot,data.snapshot);
      delete data.snapshot;
    }
    return data;
  });
}
async function send(endpoint,method,headers,body){
  if(body)headers['Content-Type']='application/json';
  const response=await fetch(endpoint,{method,headers,body:body&&JSON.stringify(body),cache:'no-store',credentials:'same-origin',redirect:'error'});
  if(!response.headers.get('content-type')?.includes('application/json'))throw Error('Reload City Studio to reconnect.');
  const data=await response.json();
  if(!response.ok){
    if(session&&(response.status===401||response.status===403))expire();
    throw Object.assign(new Error(data.error||'Request failed.'),{status:response.status});
  }
  return data;
}
function expire(){
  session=null;
  queue.length=0;
  writing=false;
  studio?.stop();
  map?.destroy();
  document.body.hidden=true;
  location.replace(location.pathname);
}
channel?.addEventListener('message',expire);
window.addEventListener('pageshow',e=>{if(e.persisted)expire()});
window.addEventListener('beforeunload',e=>{
  if(busy()){e.preventDefault();e.returnValue=''}
});
function problem(message,canRetry=false){
  $('#problem').hidden=false;
  $('#problem span').textContent=message;
  $('#retry').hidden=!canRetry;
}
$('#refresh').onclick=()=>location.reload();
$('#retry').onclick=()=>drain();
function showLogin(message=''){
  $('#waiting').hidden=true;
  $('#login').hidden=false;
  $('#login-error').textContent=message;
  $('#signin input').focus({preventScroll:true});
}
$('#signin').onsubmit=async event=>{
  event.preventDefault();
  const form=event.currentTarget;
  const button=form.querySelector('button');
  button.disabled=true;
  try{
    session=await request('session','POST',Object.fromEntries(new FormData(form)));
    form.reset();
    channel?.postMessage('changed');
    await start();
  }catch(e){
    if(session)problem(e.message);
    else showLogin(e.status||preview?e.message:'The local pilot is offline. Start the server and try again.');
  }finally{button.disabled=false}
};
$('#signout').onclick=async()=>{
  if(busy()&&!confirm('Leave without saving the pending changes?'))return;
  try{
    await request('session','DELETE');
    channel?.postMessage('signed-out');
    expire();
  }catch(e){problem(e.message)}
};
async function start(){
  $('#login').hidden=true;
  $('#waiting').hidden=true;
  $('.top').hidden=false;
  $('#who').textContent=session.user.name;
  $('#role').textContent=isAdmin()?'Admin panel':'City Studio';
  const pref=session.preference;
  const folder=session.folders[0];
  if(isAdmin()){
    const target=location.hash.slice(1);
    const chosen=session.folders.find(f=>f.cities.some(c=>districtKey(f.id,c.id)===target));
    if(chosen)return openFolder(chosen.id,target.split('/')[1]);
    overview();
  }else await openFolder(folder.id,pref?.cityId||folder.cities[0].id);
}

function overview(){
  $('#overview').hidden=false;
  const districts=session.folders.flatMap(f=>f.cities.map(c=>({...c,customerName:f.name,customerId:f.id,
    cityId:c.id,id:districtKey(f.id,c.id)})));
  const preference=session.preference;
  const selected=districts.find(d=>d.id===districtKey(preference?.customerId,preference?.cityId))||districts[0];
  const list=$('#folders');
  list.replaceChildren();
  for(const folder of session.folders){
    const section=node('section','');
    const details=node('details','');
    details.open=true;
    const title=node('summary',folder.name);
    details.append(title);
    for(const city of folder.cities){
      const key=districtKey(folder.id,city.id);
      const button=node('button',city.name);
      button.append(node('small',count(city.buildings.length,'building')+' · '+count(city.routeCount,'route')));
      button.dataset.key=key;
      button.onclick=()=>{map.select(key);select(key)};
      details.append(button);
    }
    section.append(details);
    list.append(section);
  }
  $('#totals').textContent=count(session.folders.length,'customer')+' · '+count(districts.length,'city','cities');
  $('#update').onclick=()=>location.reload();
  function select(key){
    const d=districts.find(item=>item.id===key);
    if(!d)return;
    for(const btn of list.querySelectorAll('button')){
      const chosen=btn.dataset.key===key;
      btn.setAttribute('aria-pressed',String(chosen));
      if(chosen)btn.parentElement.open=true;
    }
    for(const section of list.children)section.classList.toggle('current',!!section.querySelector('[aria-pressed=true]'));
    $('#selected-city').textContent=d.name+' · '+d.customerName;
    $('#counts').textContent=count(d.buildings.length,'building')+' · '+count(d.routeCount,'route')+' · Saved '+when(d.updatedAt);
    $('#enter').onclick=()=>enter(key);
  }
  const enter=key=>{location.hash=key};
  select(selected.id);
  map=mountMap($('#model'),{districts,selected:selected.id,onSelect:select,onOpen:enter});
}
window.addEventListener('hashchange',()=>location.reload());

function status(){
  const entry=records.get(current.cityId);
  $('#saving').textContent=busy()?'Saving…':entry?'Saved · '+new Date(entry.updatedAt).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}):'';
}
function enqueue(job){
  queue.push(job);
  if($('#problem').hidden)drain();
}
// Serialize edits and view changes. A failed write blocks subsequent writes,
// so renaming or switching cannot overwrite a newer version on another tab.
async function drain(){
  if(writing)return;
  writing=true;
  $('#problem').hidden=true;
  status();
  try{
    while(queue.length){
      const job=queue[0];
      if(job.city){
        const version=records.get(job.city.id)?.version||0;
        const updated=await request('folders/'+current.folder+'/cities/'+job.city.id,'PUT',{city:job.city,version});
        records.set(job.city.id,updated);
      }else session.preference=await request('preference','PUT',job);
      queue.shift();
    }
  }catch(e){
    problem('Changes have not been saved. '+e.message,!e.status||e.status>=500);
  }finally{
    writing=false;
    if(queue.length)$('#saving').textContent='Unsaved changes';
    else status();
  }
}
async function openFolder(id,cityId){
  const folder=await request('folders/'+id);
  for(const record of folder.cities)records.set(record.city.id,record);
  const initialId=records.has(cityId)?cityId:folder.cities[0].city.id;
  const initialView=session.preference?.view||'real';
  current={folder:id,cityId:initialId};
  $('#company').textContent=folder.name;
  $('#return').hidden=!isAdmin();
  $('#return').onclick=()=>location.assign(location.pathname);
  $('#workspace').hidden=false;
  $('#history').onclick=()=>{
    const record=records.get(current.cityId);
    const dialog=$('#history-list');
    $('#history-title').textContent=record?.city.name||'Saving…';
    dialog.querySelector('ol').replaceChildren(...(record?.history||[]).map(item=>{
      const row=node('li',item.action);
      row.append(node('small',item.by+' · '+when(item.at)));
      return row;
    }));
    dialog.showModal();
  };
  function remember(cityId,view){
    current.cityId=cityId;
    if(isAdmin())history.replaceState(null,'','#'+districtKey(folder.id,cityId));
    enqueue({customerId:folder.id,cityId,view});
  }
  studio=mountStudio({folder:folder.cities.map(c=>structuredClone(c.city)),initialId,initialView,
    onSave:city=>enqueue({city:structuredClone(city)}),onView:remember});
  remember(initialId,initialView);
}
try{
  session=await request('session');
  await start();
}catch(e){
  if(e.status===401)showLogin();
  else {$('#waiting').hidden=true;problem(e.message)}
}
