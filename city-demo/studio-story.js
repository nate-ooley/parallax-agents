import { getDemoFrame, DEMO_DURATION } from './demo.js';
import { AGENTS, createState, getScenarioEvents, getRecoveryEvents, getApprovalEvents, reduceEvent, getMetrics } from './engine.js';
import { getConnectionSnapshot } from './connections.js';

export const templates = [
  {id:'maidluxe', name:'MaidLuxe quarter', story:'payroll', buildings:[
    {id:'followup',name:'Jobber',style:'hotel',role:'Ten team members record 24 visits for the week.',logo:'jobber'},
    {id:'response',name:'n8n',style:'atelier',role:'The scheduler asks the dashboard to prepare the week.',logo:'n8n'},
    {id:'booking',name:'MaidLuxe',style:'clock',role:'The office checks visits and prepares a payroll file for review.',logo:'maidluxe'},
    {id:'gusto',name:'Gusto',style:'cafe',role:'A person uploads and reviews the file here. Payroll stays manual.',logo:'gusto'}
  ]},
  {id:'harbor', name:'Harbor Home Services', story:'booking', buildings:AGENTS.map((agent,i)=>({
    id:agent.id,name:['Lead response','Booking','Follow-up'][i],style:['atelier','clock','cafe'][i],role:agent.role+'. '+agent.output+'.'
  }))}
];

const chapters=[
  [0,'At the Jobber door','Ten teammates arrive in shifts. Each walks inside to log the visits they finished this week.','staff','Jobber','Recording visits'],
  [8600,'The week is logged','Together, the team recorded 24 visits. They head toward the fountain while the office checks the week.','staff','Jobber','24 visits recorded'],
  [9800,'The clock starts','The n8n schedule tells MaidLuxe it’s time to prepare the week.','office','n8n','Schedule started'],
  [10600,'A request takes flight','A white pigeon carries the scheduled request from n8n to the MaidLuxe office.','bird','n8n','MaidLuxe'],
  [12000,'The office lights up','The pigeon settles on the ledge. Inside, the team starts preparing the week.','bird','n8n','MaidLuxe'],
  [12700,'Checking the visit log','MaidLuxe sends a pigeon to Jobber for the team’s completed visits.','bird','MaidLuxe','Jobber'],
  [14100,'At the Jobber window','The request has landed. Jobber gathers the records for all ten teammates.','bird','MaidLuxe','Jobber'],
  [14800,'The records return','A pigeon brings 24 visit records back to the MaidLuxe office.','bird','Jobber','MaidLuxe'],
  [16200,'Back at the office','The pigeon folds its wings. The windows glow as the office receives all 24 visits.','bird','Jobber','MaidLuxe'],
  [16900,'A check by the fountain','The team chats by the fountain while the dashboard totals the week’s visits and calculates pay.','staff','24 visits','10 teammates'],
  [22000,'An office review','Camille checks the calculated amounts against the visit log before approving the file.','office','MaidLuxe','In review'],
  [23600,'Ready to carry','Camille approves the sample week and passes the red folder to Julien.','office','MaidLuxe','Approved'],
  [25000,'A delivery on foot','Julien leaves MaidLuxe with the approved payroll file under his arm. He follows the cobblestones to Gusto.','courier','MaidLuxe','Gusto'],
  [34000,'Through the door','Julien steps inside Gusto with the red folder. The team waits outside.','courier','MaidLuxe','Gusto'],
  [35000,'A final check','Inside Gusto, Julien reviews the sample file by hand. The team gathers by the entrance.','office','Gusto','Manual review'],
  [38000,'Payday in the square','The review is complete. Teammates take turns entering Gusto, then leave for home. No money moves.','staff','Gusto','Sample payday'],
  [57000,'The walk home','The last teammates walk back through the square. The office windows dim as the day winds down.','staff','Gusto','Heading home'],
  [68000,'The square grows quiet','All ten teammates have headed home. Replay the day or select a building to see its part in the story.','staff','24 visits','Day complete'],
];
const payrollRoutes = { 'n8n-dashboard':['response','booking'], 'dashboard-jobber':['booking','followup'], 'jobber-dashboard':['followup','booking'] };
export function payroll(time) {
  const frame=getDemoFrame(time);
  const [start,title,caption,portrait,from,to]=chapters.findLast(c=>c[0]<=time)||chapters[0];
  const flight=frame.flight||frame.arrival;
  const route=flight?payrollRoutes[flight.id||flight.routeId]:time>=25000&&time<35000?['booking','gusto']:null;
  return { ...frame, start,title,caption,portrait,from,to,route, duration:DEMO_DURATION,manual:portrait==='courier',
    deliveryProgress:portrait==='courier'?Math.min(1,(time-25000)/9000):undefined,
    active:frame.activeNode||route?.[1], log:frame.events.map(e=>({...e,title:e.label})), chapterTimes:[0,9800,16900,25000,35000,38000,57000] };
}

export function bookingStory(scenario='success',decision='') {
  const events=getScenarioEvents(scenario);
  const initialCount=events.length;
  if(scenario==='failure'&&decision==='recover')events.push(...getRecoveryEvents());
  if(scenario==='review'&&['approve','decline'].includes(decision))events.push(...getApprovalEvents(decision==='approve'));
  let state=createState();
  const interval=3400;
  const snapshots=events.map((e,index)=>{
    state=reduceEvent(state,e);
    return {at:index*interval, state, event:e};
  });
  const duration=events.length*interval;
  return time=>{
    const {at,state,event}=snapshots.findLast(s=>s.at<=time)||snapshots[0];
    const previous=state.events.at(-2);
    const elapsed=time-at;
    const transfer=previous&&previous.agentId!==event.agentId&&elapsed<2300;
    const route=transfer?[previous.agentId,event.agentId]:null;
    const name=id=>templates[1].buildings.find(b=>b.id===id).name;
    const waiting=state.pendingApproval?'review':event.type==='run.failed'?'failure':'';
    const arrival=transfer&&elapsed>=1750;
    const lead=event.type==='run.started'&&event.agentId==='response';
    const staff=lead&&elapsed<3150?[{id:'office-1',route:'office-entry',activity:'walk',progress:elapsed/3150,opacity:Math.min(1,elapsed/220,(3150-elapsed)/280)}]:[];
    const level=arrival?1:transfer?.12:Math.max(.2,1-elapsed/5000);
    const label=transfer?(arrival?'At the window':'On the wing'):event.title.replace('sample ','');
    const caption=transfer?(arrival?'The pigeon folds its wings on the ledge. '+event.detail:'A white pigeon carries '+(event.agentId==='booking'?'Jamie’s service request':'the confirmed appointment')+' from '+name(previous.agentId)+' to '+name(event.agentId)+'.'):lead?'Jamie requests an AC tune-up online. As the office opens, the response agent checks the address and how Jamie wants to be contacted.':event.detail;
    return {time,elapsed:time,start:at,title:label,caption,portrait:transfer?'bird':lead?'staff':'office',active:event.agentId,route,
      from:transfer?name(previous.agentId):name(event.agentId),to:transfer?name(event.agentId):state.agents[event.agentId].statusLabel,
      people:staff,flight:transfer&&!arrival?{progress:elapsed/1750}:null,arrival:arrival?{progress:(elapsed-1750)/550}:null,
      roomLighting:{[event.agentId]:{level,burst:arrival?1-(elapsed-1750)/550:0}},
      log:state.events.map((e,i)=>({...e,nodeId:e.agentId,at:i*interval})),metrics:getMetrics(state),connections:getConnectionSnapshot(state),nodeStates:state.agents,
      waiting:events.length===initialCount&&waiting, duration,chapterTimes:snapshots.map(s=>s.at)};
  };
}
