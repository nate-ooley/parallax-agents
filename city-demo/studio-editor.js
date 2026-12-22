import { maxSites, isGusto } from './studio-routes.js';
import { apps, appById, logoURL } from './studio-apps.js';

const facades=[['clock','Clock tower'],['hotel','Grand hôtel'],['atelier','Atelier'],['cafe','Café'],['tower','Modern glass tower']];
const html=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const option=(value,label,selected)=>'<option value="'+html(value)+'"'+(value===selected?' selected':'')+'>'+html(label)+'</option>';
const label=(text,field)=>'<label>'+text+field+'</label>';
const input=(name,limit,example,value='')=>'<input required name="'+name+'" maxlength="'+limit+'" placeholder="'+html(example)+'" value="'+html(value)+'">';
const clean=(data,key)=>String(data.get(key)||'').trim();

async function readImage(file){
  if(!file?.size)return '';
  if(file.size>2*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))
    throw Error('Choose a PNG, WebP or JPEG under 2 MB.');
  const bitmap=await createImageBitmap(file).catch(()=>null);
  if(!bitmap)throw Error('This image could not be opened. Try another file.');
  const scale=Math.min(1,480/bitmap.width,180/bitmap.height);
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));
  canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/png');
}

export function initEditor({getCity,cities,openCity,stop,resume,dialog,persistent=false}){
  const instructions=persistent?'Changes save to this customer folder on this Mac. Use sample data only.':'Drafts stay in this tab until you reload or close it. Use sample information only.';
  let resumeOnClose=false;
  dialog.addEventListener('close',()=>{if(resumeOnClose)resume();resumeOnClose=false});
  function finish(city,focusId){
    resumeOnClose=false;
    dialog.close();
    openCity(city,focusId);
  }
  function show(title,fields,action,submit){
    if(!dialog.open)resumeOnClose=stop();
    dialog.innerHTML='<form><div class="dialog-bar"><h2 id="dialog-title">'+html(title)+'</h2><button type="button" aria-label="Close dialog" data-close>×</button></div>'+
      fields+'<p class="fine">'+instructions+'</p><p class="form-error" role="alert"></p>'+
      (action?'<div><button type="submit" class="primary">'+html(action)+'</button><button type="button" class="secondary" data-close>Cancel</button></div>':'')+'</form>';
    const form=dialog.querySelector('form');
    for(const el of form.querySelectorAll('[data-close]'))el.onclick=()=>dialog.close();
    form.onsubmit=async event=>{
      event.preventDefault();
      if(!submit||form.inert)return;
      const data=new FormData(form);
      form.inert=true;
      try{
        if(!clean(data,'name'))throw Error('Enter a name.');
        await submit(data,form);
      }catch(error){form.querySelector('[role=alert]').textContent=error.message}
      finally{form.inert=false}
    };
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
    form.querySelector('input,select,button.entry,[data-app]')?.focus({preventScroll:true});
    return form;
  }
  function ensureUnique(name,ignore){
    if(cities.some(c=>c!==ignore&&c.name.toLowerCase()===name.toLowerCase()))throw Error('A city with that name is already open.');
  }
  function create(source){
    const choices=option('','An empty square',source?.id)+cities.map(c=>option(c.id,c.name,source?.id)).join('');
    show('New city',label('City name',input('name',42,'Saint-Germain'))+label('Start with','<select name="base">'+choices+'</select>'),'Create city',data=>{
      const name=clean(data,'name');
      ensureUnique(name);
      const base=cities.find(c=>c.id===data.get('base'));
      const city={id:crypto.randomUUID(),name,draft:true,story:base?.story||'custom',buildings:structuredClone(base?.buildings||[]),routes:structuredClone(base?.routes||[])};
      cities.push(city);
      finish(city);
    });
  }
  function catalog(){
    const cards=apps.map(app=>
      '<button type="button" data-app="'+app.id+'"><span class="app-logo" style="background:'+app.color+'"><img alt="" src="'+logoURL(app)+'"></span>'+
      '<strong>'+html(app.name)+'</strong><small>'+html(app.job)+'</small></button>').join('');
    const form=show('Add a building','<p class="fine">Choose an app for a sample handoff. No accounts are connected.</p>'+
      '<div class="app-grid">'+cards+'</div>');
    const custom=document.createElement('button');
    custom.type='button';custom.className='secondary';custom.textContent='＋ Custom building';
    form.querySelector('.app-grid').before(custom);
    custom.onclick=()=>siteForm(null,null);
    for(const el of form.querySelectorAll('[data-app]'))el.onclick=()=>siteForm(null,appById(el.dataset.app));
  }
  function siteForm(edit,preset){
    const city=getCity();
    const sites=city.buildings;
    const before=edit?sites.slice(0,sites.indexOf(edit)):sites;
    if(!edit&&sites.length>=maxSites){
      const form=show('The square is full','<p>Each square fits '+maxSites+' buildings. Start another city for more companies.</p><button class="entry" type="button">＋ Start a new city</button>');
      form.querySelector('.entry').onclick=()=>create();
      return;
    }
    if(!edit&&preset===undefined)return catalog();
    const app=edit?appById(edit.app||edit.logo):preset;
    const defaults=edit||app;
    const selected=edit?.source||before.at(-1)?.id;
    const copy=city.draft?'':'<p class="fine">This opens a copy and keeps the original story intact.</p>'+label('Name your copy',input('cityName',42,'City name',city.name+' copy'));
    const route=before.length?'<div class="pair">'+
      label('Handoff from','<select name="source">'+before.map(b=>option(b.id,b.name,selected)).join('')+'</select>')+
      label('Delivery','<select name="method">'+option('bird','Pigeon · digital',edit?.method)+option('walk','Courier · on foot',edit?.method|| (selected==='gusto'?'walk':'bird'))+'</select>')+'</div>':'';
    const originalLogo=edit?edit.logo:app?.id;
    const fields=(!edit?'<button type="button" data-catalog>← Choose another app</button>':'')+
      copy+label('Company or building',input('name',32,'e.g. Lumière Studio',defaults?.name))+
      label('What happens here?',input('role',140,'e.g. Camille reviews the new project brief.',defaults?.role))+
      label('Architecture','<select name="style">'+facades.map(([key,title])=>option(key,title,defaults?.style||facades[before.length%4][0])).join('')+'</select>')+
      (app?'<label class="check"><input type="checkbox" name="branded"'+(originalLogo?' checked':'')+'> Use the '+html(app.name)+' logo</label>':'')+
      label('Upload a replacement logo · optional','<input type="file" name="image" accept="image/png,image/jpeg,image/webp">')+
      (edit?.image?'<label class="check"><input type="checkbox" name="remove"> Remove uploaded logo</label>':'')+route;
    const form=show(edit?'Edit building':'Add a building',fields,edit?'Apply changes':'Add building',async(data,current)=>{
      const name=clean(data,'name'), role=clean(data,'role');
      if(!role)throw Error('Describe what the team does here.');
      if(sites.some(b=>b!==edit&&b.name.toLowerCase()===name.toLowerCase()))throw Error('Choose a different building name.');
      const identity={name,app:app?.id};
      if(edit&&isGusto(identity)&&city.routes?.some(r=>r.method==='bird'&&(r.from===edit.id||r.to===edit.id)))
        throw Error('Change this building’s pigeon routes to courier first. Gusto requires manual delivery.');
      if(!city.draft){
        if(!clean(data,'cityName'))throw Error('Name your copy of the city.');
        ensureUnique(clean(data,'cityName'));
      }
      const image=await readImage(data.get('image'))||(data.has('remove')||data.has('branded')?'':edit?.image||'');
      if(!dialog.open||!current.isConnected)return;
      const source=clean(data,'source');
      const building={id:edit?.id||crypto.randomUUID(),custom:true,...identity,role,image,source,
        logo:!image&&data.has('branded')?app?.id:'',
        style:clean(data,'style'),method:source&&!isGusto(identity)&&!isGusto(before.find(b=>b.id===source))?clean(data,'method'):'walk'};
      const draft=city.draft?city:{...structuredClone(city),id:crypto.randomUUID(),draft:true,name:clean(data,'cityName')};
      if(edit)draft.buildings[sites.indexOf(edit)]=building;
      else draft.buildings.push(building);
      if(isGusto(building))for(const b of draft.buildings)if(b.source===building.id)b.method='walk';
      if(!city.draft)cities.push(draft);
      finish(draft,building.id);
    });
    if(!edit)form.querySelector('[data-catalog]').onclick=catalog;
    if(app)form.elements.image.onchange=()=>{if(form.elements.image.files.length)form.elements.branded.checked=false};
    if(before.length){
      const {source,method}=form.elements;
      let preferred=method.value;
      method.onchange=()=>{preferred=method.value};
      source.onchange=form.elements.namedItem('name').oninput=()=>{
        const manual=isGusto(before.find(b=>b.id===source.value))||isGusto({app:app?.id,name:form.elements.namedItem('name').value});
        method.querySelector('[value=bird]').disabled=manual;
        method.value=manual?'walk':preferred;
      };
      source.onchange();
    }
  }
  function options(){
    const city=getCity();
    const form=show('City options','<p>'+html(city.name)+' · '+city.buildings.length+' of '+maxSites+' buildings</p>'+
      '<button class="entry" type="button" data-copy>Duplicate city</button>'+
      (city.draft?'<button class="entry" type="button" data-rename>Rename city</button>':'')+
      city.buildings.filter(b=>b.custom).map(b=>'<button type="button" class="entry" data-edit="'+html(b.id)+'">Edit '+html(b.name)+'</button>').join(''));
    form.querySelector('[data-copy]').onclick=()=>create(city);
    if(city.draft)form.querySelector('[data-rename]').onclick=()=>show('Rename city',label('City name',input('name',42,'City name',city.name)),'Rename',data=>{
      const name=clean(data,'name');ensureUnique(name,city);city.name=name;finish(city);
    });
    for(const button of form.querySelectorAll('[data-edit]'))button.onclick=()=>siteForm(city.buildings.find(b=>b.id===button.dataset.edit));
  }
  document.querySelector('#new-city').onclick=()=>create();
  document.querySelector('#city-menu').onclick=options;
  for(const el of document.querySelectorAll('#add-site,#studio [data-add]'))el.onclick=()=>siteForm();
  return siteForm;
}
