import { arrange, footPath } from './studio-geometry.js';
import { payroll, bookingStory } from './studio-story.js';

export const maxSites=8;
const clamp=n=>Math.min(1,Math.max(0,n));
const clean=value=>typeof value==='string'?value.trim().replace(/\s+/gu,' '):'';
const normalized=value=>clean(value).normalize('NFKC').toLowerCase();
export const isGusto=site=>site?.id==='gusto'||site?.app==='gusto'||site?.logo==='gusto'||normalized(site?.name)==='gusto';

export function validateRoute(city,route) {
  const from=city.buildings.find(site=>site.id===route?.from);
  const to=city.buildings.find(site=>site.id===route?.to);
  if(!from||!to)return 'Choose a starting building and a destination in this city.';
  if(from===to)return 'Select two different buildings.';
  if(!['bird','walk'].includes(route.method))return 'Choose a pigeon or a courier.';
  if(route.method==='bird'&&(isGusto(from)||isGusto(to)))return 'Gusto handoffs require a walking courier.';
  const label=normalized(route.label);
  if(!label)return 'Describe what is being delivered.';
  const duplicate=city.routes?.some(other=>
    (!route.id||other.id!==route.id)&&other.from===route.from&&other.to===route.to&&
    other.method===route.method&&normalized(other.label)===label);
  return duplicate?'This route already exists. Change a building, delivery method or description.':'';
}

// A preview starts at zero with an isolated log. The same clock plays each
// connection exactly once in the full story, including explicit return trips.
export function makeRoutePreview(city,route) {
  const error=validateRoute(city,route);
  if(error)throw new RangeError(error);
  return timeline(city,[route]);
}

export function makeStory(city,scenario='success',decision='') {
  const base=city.story==='payroll'?payroll:city.story==='booking'?bookingStory(scenario,decision):null;
  const last=base?.(base(0).duration);
  if(last?.waiting||last?.log.at(-1)?.type==='approval.rejected')return base;

  // The first chapter for an added building may start in the street. Later
  // handoffs are independent of the order in which buildings were created.
  const chapters=city.buildings.filter(b=>b.custom).map(site=>({
    siteId:site.id,from:site.source,to:site.id,method:site.method
  }));
  const seen=new Set();
  for(const route of city.routes||[]){
    if(!route.id||seen.has(route.id)||validateRoute(city,route))continue;
    seen.add(route.id);
    chapters.push(route);
  }
  if(base&&!chapters.length)return base;
  return timeline(city,chapters,base,last);
}

function timeline(city,chapters,base,last) {
  const places=arrange(city.buildings);
  let duration=last?.duration||0;
  const siteTimes={},routeTimes={};
  const steps=chapters.map(chapter=>{
    const to=places[chapter.to],from=places[chapter.from];
    const walk=chapter.method==='walk'||!from||isGusto(from)||isGusto(to);
    const start=duration;
    if(chapter.siteId)siteTimes[chapter.siteId]=start;
    if(chapter.id)routeTimes[chapter.id]=start;
    const side=to.x>600?1:-1;
    const path=!walk?null:from?footPath(from,to):[
      [to.x+side*Math.min(142,to.x-10,1190-to.x),to.y+64],[to.x+side*25,to.y+40],to.door
    ];
    const distance=path?.slice(1).reduce((d,p,i)=>d+Math.hypot(p[0]-path[i][0],p[1]-path[i][1]),0);
    const transit=walk?Math.max(3200,Math.round(distance/8)*100):2100;
    const arrive=start+transit;
    duration=arrive+3100;
    return {start,arrive,end:duration,transit,walk,path,to,from,routeId:chapter.id,label:clean(chapter.label)};
  });
  const chapterTimes=[...(last?.chapterTimes||[]),...steps.map(s=>s.start)];
  const clock={duration,chapterTimes,siteTimes,routeTimes};
  const log=[...(last?.log||[])];
  for(const {start,arrive,from,to,walk,label,routeId} of steps){
    if(from)log.push({nodeId:from.id,routeId,at:start,title:walk?'Folder collected':'Pigeon dispatched',
      detail:label?label+' → '+to.name:'Sample handoff to '+to.name+'.'});
    log.push({nodeId:to.id,routeId,at:arrive,title:from?'Handoff received':'The office opens',
      detail:label?label+' from '+from.name:to.role});
  }
  return elapsed=>{
    if(!steps.length)return {...clock,title:'A new neighborhood',caption:'Give each building a job. Choose a pigeon for a digital request or a courier for a hand delivery.',from:'Empty square',to:'First building',portrait:'office',start:0,elapsed:0,duration:1,people:[],log:[]};
    if(base&&elapsed<last.duration)return {...base(elapsed),...clock};
    const step=steps.findLast(s=>s.start<=elapsed)||steps[0];
    const {walk,to,from,path,start,transit,arrive,end,routeId,label}=step;
    const t=elapsed-start, progress=clamp(t/transit), delivered=elapsed>=arrive;
    const age=elapsed-arrive;
    const manual=!!from&&walk;
    const title=delivered?to.name+' at work':manual?'A delivery on foot':!from?'Opening the office':'A message takes flight';
    const caption=label
      ?delivered?to.name+' receives “'+label+'” from '+from.name+'.'
        :(manual?'A courier carries':'A white pigeon carries')+' “'+label+'” from '+from.name+' to '+to.name+'.'
      :delivered?to.role:manual?'A courier steps out of '+from.name+' with a red folder and walks it to '+to.name+'.':
        from?'A white pigeon flies from '+from.name+' to the window at '+to.name+'.':'A team member crosses the square to open '+to.name+'.';

    // A later scheduled arrival must never mask an earlier delivery in progress.
    const nodeStates={...last?.nodeStates};
    for(const s of steps){
      if(elapsed<s.start){
        nodeStates[s.to.id]??={label:'Waiting'};
        continue;
      }
      if(s.from)nodeStates[s.from.id]={label:elapsed<s.arrive?'Sending':'Sent'};
      nodeStates[s.to.id]={label:elapsed>=s.end?'Complete':elapsed>=s.arrive?'Received':'On the way'};
    }
    return {...clock,elapsed,routeId,start:delivered?arrive:start,title,caption,from:from?.name||'The square',to:to.name,
      portrait:delivered?'office':manual?'courier':walk?'staff':'bird',active:delivered?to.id:from?.id,
      manual,deliveryProgress:progress,route:from?[from.id,to.id]:null,progress,flight:!walk&&!delivered?{progress}:null,
      arrival:delivered?{progress:clamp(age/800)}:null,
      people:walk&&age<400?[{id:'visitor-1',points:path,progress,opacity:Math.min(clamp(t/280),clamp(1-age/400)),activity:'walk',carrying:manual,stationary:delivered}]:[],
      roomLighting:{[to.id]:{level:clamp(age/180)*clamp((end-elapsed)/1150),burst:clamp(age/140)*clamp(1-age/850)}},
      metrics:last?.metrics,connections:last?.connections,nodeStates,log:log.filter(e=>e.at<=elapsed)};
  };
}
