// Geometry shared by photographs, the blueprint, foot traffic and ledge landings.
const clamp = n => Math.max(0,Math.min(1,n));
export function arrange(buildings,wire=false) {
  const n=buildings.length;
  const placements={
    1:[[600,581,1.15]], 2:[[369,579,1.08],[831,579,1.08]],
    3:[[232,605,1.07],[600,558,1.15],[968,605,1.07]],
    4:[[151,628,.965],[413,559,.865],[692,548,1.055],[1031,618,1.02]],
  };
  // Keep the payroll entrance on the right so the queue stays on its plaza.
  const order=buildings.slice().sort((a,b)=>Number(a.id==='gusto')-Number(b.id==='gusto'));
  const hasTower=order.some(b=>b.style==='tower');
  return Object.fromEntries(order.map((b,i)=>{
    const [x,y,scale]=placements[n]?.[i]||[58+(i+.5)*1084/n,555+60*Math.abs((i+.5)*2/n-1),1084/n/300];
    // Allow for the taller roof and keep the selected marker in the cropped desktop view.
    const tower=b.style==='tower';
    const k=tower?Math.min(scale,(y-114)/575):hasTower?Math.min(.89,scale):scale;
    const floor=tower?172:wire?144:({clock:170,hotel:162,cafe:178,atelier:166}[b.style]||170);
    return [b.id,{...b,x,y,k,door:[x,y],ledge:[x,y-floor*k]}];
  }));
}
const dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
export function along(points,t) {
  const lengths=points.slice(1).map((p,i)=>dist(p,points[i]));
  const distance=lengths.reduce((a,b)=>a+b,0)*clamp(t);
  let left=distance;
  for(let i=0;i<lengths.length;i++){
    if(left>lengths[i]&&i<lengths.length-1){left-=lengths[i];continue;}
    const [x,y]=points[i], [u,v]=points[i+1], f=left/(lengths[i]||1);
    return {x:x+(u-x)*f,y:y+(v-y)*f,facing:u>=x?1:-1,distance};
  }
}
export function footPath(a,b){
  const s=Math.sign(b.x-a.x)||1;
  const lane=x=>600+Math.abs(x-600)*.14;
  const inset=Math.min(62,Math.abs(a.x-b.x)*.24);
  const start=a.x+inset*s,end=b.x-inset*s;
  return [a.door,[a.x+s*10,a.y+27],[start,lane(start)],
    ...((start-600)*(end-600)<0?[[600,600]]:[]),[end,lane(end)],[b.x-s*10,b.y+27],b.door];
}
export function routePoints(frame,places) {
  if(!frame.route)return [];
  const [a,b]=frame.route.map(id=>places[id]);
  if(!a||!b)return [];
  if(frame.manual)return footPath(a,b);
  const dir=Math.sign(b.x-a.x);
  return [[a.x+dir*80*a.k,a.ledge[1]],[b.x-dir*80*b.k,b.ledge[1]]];
}
function staffRoute(actor,places) {
  if(actor.route==='office-entry'){
    const destination=places.response;
    return [[destination.x-120,destination.y+94],[destination.x-34,destination.y+42],destination.door];
  }
  if(actor.carrying) return actor.route==='manual-gusto'
    ? footPath(places.booking,places.gusto)
    : [places.gusto.door,[places.gusto.x,places.gusto.y-18]];
  const i=Number(actor.id.split('-').at(-1))-1;
  const a=places.followup, b=places.gusto;
  const fountain=[[337,692],[374,707],[410,738],[452,752],[542,756],[580,766],[714,754],[757,737],[813,694],[842,701]][i];
  const wander=[fountain[0]+(i%2?-14:25),fountain[1]+(i%3-1)*10];
  const stop=[b.x+[-123,-99,-60,-32,35,59,88,111,-79,9][i],b.y+[84,83,100,95,87,87,56,60,53,114][i]];
  const linger=[stop[0]+(i%2?14:-12),stop[1]+(i%3-1)*15];
  const approach=[b.x-6,b.y+14];
  const r=actor.route;
  if(r==='jobber-in')return [[Math.max(12,a.x-136),a.y+130],[a.x-55,a.y+67],[a.x-8,a.y+23],a.door];
  if(r.startsWith('jobber-gusto-'))return [a.door,[a.x+15,a.y+33],[a.x+85,705+i*2],[340,724+i*2],...(i>1?[[405,750],[Math.min(fountain[0],560),771]]:[]),...(i>5?[[697,768]]:[]),fountain];
  if(r.startsWith('square-roam'))return [fountain,wander];
  if(r.startsWith('square-gusto'))return [wander,...(i<4?[[423,752]]:[]),...(i<6?[[553,773],[720,750]]:[]),[861,734+(i%3)*8],stop];
  if(r.startsWith('gusto-linger'))return [stop,linger];
  if(r.startsWith('gusto-queue'))return [linger,approach];
  if(r==='gusto-enter')return [approach,[b.x,b.y-18]];
  if(r.startsWith('gusto-leave'))return [b.door,[b.x+29,b.y+48],[b.x+58,749+(i%3)*13],[953-i*12,766+i*2],[752-i*29,774+(i%3)*9]];
  return null;
}
export function actorsAt(frame,places,reduced=false){
  const people=[];
  for (const actor of frame.people||[]) {
    const points=actor.points||staffRoute(actor,places);
    if(!points)continue;
    const pos=along(points,actor.progress);
    const entering=actor.route==='gusto-enter'||(actor.route==='jobber-in'&&actor.progress>.92);
    const factor=clamp((pos.y-490)/310);
    people.push({...pos,id:actor.id,kind:'person',carrying:actor.carrying,featured:actor.carrying,walking:!actor.stationary&&!reduced,
      opacity:actor.opacity,scale:(.78+factor*.28)*(actor.carrying?1.19:1),time:frame.elapsed,pose:entering?'enter':actor.carrying?'carry':actor.activity,
      facing:actor.stationary?(Number(actor.id.split('-').at(-1))%2?1:-1):pos.facing});
  }
  if (frame.route&&!frame.manual&&(frame.flight||frame.arrival)){
    const path=routePoints(frame,places);
    if(path.length)people.push({...along(path,frame.flight?.progress??1),kind:'pigeon',id:'pigeon',time:frame.elapsed,
      pose:frame.arrival?'land':'fly',landing:frame.arrival?.progress??0,featured:true,scale:1.04,opacity:1});
  }
  return reduced?[]:people;
}
