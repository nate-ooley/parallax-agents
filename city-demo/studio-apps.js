// A display catalog only. All signs are bundled locally and all activity is simulated.
const ivory='#fffdf8';
export const apps=[
  {id:'buildertrend',name:'Buildertrend',style:'hotel',file:'buildertrend.svg',color:ivory,job:'Project planning',
    role:'The project manager adds the site notes to the renovation schedule.'},
  {id:'housecall',name:'Housecall Pro',style:'atelier',file:'housecall-pro.svg',color:ivory,job:'Field service',
    role:'The dispatcher assigns a technician and confirms the site visit.'},
  {id:'highlevel',name:'HighLevel (GHL)',style:'tower',file:'highlevel.png',color:'#10283f',job:'Leads and follow-up',
    role:'The team reviews a new inquiry and assigns the next follow-up.'},
  {id:'google',name:'Google',style:'cafe',file:'google.png',color:ivory,job:'Calendar and inbox',
    role:'The coordinator checks the calendar for an available site visit.'},
  {id:'apple',name:'Apple',style:'hotel',file:'apple.svg',color:ivory,job:'Mobile field notes',
    role:'The technician records measurements and photos on a phone during the visit.'},
  {id:'microsoft',name:'Microsoft',style:'clock',file:'microsoft.png',color:ivory,job:'Team coordination',
    role:'The office shares the project schedule with the team in Microsoft Teams.'},
  {id:'quickbooks',name:'QuickBooks Online',style:'clock',file:'quickbooks.svg',color:ivory,job:'Invoicing',
    role:'The bookkeeper prepares a draft invoice for review.'},
  {id:'zapier',name:'Zapier',style:'atelier',file:'zapier.svg',color:ivory,job:'Automation',
    role:'A sample automation passes a new job summary to the next app.'},
  {id:'slack',name:'Slack',style:'cafe',file:'slack.svg',color:ivory,job:'Team messages',
    role:'The team reviews a sample update in the project channel.'},
  {id:'jobber',name:'Jobber',style:'hotel',file:'jobber.svg',color:'#17493d',job:'Service visits',
    role:'The field crew records completed visits and hours.'},
  {id:'n8n',name:'n8n',style:'atelier',file:'n8n.svg',color:'#521828',job:'Workflows',
    role:'The scheduler requests a summary of the week’s completed work.'},
  {id:'gusto',name:'Gusto',style:'cafe',file:'gusto.svg',color:'#fff2e2',job:'Manual payroll',
    role:'A person receives the sample payroll folder and reviews it by hand.'},
  {id:'maidluxe',name:'MaidLuxe',style:'clock',file:'maidluxe-white.webp',color:'#521828',job:'Dashboard',
    role:'The office reviews visit totals and prepares a sample payroll file.'}
];
export const appById=id=>apps.find(app=>app.id===id);
export const logoURL=app=>'./art/'+app.file;

export function appDistrict(){
  // Building order controls the skyline. Routes are editable independently.
  const buildings=['google','apple','highlevel','housecall','buildertrend','microsoft'].map(id=>{
    const {name,style,role}=appById(id);
    return {id,name,style,role,logo:id};
  });
  const routes=[
    ['google','highlevel','Kitchen renovation inquiry'],
    ['highlevel','housecall','Request for a site visit'],
    ['housecall','apple','Tuesday appointment and site checklist'],
    ['apple','buildertrend','Site photos and measurements'],
    ['buildertrend','microsoft','Renovation schedule for the team']
  ].map(([from,to,label],index)=>({id:'visit-'+index,from,to,label,method:'bird'}));
  return {id:'apps',name:'Saint-Martin · App district',story:'custom',buildings,routes};
}
