import { arrange, footPath } from './studio-geometry.js';
import { payroll, bookingStory } from './studio-story.js';

export const maxSites=8;
const clamp=n=>Math.min(1,Math.max(0,n));

// The original scenarios retain their own event and decision clocks. Each added
// company owns one extra chapter, entirely local, after a successful scenario.
export function makeStory(city,scenario='success',decision='') {
  const base=city.story==='payroll'?payroll:city.story==='booking'?bookingStory(scenario,decision):null;
  const original=base?.(0);
  const last=base?.(original.duration);
  const extras=city.buildings.filter(b=>b.custom);
  if(base&&(!extras.length||last.waiting||decision==='decline'))return base;
  const places=arrange(city.buildings);
  let duration=original?.duration||0;
  const steps=extras.map(site=>{
    const to=places[site.id], from=places[site.source], walk=site.method==='walk'||!from;
    const start=duration;
    const side=to.x>600?1:-1;
    const path=!walk?null:from?footPath(from,to):[
      [to.x+side*Math.min(142,to.x-10,1190-to.x),to.y+64],[to.x+side*25,to.y+40],to.door
    ];
    const distance=path?.slice(1).reduce((d,p,i)=>d+Math.hypot(p[0]-path[i][0],p[1]-path[i][1]),0);
    const transit=walk?Math.max(3200,Math.round(distance/8)*100):2100;
    const arrive=start+transit;
    duration=arrive+3100;
    return {start,arrive,end:duration,transit,walk,path,to,from};
  });
  const chapterTimes=[...(original?.chapterTimes||[]),...steps.map(s=>s.start)];
  const log=[...(last?.log||[])];
  for(const {start,arrive,from,to,walk} of steps){
    if(from)log.push({nodeId:from.id,at:start,title:walk?'Folder collected':'Pigeon dispatched',detail:'Sample handoff to '+to.name+'.'});
    log.push({nodeId:to.id,at:arrive,title:from?'Handoff received':'The office opens',detail:to.role});
  }
  return elapsed=>{
    if(!steps.length)return {title:'A new neighborhood',caption:'Give each building a job. Choose a pigeon for a digital request or a courier for a hand delivery.',from:'Empty square',to:'First building',portrait:'office',start:0,elapsed:0,duration:1,chapterTimes:[],people:[],log:[]};
    if(base&&elapsed<original.duration)return {...base(elapsed),duration,chapterTimes};
    const step=steps.findLast(s=>s.start<=elapsed)||steps[0];
    const {walk,to,from,path,start,transit,arrive,end}=step;
    const t=elapsed-start, progress=clamp(t/transit), delivered=elapsed>=arrive;
    const age=elapsed-arrive;
    const manual=!!from&&walk;
    const title=delivered?to.name+' at work':manual?'A delivery on foot':!from?'Opening the office':'A message takes flight';
    const caption=delivered?to.role:manual?'A courier steps out of '+from.name+' with a red folder and walks it to '+to.name+'.':
      from?'A white pigeon flies from '+from.name+' to the window at '+to.name+'.':'A team member crosses the square to open '+to.name+'.';
    const nodeStates={...last?.nodeStates};
    for(const s of steps)nodeStates[s.to.id]={label:elapsed>=s.end?'Complete':elapsed>=s.arrive?'Received':elapsed>=s.start?'On the way':'Waiting'};
    return {duration,elapsed,chapterTimes,start:delivered?arrive:start,title,caption,from:from?.name||'The square',to:to.name,
      portrait:delivered?'office':manual?'courier':walk?'staff':'bird',active:delivered?to.id:from?.id,
      manual,deliveryProgress:progress,route:from?[from.id,to.id]:null,progress,flight:!walk&&!delivered?{progress}:null,
      arrival:delivered?{progress:clamp(age/800)}:null,
      people:walk&&age<400?[{id:'visitor-1',points:path,progress,opacity:Math.min(clamp(t/280),clamp(1-age/400)),activity:'walk',carrying:manual,stationary:delivered}]:[],
      roomLighting:{[to.id]:{level:clamp(age/180)*clamp((end-elapsed)/1150),burst:clamp(age/140)*clamp(1-age/850)}},
      nodeStates,log:log.filter(e=>e.at<=elapsed)};
  };
}
