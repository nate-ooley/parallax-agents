import { wireScenery, wireBuilding } from './studio-wire.js';
import { createCast } from './studio-actors.js';
import { along, arrange, actorsAt, routePoints } from './studio-geometry.js';

const escape = text=>String(text??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const faces={
  clock: {box:'103 0 440 624',rows:[156,243],cols:[72,151,231],sign:307},
  cafe: {box:'725 0 442 624',rows:[148,235],cols:[68,149,231],sign:320},
  hotel: {box:'98 628 442 625',rows:[160,251],cols:[78,156,234],sign:324},
  atelier:{box:'718 628 454 625',rows:[157,247],cols:[73,147,228],sign:323},
};
const logos={jobber:'jobber.svg',n8n:'n8n.svg',maidluxe:'maidluxe-white.webp',gusto:'gusto.svg'};
const signHeight=(b,wire)=>wire?329:(faces[b.style]||faces.hotel).sign;
function building(b,wire,signScale) {
  const face=faces[b.style]||faces.hotel;
  const logo=Object.hasOwn(logos,b.logo)?'./art/'+logos[b.logo]:b.image;
  const color=wire?'#101e33':b.logo==='gusto'?'#fff2e2':b.logo==='jobber'?'#17493d':'#521828';
  const signY=signHeight(b,wire);
  const windows=(wire?[196,269]:face.rows).flatMap(y=>(wire?[74,150,226]:face.cols).map(x=>
      '<g transform="translate('+x+' '+y+')"><ellipse rx="54" ry="62" fill="url(#room-aura)"/><rect x="-13" y="-18" width="26" height="32" rx="1" fill="url(#light-pane)" opacity=".9"/><path d="M0-18V14M-13-6H13" stroke="#614127" stroke-width="1.3" opacity=".75"/></g>')).join('');
  const sign=logo?'<image href="'+escape(logo)+'" x="-59" y="-15" width="118" height="30" preserveAspectRatio="xMidYMid meet"/>':
    '<text text-anchor="middle" y="6" font-family="Georgia,serif" font-size="'+Math.min(23,224/Math.max(b.name.length,1))+'" fill="#fff4d6">'+escape(b.name)+'</text>';
  return `<g data-site="${escape(b.id)}" transform="translate(${b.x} ${b.y}) scale(${b.k}) translate(-150 -430)">
    <title>${escape(b.name)} · ${escape(b.role)}</title>
    ${wire?wireBuilding(b):`<path d="M4 429L302 429 386 466 103 448Z" fill="#40211c" opacity=".26" filter="url(#soft-shadow)"/><ellipse cx="150" cy="432" rx="157" ry="12" fill="#281619" opacity=".48" filter="url(#soft-shadow)"/>
      <svg width="300" height="434" viewBox="${face.box}" preserveAspectRatio="none" overflow="hidden"><image href="./art/facades.png" width="1254" height="1254"/></svg>`}
    <g class="lit-rooms" opacity="0" pointer-events="none">${windows}</g>
    <g class="inside-door" opacity="0" pointer-events="none"><path d="M131 425V367Q150 346 169 367V425Z" fill="#241a19"/><path d="M134 425V369Q150 349 166 369V425Z" fill="url(#interior)"/><path d="M134 424H166L180 442H116Z" fill="#ffd393" opacity=".46"/></g>
    <g transform="translate(150 ${signY}) scale(${signScale/b.k})" class="facade-sign"><rect x="-73" y="-19" width="146" height="38" rx="2" fill="${color}" stroke="#634524" stroke-width="3"/><rect x="-71" y="-17" width="142" height="34" rx="1" stroke="#f2d295" fill="none" stroke-width="1.3"/>${sign}</g>
    <rect tabindex="0" role="button" aria-label="${escape(b.name)}. View building details" class="hit" x="8" y="24" width="284" height="409" rx="5" fill="transparent"/>
    <g class="site-state" transform="translate(150 -4)" pointer-events="none"><path d="M-9 0L0 11 9 0" fill="#ffe0a1"/><circle r="7" cy="-6" fill="#faca71" stroke="#fff5d5" stroke-width="2"/></g>
  </g>`;
}
const defs=`<defs>
<filter id="soft-shadow" x="-50%" y="-100%" width="200%" height="300%"><feGaussianBlur stdDeviation="5"/></filter>
<radialGradient id="room-aura"><stop stop-color="#ffea95" stop-opacity=".94"/><stop offset=".4" stop-color="#ffac32" stop-opacity=".52"/><stop offset="1" stop-color="#ffac32" stop-opacity="0"/></radialGradient>
<linearGradient id="light-pane" x2="0" y2="1"><stop stop-color="#fffdd8"/><stop offset="1" stop-color="#ffb33a"/></linearGradient>
<linearGradient id="interior" x2="0" y2="1"><stop stop-color="#4b2718"/><stop offset=".5" stop-color="#714022"/><stop offset="1" stop-color="#ffca6e"/></linearGradient>
</defs>`;

// Keep labels in square coordinates so small facades have readable markers.
// The inset keeps the markers below the view switcher on narrow screens.
function endpoint(place,origin,accent,ink){
  if(!place)return '';
  const {x,y,k}=place;
  const top=y-405*k, width=139*k, mark=Math.max(222,y-473*k);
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

function connectionOverlay(connection,places,wire,signScale){
  const {from,to,method}=connection;
  const source=Object.hasOwn(places,from)?places[from]:null;
  const target=from!==to&&Object.hasOwn(places,to)?places[to]:null;
  const manual=method==='walk';
  const accent=manual?'#ffcf73':'#8addff', ink=wire?'#07172c':'#29181e';
  const markers=endpoint(source,true,accent,ink)+endpoint(target,false,accent,ink);
  if(!source||!target)return markers;
  const path=routePoints({route:[from,to],manual},places);
  const d='M'+path.map(p=>p.join(' ')).join(' L');
  // Crossing a shorter building can put a flight over its sign. Cut out
  // those sign rectangles and choose a clear point for the direction arrow.
  const signs=Object.values(places).map(site=>({
    x:site.x, y:site.y+(signHeight(site,wire)-430)*site.k,
    w:77*signScale, h:23*signScale
  }));
  const holes=signs.map(({x,y,w,h})=>`M${x-w} ${y-h}h${2*w}v${2*h}h-${2*w}Z`).join('');
  const offsets=Array.from({length:33},(_,i)=>(i+1)/100);
  const t=[.5,...offsets.flatMap(d=>[.5-d,.5+d])].find(p=>{
    const pos=along(path,p);
    return signs.every(s=>Math.abs(pos.x-s.x)>s.w+19||Math.abs(pos.y-s.y)>s.h+19);
  })??.5;
  const mid=along(path,t), next=along(path,t+.01);
  const angle=Math.atan2(next.y-mid.y,next.x-mid.x)*180/Math.PI;
  return `${markers}
    <clipPath id="preview-lane"><path clip-rule="evenodd" d="M0 0H1200V890H0Z${holes}"/></clipPath>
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

export function buildScene(container,city,wire,onSelect) {
  const places=arrange(city.buildings,wire);
  const backdrop=wire?wireScenery():'<image href="./art/square.png" width="1200" height="890" preserveAspectRatio="none"/>';
  const signScale=Math.min(1,...Object.values(places).map(p=>p.k*1.1));
  const structures=Object.values(places).sort((a,b)=>a.y-b.y).map(b=>building(b,wire,signScale)).join('');
  container.innerHTML=`<svg viewBox="0 0 1200 890" preserveAspectRatio="xMidYMid slice" role="group" aria-label="${escape(city.name)}. Select a building to inspect its sample history.">${defs}${backdrop}${structures}
    <g pointer-events="none" fill="none" stroke-linecap="round" stroke-linejoin="round"><path id="route-under" stroke="#371a15" stroke-width="6" opacity=".32"/><path id="route-front" stroke-width="3.5"/></g>
    <g id="actors"></g><g id="connection-preview" pointer-events="none" aria-hidden="true"></g></svg>`;
  const svg=container.firstElementChild;
  const overlay=svg.querySelector('#connection-preview');
  const originalLabel=svg.getAttribute('aria-label');
  const cast=createCast(svg.querySelector('#actors'));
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
      overlay.innerHTML=connection?connectionOverlay(connection,places,wire,signScale):'';
      const action=connection?.pick==='to'?'destination':'start';
      svg.setAttribute('aria-label',connection?city.name+'. Select a route '+action+'.':originalLabel);
      for(const {id,hit,label,pin} of sites){
        const role=id===connection?.from?'. Current start':id===connection?.to?'. Current destination':'';
        hit.setAttribute('aria-label',connection?places[id].name+'. Select as '+action+role:label);
        pin.setAttribute('visibility',connection?'hidden':'visible');
      }
    }
    if(connection)frame={};
    const path=routePoints(frame,places);
    const routeKey=JSON.stringify(path)+String(frame.manual);
    if(lastRoute!==routeKey) {
      lastRoute=routeKey;
      const d=path.length?'M'+path.map(pt=>pt.join(' ')).join(' L'):'';
      route.setAttribute('d',d);under.setAttribute('d',d);
      route.setAttribute('stroke',frame.manual?'#ffda83':wire?'#8ee6fc':'#fffbdf');
      route.setAttribute('stroke-dasharray',frame.manual?'9 9':'2 9');
    }
    const actors=actorsAt(frame,places,reduced);
    cast(actors,{wire,reduced});
    for(const {id,el,hit,windows,door} of sites){
      const light=frame.roomLighting?.[id];
      const level=light?.level||0;
      const place=places[id];
      const open=actors.some(a=>a.kind==='person'&&Math.abs(a.x-place.x)<18&&Math.abs(a.y-place.y)<25);
      door.setAttribute('opacity',open?'1':'0');
      windows.setAttribute('opacity',Math.min(1,level*(wire?.68:.85)+(reduced?0:(light?.burst||0)*.4)).toFixed(2));
      const current=connection?id===connection.from||id===connection.to:id===selection;
      if(hit.getAttribute('aria-pressed')!==String(current))hit.setAttribute('aria-pressed',String(current));
      el.classList.toggle('is-working',id===frame.active&&level>0);
    }
  };
}
