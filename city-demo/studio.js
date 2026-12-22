import { templates } from './studio-story.js';
import { appDistrict } from './studio-apps.js';
import { initConnections } from './studio-connect.js';
import { makeStory, makeRoutePreview } from './studio-routes.js';
import { initEditor } from './studio-editor.js';
import { buildScene } from './studio-scene.js';

const $=selector=>document.querySelector(selector);
const all=selector=>[...document.querySelectorAll(selector)];
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const format=ms=>Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0');
// The public demo starts with sample templates. A local authenticated page
// instead supplies a single authorized folder and its persistence hooks.
export function mountStudio({folder,initialId,initialView,onSave,onView}={}){
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const params=new URLSearchParams(location.search);
// An embed can request less motion, never override the device preference.
const reduced=()=>motion.matches||params.get('motion')==='reduce';
const embed=!!folder||params.get('embed')==='1';
if(embed)document.body.classList.add('embed');
const cities=folder??[...structuredClone(templates),appDistrict()];
let city=cities.find(c=>c.id===(initialId??params.get('city')))||cities[embed?0:1];
let wire=(initialView??params.get('view'))==='wire',pane='story',selection='',scenario='success',decision='';
let playing=false,loop=true,draw=null,story,frame,elapsed=0,last=null,raf=0,lastDetails='',interacted=false;
let connecting=false, previewRoute=null, returnTime=0, resumeStory=false;
const icon=kind=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+({
  courier:'<path d="M3 6V4h6l2 3h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6ZM2 10h20"/>',
  staff:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20v-2a6 6 0 0 1 6-5h2a6 6 0 0 1 6 5v2M16 5a3 3 0 0 1 0 6M17 14c3 0 5 2 5 5"/>',
  bird:'<path d="m3 3 19 7-19 10 3-8-3-9Zm3 9 16-2"/>',
  office:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 14l3 3 6-5"/>'
}[kind]||'')+'</svg>';
function showPane(next,id=''){
  if(connecting)return;
  selection=id;pane=next;
  all('[data-pane]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.pane===next)));
  lastDetails='';$('#details').scrollTop=0;
  update();
}
function status(site){
  const state=frame.nodeStates?.[site.id];
  return state?.label||state?.statusLabel||'Ready';
}
function details(){
  if(connecting)return;
  const key=[pane,selection,frame.start,frame.log.length,wire,frame.waiting,frame.title,city.id].join('|');
  if(key===lastDetails)return;
  lastDetails=key;
  const selected=city.buildings.find(b=>b.id===selection);
  const entries=items=>items.slice().reverse().map(e=>`<div class="entry"><small>${format(e.at)} · ${escape(city.buildings.find(b=>b.id===e.nodeId)?.name)}</small><strong>${escape(e.title)}</strong>${escape(e.detail)}</div>`).join('')||'<p class="fine">No activity yet in this replay.</p>';
  let content;
  const callout=frame.waiting==='review'?'<div class="review"><button class="primary" data-decision="approve">Approve demo</button><button class="secondary" data-decision="decline">Decline</button></div>':frame.waiting==='failure'?'<button class="primary" data-decision="recover">Retry calendar</button>':'';
  if(pane==='story'){
    const transit=frame.route&&!frame.arrival&&frame.deliveryProgress!==1;
    const type=frame.manual?'Manual delivery':frame.route?'Digital transfer':frame.portrait==='staff'?'Team activity':'Office activity';
    const progress=transit?Math.max(0,Math.min(1,frame.flight?.progress??frame.deliveryProgress??frame.people.find(p=>p.carrying)?.progress??0)):1;
    content=`<p class="overline">${icon(frame.portrait)} ${previewRoute?'Route preview':'Now happening'}</p><h2>${escape(frame.title)}</h2><p class="narration">${escape(frame.caption)}</p>${callout}
      ${previewRoute?'<button class="finish-route secondary" data-full-story>Back to story</button>':''}
      <div class="portrait ${frame.portrait}" aria-hidden="true"></div>
      <div class="handoff"><p class="overline">${frame.route?'Handoff':'In the square'}</p><div class="locations"><span>${escape(frame.from)}</span><span>${escape(frame.to)}</span></div>
      <div class="line" style="--step:${100*progress}%"><b></b><i></i></div>
      <p class="fine">${type} · ${transit?'In transit':frame.route?'Received':'Sample data'}</p>
      ${wire?'<p class="note"><span class="legend-gold">━ ━</span> On foot &nbsp; <span class="legend-blue">••••</span> By pigeon</p>':''}</div>`;
    $('#sr-story').textContent=frame.title+'. '+frame.caption;
  }else if(pane==='buildings'){
    content=selected?`<button class="back" data-back>← All buildings</button><h2>${escape(selected.name)}</h2><p class="narration">${escape(selected.role)}</p>
    <button data-connect-site class="secondary">Connect from here</button>
    ${selected.custom?'<button data-modify class="secondary">Edit building</button>':''}
    <p class="overline">${escape(status(selected))}</p>${entries(frame.log.filter(e=>e.nodeId===selected.id))}`:
    `<p class="overline">${city.buildings.length} buildings</p><h2>${escape(city.name)}</h2>${city.buildings.map(b=>`<button data-pick="${escape(b.id)}" class="entry"><strong>${escape(b.name)} ↗</strong>${escape(status(b))}</button>`).join('')}`;
  }else{
    const m=frame.metrics;
    content=`<p class="overline">Sample events · ${frame.log.length}</p><h2>Activity log</h2>
      ${m?`<div class="entry"><strong>${m.runs} runs · ${m.bookings} bookings</strong>${m.messages} delivered · $${m.estimatedCostUsd.toFixed(4)} estimated usage</div>
        ${frame.connections.map(c=>`<div class="entry"><small>${escape(c.label)} · ${c.count} ${escape(c.countLabel)}</small><strong>${escape(c.value)}</strong>${escape(c.detail)}</div>`).join('')}`:''}
      ${entries(frame.log)}`;
  }
  const focused=document.activeElement?.closest?.('#details [data-pick]')?.dataset.pick;
  $('#details').innerHTML=content;
  if(focused)all('#details [data-pick]').find(el=>el.dataset.pick===focused)?.focus({preventScroll:true});
}
function update(){
  frame=story(elapsed);
  renderMap();
  $('#now').textContent=format(elapsed);
  $('#timeline').value=String(elapsed);
  $('#timeline').style.setProperty('--progress',100*elapsed/frame.duration+'%');
  $('#timeline').setAttribute('aria-valuetext',format(elapsed)+' — '+frame.title);
  details();
  const line=$('.handoff .line');
  if(line&&frame.route)line.style.setProperty('--step',100*(frame.arrival?1:frame.flight?.progress??frame.deliveryProgress??frame.people.find(p=>p.carrying)?.progress??0)+'%');
}
function controls(){
  $('#toggle').setAttribute('aria-label',playing?'Pause':elapsed>=frame.duration?(previewRoute?'Replay route':'Replay story'):'Play');
  $('#toggle span').textContent=playing?'Ⅱ':'▶';
  $('#toggle').disabled=!!frame.waiting||!city.buildings.length;
  $('#restart').disabled=!city.buildings.length;
}
function stop(){playing=false;last=null;cancelAnimationFrame(raf);raf=0;if(frame)controls()}
function tick(time){
  if(!playing)return;
  if(last!==null)elapsed=Math.min(frame.duration,elapsed+Math.max(0,time-last));
  last=time;update();
  if(frame.waiting){stop();showPane('story');return}
  if(elapsed>=frame.duration){
    if(!previewRoute&&loop&&!reduced()&&!(decision||scenario!=='success'))elapsed=0;
    else {stop();return}
  }
  raf=requestAnimationFrame(tick);
}
function play(){
  if(connecting||playing||frame.waiting||!city.buildings.length)return;
  if(elapsed>=frame.duration)elapsed=0;
  playing=true;last=null;controls();raf=requestAnimationFrame(tick);
}
function resetStory(auto=false,keepTime=false){
  stop();
  if(!keepTime){elapsed=0;decision=''}
  story=makeStory(city,scenario,decision);
  elapsed=Math.min(elapsed,story(0).duration);
  loadClock(auto);
}
function loadClock(auto){
  frame=story(elapsed);
  $('#loop').hidden=!!previewRoute;
  $('#back-routes').hidden=!previewRoute;
  $('.sample-marker span').textContent=previewRoute?' route':' playback';
  $('#length').textContent=format(frame.duration);
  $('#timeline').max=String(frame.duration);
  $('#timeline').disabled=!city.buildings.length;
  $('#ticks').innerHTML=frame.chapterTimes.slice(1).map(at=>'<i style="left:'+100*at/frame.duration+'%"></i>').join('');
  $('#scenario').hidden=city.story!=='booking'||!!previewRoute;
  $('#scenario').value=scenario;
  showPane('story');controls();
  if(auto)play();
}
let zoom=1,dx=0,dy=0,drag;
function layoutZoom(){
  const box=$('.map').getBoundingClientRect();
  dx=Math.max((1-zoom)*box.width,Math.min(0,dx));dy=Math.max((1-zoom)*box.height,Math.min(0,dy));
  $('#square').style.transform='translate('+dx+'px,'+dy+'px) scale('+zoom+')';
  $('#square').style.touchAction=zoom===1?'pan-y':'none';$('#square').style.cursor=zoom===1?'default':'grab';
  $('#minus').disabled=zoom===1;$('#plus').disabled=zoom>=2.5;
}
function zoomBy(to){
  const box=$('.map').getBoundingClientRect(),factor=to/zoom;
  dx=box.width/2-(box.width/2-dx)*factor;dy=box.height/2-(box.height/2-dy)*factor;
  zoom=to;layoutZoom();
}
$('#square').addEventListener('pointerdown',e=>{if(zoom>1)drag={x:e.clientX,y:e.clientY,dx,dy}});
$('#square').addEventListener('pointermove',e=>{
  if(!drag)return;
  if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return;
  $('#square').setPointerCapture(e.pointerId);
  dx=drag.dx+e.clientX-drag.x;dy=drag.dy+e.clientY-drag.y;layoutZoom();
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(type,()=>{drag=null});
window.addEventListener('resize',layoutZoom);
function mount(){
  $('#studio').dataset.view=wire?'wire':'real';
  all('[data-mode]').forEach(el=>el.setAttribute('aria-pressed',String((el.dataset.mode==='wire')===wire)));
  draw=buildScene($('#square'),city,wire,id=>{
    if(connecting)links.select(id);
    else showPane('buildings',id);
  });
  $('#empty').hidden=connecting||city.buildings.length!==0;
}
function setDistrict(next){
  city=next;
  $('#district').innerHTML=cities.map(c=>`<option value="${escape(c.id)}">${escape(c.name)}</option>`).join('');
  $('#district').value=city.id;
}
function openCity(next,auto){
  stop();setLinkMode(false);
  previewRoute=null;resumeStory=false;returnTime=0;
  scenario='success';selection='';pane='story';
  setDistrict(next);
  mount();zoomBy(1);resetStory(auto);
}
$('#studio').addEventListener('pointerdown',()=>{interacted=true});
const rememberView=()=>onView?.(city.id,wire?'wire':'real');
$('#district').onchange=e=>{openCity(cities.find(c=>c.id===e.target.value),!reduced());rememberView()};
$('#scenario').onchange=e=>{scenario=e.target.value;resetStory(!reduced())};
$('#toggle').onclick=()=>playing?stop():play();
$('#loop').onclick=()=>{$('#loop').setAttribute('aria-pressed',String(loop=!loop))};
$('#restart').onclick=()=>{
  if(!previewRoute)return resetStory(true);
  stop();elapsed=0;loadClock(true);
};
$('#timeline').oninput=e=>{stop();elapsed=+e.target.value;update();controls();if(frame.waiting)showPane('story')};
$('#fit').onclick=()=>zoomBy(1);
$('#plus').onclick=()=>zoomBy(Math.min(2.5,zoom+.5));
$('#minus').onclick=()=>zoomBy(Math.max(1,zoom-.5));
all('[data-mode]').forEach(el=>el.onclick=()=>{wire=el.dataset.mode==='wire';mount();update();rememberView()});
all('[data-pane]').forEach(el=>el.onclick=()=>showPane(el.dataset.pane));
$('#details').addEventListener('click',e=>{
  const btn=e.target.closest('button');if(!btn)return;
  if(btn.hasAttribute('data-connect-site'))return enterConnect(selection);
  if(btn.hasAttribute('data-full-story'))return leaveConnect();
  if(btn.hasAttribute('data-back'))showPane('buildings');
  if(btn.dataset.pick){showPane('buildings',btn.dataset.pick);$('#details [data-back]').focus({preventScroll:true})}
  if(btn.hasAttribute('data-modify'))editSite(city.buildings.find(b=>b.id===selection));
  if(btn.dataset.decision&&frame.waiting){decision=btn.dataset.decision;elapsed=frame.start+3400;resetStory(!reduced(),true)}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
motion.addEventListener('change',()=>{stop();update()});
window.addEventListener('pagehide',stop);
const editSite=initEditor({
  getCity:()=>city,cities,dialog:$('#studio-dialog'),persistent:!!onSave,
  stop:()=>{const wasPlaying=playing;stop();return wasPlaying},
  resume:()=>{if(!reduced())play()},
  openCity:(draft,focusId)=>{
    onSave?.(draft);
    openCity(draft,false);
    rememberView();
    if(focusId){
      elapsed=frame.siteTimes?.[focusId]??0;
      update();controls();
    }
    if(!reduced())play();
    (draft.buildings.length?$('#district'):$('#empty [data-add]')).focus({preventScroll:true});
  }
});
function renderMap(){
  draw(frame,selection,reduced(),connecting?links.state()||{}:null);
}
function setLinkMode(active){
  connecting=active;
  $('#connect').setAttribute('aria-pressed',String(active));
  $('#links-panel').hidden=!active;
  $('.route-prompt').hidden=!active;
  for(const element of [$('#details'),$('#inspector nav'),$('.transport')])element.hidden=active;
}
function revealMap(){
  const map=$('.map');
  const bounds=map.getBoundingClientRect();
  if(bounds.top<0||bounds.top>innerHeight*.45)map.scrollIntoView({block:'start',behavior:'instant'});
}
function enterConnect(source=''){
  interacted=true;
  if(!previewRoute&&!connecting){
    returnTime=elapsed;
    resumeStory=playing;
  }
  stop();selection='';previewRoute=null;
  setLinkMode(true);
  $('.sample-marker span').textContent=' routes';
  links.open(null,source);
  renderMap();
  if(!city.buildings.length)$('#empty').hidden=true;
  $('#connect').focus({preventScroll:true});
  revealMap();
}
function leaveConnect(){
  stop();
  setLinkMode(false);
  $('#empty').hidden=!!city.buildings.length;
  previewRoute=null;
  elapsed=returnTime;
  resetStory(resumeStory&&!reduced(),true);
  $('#connect').focus({preventScroll:true});
  revealMap();
}
function previewHandoff(route){
  stop();setLinkMode(false);
  previewRoute=route;
  story=makeRoutePreview(city,route);
  elapsed=0;
  zoomBy(1);loadClock(!reduced());
  $('#back-routes').focus({preventScroll:true});
  revealMap();
}
function saveHandoff(route){
  if(!city.draft){
    const base=city.name+' copy';
    let name=base;
    for(let n=2;cities.some(c=>c.name.toLowerCase()===name.toLowerCase());n++)name=base+' '+n;
    const draft={...structuredClone(city),id:crypto.randomUUID(),name,draft:true};
    cities.push(draft);setDistrict(draft);
    mount();
  }
  city.routes??=[];
  const index=city.routes.findIndex(r=>r.id===route.id);
  if(index<0)city.routes.push(route);
  else city.routes[index]=route;
  onSave?.(city);
  previewHandoff(route);
}
const links=initConnections({
  panel:$('#links-panel'),hint:$('#route-hint'),getCity:()=>city,persistent:!!onSave,
  redraw:renderMap,save:saveHandoff,preview:previewHandoff,
  addSite:()=>editSite(),
  remove:id=>{city.routes=city.routes.filter(r=>r.id!==id);onSave?.(city)}
});
$('#connect').onclick=()=>connecting?leaveConnect():enterConnect();
$('#leave-connect').onclick=leaveConnect;
$('#back-routes').onclick=()=>enterConnect();
$('#studio').addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('#studio-dialog').open&&(connecting||previewRoute)){
    e.preventDefault();
    if(connecting)leaveConnect();
    else enterConnect();
  }
});
openCity(city,false);
const observer=new IntersectionObserver(entries=>{
  if(!entries.some(entry=>entry.isIntersecting))return;
  observer.disconnect();if(!interacted&&!reduced()&&!$('#studio-dialog').open)play();
},{threshold:.2});
observer.observe($('#square'));
return {stop};
}

if(!document.body.hasAttribute('data-pilot'))mountStudio();
