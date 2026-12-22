import { wireScenery, wireBuilding } from './studio-wire.js';
import { createCast } from './studio-actors.js';
import { createFountain } from './studio-fountain.js';
import { createStreet } from './studio-street.js';
import { lighting, plaza, foreground, atmosphere } from './studio-layers.js';
import { appById, logoURL } from './studio-apps.js';
import { tower } from './studio-tower.js';
import { along, arrange, actorsAt, routePoints } from './studio-geometry.js';

const escape = text=>String(text??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const faces={
  clock: {box:'103 0 440 624',rows:[156,243],cols:[72,151,231],sign:307},
  cafe: {box:'725 0 442 624',rows:[148,235],cols:[68,149,231],sign:320},
  hotel: {box:'98 628 442 625',rows:[160,251],cols:[78,156,234],sign:324},
  atelier:{box:'718 628 454 625',rows:[157,247],cols:[73,147,228],sign:323},
  tower:{rows:[0,60,120,180,240],cols:[70,150,230],sign:320},
};
const signHeight=(b,wire)=>wire&&b.style!=='tower'?329:(faces[b.style]||faces.hotel).sign;
const placement=b=>`translate(${b.x} ${b.y}) scale(${b.k}) translate(-150 -430)`;
function facade(b) {
  if(b.style==='tower')return '<g transform="'+placement(b)+'">'+tower()+'</g>';
  const face=faces[b.style]||faces.hotel;
  return `<g transform="${placement(b)}">
    <svg width="300" height="434" viewBox="${face.box}" preserveAspectRatio="none" overflow="hidden"><image href="./art/facades.png" width="1254" height="1254"/></svg>
  </g>`;
}
function building(b,wire,signScale) {
  const face=faces[b.style]||faces.hotel;
  const brand=appById(b.logo);
  const logo=brand?logoURL(brand):b.image;
  const color=brand?.color||(wire?'#101e33':'#521828');
  const modern=b.style==='tower', blueprint=wire&&!modern;
  const signY=signHeight(b,wire);
  const windows=(blueprint?[196,269]:face.rows).flatMap(y=>(blueprint?[74,150,226]:face.cols).map(x=>
      '<g transform="translate('+x+' '+y+')"><ellipse rx="54" ry="62" fill="url(#room-aura)"/><rect x="-13" y="-18" width="26" height="32" rx="1" fill="url(#light-pane)" opacity=".9"/><path d="M0-18V14M-13-6H13" stroke="#614127" stroke-width="1.3" opacity=".75"/></g>')).join('');
  const sign=logo?'<image href="'+escape(logo)+'" x="-59" y="-15" width="118" height="30" preserveAspectRatio="xMidYMid meet"/>':
    '<text text-anchor="middle" y="6" font-family="Georgia,serif" font-size="'+Math.min(23,224/Math.max(b.name.length,1))+'" fill="#fff4d6">'+escape(b.name)+'</text>';
  return `<g data-site="${escape(b.id)}" transform="${placement(b)}">
    <title>${escape(b.name)} · ${escape(b.role)}</title>
    ${wire?(modern?tower(true):wireBuilding(b)):''}
    <g class="lit-rooms" opacity="0" pointer-events="none">${windows}</g>
    <g class="inside-door" opacity="0" pointer-events="none"><path d="M131 425V367Q150 346 169 367V425Z" fill="#241a19"/><path d="M134 425V369Q150 349 166 369V425Z" fill="url(#interior)"/><path d="M134 424H166L180 442H116Z" fill="#ffd393" opacity=".46"/></g>
    <g transform="translate(150 ${signY}) scale(${signScale/b.k})" class="facade-sign">
      ${wire?'':'<rect x="-71" y="-15" width="148" height="39" rx="3" fill="#200e10" opacity=".58"/>'}
      <rect x="-73" y="-19" width="146" height="38" rx="2" fill="${color}" stroke="#634524" stroke-width="3"/>
      <rect x="-71" y="-17" width="142" height="34" rx="1" stroke="#f2d295" fill="${wire?'none':'url(#enamel)'}" stroke-width="1.3"/>${sign}</g>
    <rect tabindex="0" role="button" aria-label="${escape(b.name)}. View building details" class="hit" x="8" y="${modern?-145:24}" width="284" height="${modern?578:409}" rx="5" fill="transparent"/>
    <g class="site-state" transform="translate(150 ${modern?-152:-4})" pointer-events="none"><path d="M-9 0L0 11 9 0" fill="#ffe0a1"/><circle r="7" cy="-6" fill="#faca71" stroke="#fff5d5" stroke-width="2"/></g>
  </g>`;
}
const defs=`<defs>
<radialGradient id="room-aura"><stop stop-color="#ffea95" stop-opacity=".94"/><stop offset=".4" stop-color="#ffac32" stop-opacity=".52"/><stop offset="1" stop-color="#ffac32" stop-opacity="0"/></radialGradient>
<linearGradient id="light-pane" x2="0" y2="1"><stop stop-color="#fffdd8"/><stop offset="1" stop-color="#ffb33a"/></linearGradient>
<linearGradient id="interior" x2="0" y2="1"><stop stop-color="#4b2718"/><stop offset=".5" stop-color="#714022"/><stop offset="1" stop-color="#ffca6e"/></linearGradient>
</defs>`;

// Keep labels in square coordinates so small facades have readable markers.
// The inset keeps the markers below the view switcher on narrow screens.
function endpoint(place,origin,accent,ink){
  if(!place)return '';
  const {x,y,k}=place;
  const top=y-(place.style==='tower'?575:405)*k, width=139*k, mark=Math.max(222,top-68*k);
  const corners=[-1,1].map(side=>
    `<path transform="scale(${side} 1)" d="M${width-28} ${top}h28v39 M${width} ${y-36}v39h-28"/>`).join('');
  const fill=origin?ink:accent, text=origin?accent:ink;
  const half=origin?59:46;
  return `<g transform="translate(${x} 0)">
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <g stroke="${ink}" stroke-width="8" opacity=".8">${corners}</g>
      <g stroke="${accent}" stroke-width="4">${corners}</g>
    </g>
    <g transform="translate(0 ${mark})">
      <path d="M-11 22L0 37 11 22" fill="${accent}" stroke="${ink}" stroke-width="2.5"/>
      <rect x="-${half+2}" y="-27" width="${2*half+4}" height="54" rx="15" fill="${ink}"/>
      <rect x="-${half}" y="-25" width="${2*half}" height="50" rx="13" stroke="${accent}" stroke-width="2.5" fill="${fill}"/>
      <text text-anchor="middle" fill="${text}" font-family="DM Sans, Arial, sans-serif" font-size="30" font-weight="700" y="10">${origin?'From':'To'}</text>
    </g>
  </g>`;
}

function connectionOverlay(connection,places,wire,signs){
  const {from,to,method}=connection;
  const source=Object.hasOwn(places,from)?places[from]:null;
  const target=from!==to&&Object.hasOwn(places,to)?places[to]:null;
  const manual=method==='walk';
  const accent=manual?'#ffcf73':'#8addff', ink=wire?'#07172c':'#29181e';
  const markers=endpoint(source,true,accent,ink)+endpoint(target,false,accent,ink);
  if(!source||!target)return markers;
  const path=routePoints({route:[from,to],manual},places);
  const d='M'+path.map(p=>p.join(' ')).join(' L');
  const offsets=Array.from({length:33},(_,i)=>(i+1)/100);
  const t=[.5,...offsets.flatMap(d=>[.5-d,.5+d])].find(p=>{
    const pos=along(path,p);
    return signs.every(s=>Math.abs(pos.x-s.x)>s.w+19||Math.abs(pos.y-s.y)>s.h+19);
  })??.5;
  const mid=along(path,t), next=along(path,t+.01);
  const angle=Math.atan2(next.y-mid.y,next.x-mid.x)*180/Math.PI;
  return `${markers}
    <g clip-path="url(#preview-lane)" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="${d}" stroke="${ink}" stroke-width="10" opacity=".72"/>
      <path d="${d}" stroke="${accent}" stroke-width="6" stroke-dasharray="${manual?'13 12':'1 13'}"/>
      ${[path[0],path.at(-1)].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="8" fill="${accent}" stroke="${ink}" stroke-width="4"/>`).join('')}
      <g transform="translate(${mid.x} ${mid.y}) rotate(${angle})">
        <circle r="18" fill="${ink}" stroke="${accent}" stroke-width="2"/>
        <path d="M-9 0H9 M2 -8L10 0 2 8" stroke="${accent}" stroke-width="4"/>
      </g>
    </g>`;
}

// The story's active office may already be preparing the next task. Only
// delivery progress tells us which end of this particular route to light.
export function deliveryCue(frame, reduced=false) {
  if(!frame.route)return null;
  const [from,to]=frame.route;
  const received=!!frame.arrival||frame.deliveryProgress===1;
  const progress=received?1:frame.flight?.progress??frame.deliveryProgress??0;
  const pulse=received?frame.arrival?.progress??(frame.elapsed-frame.start)/1000:progress*2;
  return {from,to,received,progress,site:received?to:from,
    pulse:reduced?0:Math.sin(Math.PI*Math.min(1,Math.max(0,pulse)))};
}

function drawActivity(svg,places,signScale) {
  const seal=svg.querySelector('#dispatch-seal');
  const glyph=seal.querySelector('path');
  const glow=seal.querySelector('ellipse');
  const trail=svg.querySelector('#dispatch-progress');
  const landing=svg.querySelector('#dispatch-landing');
  let previous='';
  return (cue,path,manual,reduced)=>{
    const key=cue?JSON.stringify([cue.from,cue.to,cue.received,manual,reduced]):'';
    if(previous!==key){
      previous=key;
      seal.setAttribute('visibility',cue?'visible':'hidden');
      landing.setAttribute('visibility',cue&&!cue.received?'visible':'hidden');
      trail.setAttribute('visibility',cue&&!reduced?'visible':'hidden');
      if(cue){
        const place=places[cue.site], dir=Math.sign(places[cue.to].x-places[cue.from].x);
        const x=place.x+dir*(cue.received?-1:1)*100*signScale;
        const y=place.y+(signHeight(place,false)-430)*place.k;
        seal.setAttribute('transform',`translate(${x} ${y}) scale(${Math.max(.72,signScale)})`);
        glyph.setAttribute('d',cue.received?'M-9 0l6 6L10-7':'M-10 0H9M1-8L9 0 1 8');
        glyph.setAttribute('transform',`scale(${cue.received?1:dir} 1)`);
        seal.querySelector('circle').setAttribute('fill',cue.received?'#1a5241':'#521828');
        landing.setAttribute('transform',`translate(${path.at(-1).join(' ')}) scale(1 ${manual?.35:1})`);
        trail.setAttribute('stroke',manual?'#ffe09d':'#fff9dc');
      }
    }
    if(!cue)return;
    glow.setAttribute('opacity',.42+.58*cue.pulse);
    trail.setAttribute('stroke-dashoffset',1-cue.progress);
  };
}

export function buildScene(container,city,wire,onSelect) {
  const places=arrange(city.buildings,wire);
  const ordered=Object.values(places).sort((a,b)=>a.y-b.y);
  const backdrop=wire?wireScenery():lighting+plaza(ordered)+
    '<g aria-hidden="true" pointer-events="none">'+ordered.map(facade).join('')+'</g>'+atmosphere;
  const signScale=Math.min(1,...Object.values(places).map(p=>p.k*1.1));
  const signs=Object.values(places).map(site=>({
    x:site.x, y:site.y+(signHeight(site,wire)-430)*site.k,
    w:77*signScale, h:23*signScale
  }));
  // The same cutouts protect the shop signs during selection and playback.
  const holes=signs.map(({x,y,w,h})=>`M${x-w} ${y-h}h${2*w}v${2*h}h-${2*w}Z`).join('');
  const structures=ordered.map(b=>building(b,wire,signScale)).join('');
  container.innerHTML=`<svg viewBox="0 0 1200 890" preserveAspectRatio="xMidYMid slice" role="group" aria-label="${escape(city.name)}. Select a building to inspect its sample history.">${defs}${backdrop}
    ${structures}
    ${wire?'':foreground(ordered.length)}
    ${wire?'':'<g id="street-life" pointer-events="none" aria-hidden="true"></g>'}
    <clipPath id="preview-lane"><path clip-rule="evenodd" d="M0 0H1200V890H0Z${holes}"/></clipPath>
    <g pointer-events="none" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round" clip-path="url(#preview-lane)">
      <path id="route-under" stroke="#371a15" stroke-width="6" opacity=".45"/><path id="route-front" stroke-width="3.5"/>
      ${wire?'':`<path id="dispatch-progress" visibility="hidden" pathLength="1" stroke-width="2.6" stroke-dasharray="1 1"/>
      <g id="dispatch-landing" visibility="hidden"><circle r="11" stroke="#431e1b" stroke-width="5"/><circle r="11" stroke="#ffe2a0" stroke-width="3"/></g>
      <g id="dispatch-seal" visibility="hidden">
        <ellipse rx="40" ry="40" fill="url(#room-aura)"/>
        <circle r="18" stroke="#ffda91" stroke-width="2.5"/>
        <path stroke="#fff4cd" stroke-width="4"/>
      </g>`}
    </g>
    <g id="actors"></g><g id="connection-preview" pointer-events="none" aria-hidden="true"></g></svg>`;
  const svg=container.firstElementChild;
  const overlay=svg.querySelector('#connection-preview');
  const originalLabel=svg.getAttribute('aria-label');
  const cast=createCast(svg.querySelector('#actors'));
  const water=svg.querySelector('#fountain-flow'), street=svg.querySelector('#street-life');
  const fountain=!wire&&createFountain(water), pedestrians=!wire&&createStreet(street);
  const showActivity=!wire&&drawActivity(svg,places,signScale);
  const trail=svg.querySelector('#dispatch-progress');
  const route=svg.querySelector('#route-front'), under=svg.querySelector('#route-under');
  const sites=[...svg.querySelectorAll('[data-site]')].map(el=>{
    const id=el.dataset.site;
    el.addEventListener('click',()=>onSelect(id));
    el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(id)}});
    const hit=el.querySelector('.hit');
    return {id,el,hit,label:hit.getAttribute('aria-label'),pin:el.querySelector('.site-state'),windows:el.querySelector('.lit-rooms'),door:el.querySelector('.inside-door')};
  });
  let lastRoute='',lastConnection='';
  return (frame,selection,reduced,connection)=>{
    const connectionKey=connection?JSON.stringify([connection.from,connection.to,connection.method,connection.pick]):'';
    if(lastConnection!==connectionKey){
      lastConnection=connectionKey;
      overlay.innerHTML=connection?connectionOverlay(connection,places,wire,signs):'';
      const action=connection?.pick==='to'?'destination':'start';
      svg.setAttribute('aria-label',connection?city.name+'. Select a route '+action+'.':originalLabel);
      for(const {id,hit,label,pin} of sites){
        const role=id===connection?.from?'. Current start':id===connection?.to?'. Current destination':'';
        hit.setAttribute('aria-label',connection?places[id].name+'. Select as '+action+role:label);
        pin.setAttribute('visibility',connection?'hidden':'visible');
      }
    }
    if(!wire){
      const ambient=!connection&&!reduced&&city.buildings.length>0;
      if(ambient){
        fountain(frame.elapsed);
        pedestrians(frame.elapsed);
      }
      for(const group of [water,street]){
        const display=ambient?'inline':'none';
        if(group.getAttribute('display')!==display)group.setAttribute('display',display);
      }
    }
    if(connection)frame={};
    const path=routePoints(frame,places);
    const cue=!wire&&path.length?deliveryCue(frame,reduced):null;
    const routeKey=JSON.stringify(path)+String(frame.manual);
    if(lastRoute!==routeKey) {
      lastRoute=routeKey;
      const d=path.length?'M'+path.map(pt=>pt.join(' ')).join(' L'):'';
      route.setAttribute('d',d);under.setAttribute('d',d);
      trail?.setAttribute('d',d);
      route.setAttribute('stroke',frame.manual?'#ffda83':wire?'#8ee6fc':'#fffbdf');
      route.setAttribute('stroke-dasharray',frame.manual?'9 9':'2 9');
    }
    if(!wire)showActivity(cue,path,frame.manual,reduced);
    const actors=actorsAt(frame,places,reduced);
    cast(actors,{wire,reduced});
    for(const {id,el,hit,windows,door} of sites){
      const light=frame.roomLighting?.[id];
      const dispatch=cue?.from===id&&!cue.received;
      const level=Math.max(light?.level||0,dispatch ? .6*(reduced?1:1-cue.progress) : 0);
      const place=places[id];
      const open=actors.some(a=>a.kind==='person'&&Math.abs(a.x-place.x)<18&&Math.abs(a.y-place.y)<25);
      door.setAttribute('opacity',open?'1':'0');
      windows.setAttribute('opacity',Math.min(1,level*(wire?.68:.85)+(reduced?0:(light?.burst||0)*.4)).toFixed(2));
      const current=connection?id===connection.from||id===connection.to:id===selection;
      if(hit.getAttribute('aria-pressed')!==String(current))hit.setAttribute('aria-pressed',String(current));
      el.classList.toggle('is-working',cue?id===cue.site:id===frame.active&&level>0);
    }
  };
}
