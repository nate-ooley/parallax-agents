import test from 'node:test';
import assert from 'node:assert/strict';
import { apps, appById, appDistrict } from '../city-demo/studio-apps.js';
import { arrange, actorsAt } from '../city-demo/studio-geometry.js';
import { makeStory, validateRoute, maxSites } from '../city-demo/studio-routes.js';
import { PUBLIC_FILES } from '../scripts/build.mjs';
import { readFile } from 'node:fs/promises';

test('each catalog entry has an independent bundled sign and supports a sample route', async()=>{
  const city=appDistrict();
  assert.equal(new Set(apps.map(a=>a.id)).size, apps.length);
  for(const app of apps){
    const path='city-demo/art/'+app.file;
    assert.ok(PUBLIC_FILES.includes(path));
    const asset=await readFile(new URL('../'+path,import.meta.url));
    assert.ok(asset.length>0);
    if(path.endsWith('.svg'))assert.doesNotMatch(asset.toString(),/<script|<foreignObject|href=["'](?:https?:|data:)|\sonload=/i);
    const extra={id:'new',name:app.name+' office',role:app.role,style:app.style,app:app.id,logo:app.id,
      source:'highlevel',custom:true,method:app.id==='gusto'?'walk':'bird'};
    const draft={...city,buildings:[...city.buildings,extra]};
    const route={from:'highlevel',to:extra.id,method:'bird',label:'Estimate'};
    assert.equal(!!validateRoute(draft,route),app.id==='gusto');
    const story=makeStory(draft);
    const inbound=story(story(0).siteTimes.new+500);
    assert.equal(inbound.manual,app.id==='gusto');
    assert.ok(story(story(0).duration).log.some(e=>e.nodeId==='new'&&e.detail===app.role));
  }
});
test('Saint-Martin sample visits all six apps and lands on the glass tower sill in both modes',()=>{
  const city=appDistrict(),story=makeStory(city);
  assert.equal(appById('highlevel').style,'tower');
  assert.equal(story(0).log.length,1);
  const finish=story(story(0).duration);
  assert.deepEqual([...new Set(finish.log.map(e=>e.nodeId))],['google','highlevel','housecall','apple','buildertrend','microsoft']);
  for(const wire of [true,false]){
    const places=arrange(city.buildings,wire);
    const landed=actorsAt(story(2150),places)[0];
    const b=places.highlevel;
    assert.equal(landed.pose,'land');
    assert.ok(Math.abs(landed.y-(b.y-172*b.k))<.001);
    assert.ok(story(2400).roomLighting.highlevel.level>.9);
  }
  city.routes.pop();
  assert.equal(appDistrict().routes.length,5);
});
test('tower roof and door remain in the square at every building count and slot',()=>{
  for(let n=1;n<=maxSites;n++)for(let i=0;i<n;i++){
    const buildings=Array.from({length:n},(_,j)=>({id:'a'+j,style:i===j?'tower':'hotel'}));
    const places=arrange(buildings);
    const tower=places['a'+i];
    assert.ok(tower.y-575*tower.k>=113.99);
    assert.deepEqual(tower.door,[tower.x,tower.y]);
    for (const other of Object.values(places))if(other!==tower)assert.ok(575*tower.k>430*other.k);
  }
});
