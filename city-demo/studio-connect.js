import { isGusto, validateRoute } from './studio-routes.js';

const html=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={
  bird:'<path d="M21 3 3 11l7 2 3 7 8-17ZM10 13 21 3"/>',
  walk:'<circle cx="14" cy="4" r="2"/><path d="m5 13 2-4 5-1 4 5 4 1m-8-6-2 7 5 3 1 4m-6-7-2 4-4 2"/>',
  reverse:'<path d="M3 8h17l-4-4M21 16H4l4 4"/>',
  play:'<path d="M6 4v16l13-8Z"/>'
};
const icon=key=>'<svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-width="1.8" aria-hidden="true">'+icons[key]+'</svg>';

// The controls remain mounted while the map swaps styles. A route is committed
// only on form submission, never by selecting or hovering a building.
export function initConnections({panel,hint,getCity,redraw,save,remove,preview,addSite,persistent=false}){
  let form, route, manual=false, pick='from',preferred='bird',confirmId='';
  const building=id=>getCity().buildings.find(b=>b.id===id);
  const name=id=>building(id)?.name||'';
  const field=key=>form.elements.namedItem(key);
  const error=message=>{panel.querySelector('[role=alert]').textContent=message};
  const routes=()=>getCity().routes||[];

  function list(){
    const container=panel.querySelector('.my-routes');
    if(!container)return;
    container.innerHTML='<div class="link-heading"><h3>My routes</h3><span>'+routes().length+'</span></div>'+
      (routes().length?routes().map(r=>`<article data-route="${html(r.id)}">
        <strong>${html(name(r.from))} <span aria-hidden="true">→</span> ${html(name(r.to))}</strong>
        <p class="fine">${html(r.label)} · ${r.method==='walk'?'Courier':'Pigeon'}</p>
        <div class="route-actions">${confirmId===r.id?
          '<span>Remove route?</span><button data-action="confirm">Yes, remove</button><button data-action="cancel">Cancel</button>':
          '<button data-action="play">'+icon('play')+'Play</button><button data-action="edit">Edit</button><button data-action="remove">Remove</button>'}
        </div></article>`).join(''):'<p class="fine">Your routes play in order after the sample story.</p>');
  }

  function sync(){
    const {from,to}=route;
    manual=[from,to].some(id=>id&&isGusto(building(id)));
    route.method=manual?'walk':preferred;
    field('from').value=from;field('to').value=to;
    for(const input of form.querySelectorAll('[name="method"]')){
      input.checked=input.value===route.method;
      input.disabled=manual&&input.value==='bird';
    }
    form.querySelector('[data-swap]').disabled=!from||!to;
    form.querySelector('.manual-note').hidden=!manual;
    form.querySelector('[data-end="from"]').classList.toggle('next',pick==='from');
    form.querySelector('[data-end="to"]').classList.toggle('next',pick==='to');
    hint.textContent=!from?'Choose a starting building on the map or in From.':
      !to?'Choose a destination for '+name(from)+'.':name(from)+' → '+name(to)+'  ·  '+(manual||route.method==='walk'?'Courier on foot':'Pigeon flight');
    error('');
    redraw();
  }
  function choose(key,id){
    const other=key==='from'?'to':'from';
    if(id&&route[other]===id){
      field(key).value=route[key];
      error('Choose two different buildings.');
      hint.textContent='Choose a different building for '+(key==='from'?'the start.':'the destination.');
      return;
    }
    route[key]=id;
    pick=!route.from?'from':!route.to?'to':other;
    sync();
  }

  function open(edit,source=''){
    confirmId='';
    const city=getCity();
    panel.scrollTop=0;
    if(city.buildings.length<2){
      form=null;route=null;
      hint.textContent='Two buildings are needed for a route.';
      panel.innerHTML='<h2>Connect buildings</h2><p class="narration">Add '+(city.buildings.length?'one more building':'two buildings')+' to choose a starting point and a destination.</p><button class="primary" data-create>Add a building</button>';
      return;
    }
    route=edit?{...edit}:{from:source,to:'',label:'',method:'bird'};
    preferred=route.method;
    pick=route.from&&!route.to?'to':'from';
    const options='<option value="">Select…</option>'+city.buildings.map(b=>'<option value="'+html(b.id)+'">'+html(b.name)+'</option>').join('');
    panel.innerHTML=`<div class="link-heading"><h2>${edit?'Edit route':'Connect buildings'}</h2>
      <button data-reset>${edit?'Cancel':'Clear'}</button></div>
      <form>
        <div class="route-fields">
          <label data-end="from">From<select name="from" required>${options}</select></label>
          <button type="button" data-swap aria-label="Reverse route" title="Reverse route">${icon('reverse')}</button>
          <label data-end="to">To<select name="to" required>${options}</select></label>
        </div>
        <fieldset><legend>Delivery</legend>
          <div class="delivery-options">
            <label><input type="radio" name="method" value="bird">${icon('bird')}Pigeon</label>
            <label><input type="radio" name="method" value="walk">${icon('walk')}Courier</label>
          </div>
        </fieldset>
        <p class="fine manual-note" hidden>Gusto handoffs always travel on foot.</p>
        <label>What’s being delivered?<input type="text" maxlength="96" required name="description" placeholder="e.g. Weekly visit summary" value="${html(route.label)}"></label>
        <p role="alert"></p>
        <button type="submit" class="primary">${edit?'Update':'Add'} route &amp; preview</button>
        <p class="fine draft-info">${persistent?'Routes save to this customer folder.':city.draft?'Drafts clear on reload.':'Creates a copy that clears on reload.'} Sample data only.</p>
      </form><section class="my-routes" aria-label="My routes"></section>`;
    form=panel.querySelector('form');
    for(const key of ['from','to']){
      field(key).onchange=e=>choose(key,e.target.value);
      field(key).onfocus=()=>{pick=key;sync()};
    }
    form.querySelector('[data-swap]').onclick=()=>{
      [route.from,route.to]=[route.to,route.from];pick='from';sync();
    };
    for(const radio of form.querySelectorAll('[name="method"]'))radio.onchange=()=>{preferred=radio.value;sync()};
    field('description').oninput=()=>error('');
    form.onsubmit=e=>{
      e.preventDefault();
      route.label=field('description').value.trim();
      const problem=validateRoute(getCity(),route);
      if(problem){error(problem);return}
      save({...route,id:route.id||crypto.randomUUID()});
    };
    list();sync();
  }

  panel.addEventListener('click',e=>{
    const btn=e.target.closest('button');
    if(!btn)return;
    if(btn.hasAttribute('data-create')){addSite();return}
    if(btn.hasAttribute('data-reset')){open();field('from').focus();return}
    const id=btn.closest('[data-route]')?.dataset.route;
    const item=routes().find(r=>r.id===id);
    if(!item)return;
    switch(btn.dataset.action){
      case 'play':preview(item);break;
      case 'edit':open(item);field('from').focus({preventScroll:true});break;
      case 'remove':case 'cancel':{
        const removing=btn.dataset.action==='remove';
        confirmId=removing?id:'';
        list();
        const entry=[...panel.querySelectorAll('[data-route]')].find(el=>el.dataset.route===id);
        entry.querySelector(removing?'[data-action=cancel]':'[data-action=remove]').focus({preventScroll:true});
        break;
      }
      case 'confirm':
        if(confirmId!==id)return;
        remove(id);
        confirmId='';
        if(route.id===id)open();
        else list();
        hint.textContent='Route removed. The buildings are unchanged.';
        break;
    }
  });
  return {
    open,
    state:()=>route?{...route,pick}:null,
    select:id=>{if(route)choose(pick,id)},
  };
}
