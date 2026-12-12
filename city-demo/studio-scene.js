import { wireScenery, wireBuilding } from './studio-wire.js';
import { createCast } from './studio-actors.js';
import { arrange, actorsAt, routePoints } from './studio-geometry.js';

const escape = text=>String(text??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const faces={
  clock: {box:'103 0 440 624',rows:[156,243],cols:[72,151,231],sign:307},
  cafe: {box:'725 0 442 624',rows:[148,235],cols:[68,149,231],sign:320},
  hotel: {box:'98 628 442 625',rows:[160,251],cols:[78,156,234],sign:324},
  atelier:{box:'718 628 454 625',rows:[157,247],cols:[73,147,228],sign:323},
};
const logos={jobber:'jobber.svg',n8n:'n8n.svg',maidluxe:'maidluxe-white.webp',gusto:'gusto.svg'};
function building(b,wire,signScale) {
  const face=faces[b.style]||faces.hotel;
  const logo=Object.hasOwn(logos,b.logo)?'./art/'+logos[b.logo]:b.image;
  const color=wire?'#101e33':b.logo==='gusto'?'#fff2e2':b.logo==='jobber'?'#17493d':'#521828';
  const signY=wire?329:face.sign;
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
export function buildScene(container,city,wire,onSelect) {
  const places=arrange(city.buildings,wire);
  const backdrop=wire?wireScenery():'<image href="./art/square.png" width="1200" height="890" preserveAspectRatio="none"/>';
  const signScale=Math.min(1,...Object.values(places).map(p=>p.k*1.1));
  const structures=Object.values(places).sort((a,b)=>a.y-b.y).map(b=>building(b,wire,signScale)).join('');
  container.innerHTML=`<svg viewBox="0 0 1200 890" preserveAspectRatio="xMidYMid slice" role="group" aria-label="${escape(city.name)}. Select a building to inspect its sample history.">${defs}${backdrop}${structures}
    <g pointer-events="none" fill="none" stroke-linecap="round" stroke-linejoin="round"><path id="route-under" stroke="#371a15" stroke-width="6" opacity=".32"/><path id="route-front" stroke-width="3.5"/></g>
    <g id="actors"></g></svg>`;
  const svg=container.firstElementChild;
  const cast=createCast(svg.querySelector('#actors'));
  const route=svg.querySelector('#route-front'), under=svg.querySelector('#route-under');
  const sites=[...svg.querySelectorAll('[data-site]')].map(el=>{
    const id=el.dataset.site;
    el.addEventListener('click',()=>onSelect(id));
    el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onSelect(id)}});
    return {id,el,hit:el.querySelector('.hit'),windows:el.querySelector('.lit-rooms'),door:el.querySelector('.inside-door')};
  });
  let lastRoute='';
  return (frame,selection,reduced)=>{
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
      const current=id===selection;
      if(hit.getAttribute('aria-pressed')!==String(current))hit.setAttribute('aria-pressed',String(current));
      el.classList.toggle('is-working',id===frame.active&&level>0);
    }
  };
}
