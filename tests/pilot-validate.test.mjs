import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCity } from '../pilot/validate.mjs';
import { appDistrict } from '../city-demo/studio-apps.js';
import { templates } from '../city-demo/studio-story.js';
import { makeStory, maxSites } from '../city-demo/studio-routes.js';
import { arrange, actorsAt } from '../city-demo/studio-geometry.js';

const blank = () => ({ id: 'place-1', name: 'Le Marais', story: 'custom', buildings: [] });
const site = (id, source = '') => ({ id, custom: true, name: id, role: 'Check the plan.', style: 'tower',
  source, method: source ? 'bird' : 'walk', image: '', logo: '' });
const bad = input => assert.throws(() => validateCity(input), {status:400});

test('pilot saves copies of every built-in neighborhood, including custom extensions and return routes', () => {
  for (const [index, template] of [...templates, appDistrict(), blank()].entries()) {
    const input = {...structuredClone(template), id:'district-'+index, name:'Quartier '+index};
    input.routes ??= [];
    assert.deepEqual(validateCity(input), {...input, draft:true});
    while (input.buildings.length < maxSites) {
      const sender = input.buildings.find(b=>b.id!=='gusto');
      input.buildings.push(site('tower-'+input.buildings.length, sender?.id));
    }
    input.routes.push({id:'report',from:'tower-7',to:'tower-6',label:'Field report',method:'bird'});
    const city = validateCity(input);
    assert.deepEqual(validateCity(JSON.parse(JSON.stringify(city))), city);
    const story = makeStory(city);
    const start = story(0);
    assert.equal(story(start.duration).log.at(-1).nodeId, 'tower-6');
    for (const wire of [true,false]) {
      const places = arrange(city.buildings,wire);
      for (const t of start.chapterTimes) {
        for (const actor of actorsAt(story(t+200), places)) assert.ok(Number.isFinite(actor.x+actor.y));
      }
    }
    input.buildings.push(site('extra','tower-7'));
    bad(input);
  }
});

test('pilot rejects tenant metadata, unsafe IDs, broken templates and ambiguous building inventories', () => {
  for (const key of ['customerId','role','version','__proto__','constructor']) bad({...blank(),[key]:'x'});
  for (const id of ['__proto__','constructor','toString','prototype','a/b','a?b','',null]) {
    bad({...blank(),id});
    bad({...blank(),buildings:[{...site('office'),id}]});
  }
  for (const template of templates) {
    const copy = structuredClone(template);
    copy.buildings[1].id='different';
    bad(copy);
    copy.buildings.length=0;
    bad(copy);
  }
  for (const changes of [{id:'office'},{name:' Office '},{method:'fly'},{source:'new'},{style:'invalid'},
    {app:'unknown'},{logo:'unknown'},{app:'highlevel',logo:'apple'},{name:'a'.repeat(33)},{role:'  '}]) {
    bad({...blank(),buildings:[site('office'),{...site('new','office'),...changes}]});
  }
  bad({...blank(),buildings:[site('first','second'),site('second','first')]});
  bad({...blank(),buildings:[null]});
  bad({...blank(),routes:[null]});
  bad({...blank(),story:'unknown'});
});

test('pilot allows editable app routes but blocks duplicates, dangling references and automated Gusto deliveries', () => {
  const city = appDistrict();
  const first = city.routes[0];
  for (const changes of [{id:'duplicate',label:'  KITCHEN  RENOVATION Inquiry'},{to:'apple'},
    {id:'other',to:'missing'},{id:'other',to:'google'},{id:'other',label:'x'.repeat(97)}]) {
    bad({...city,routes:[...city.routes,{...first,...changes}]});
  }
  const folder = {...site('office','google'),app:'gusto',method:'walk',name:'Manual payroll'};
  city.buildings.push(folder);
  assert.equal(validateCity(city).buildings.at(-1).app, 'gusto');
  for (const [from,to] of [['office','google'],['google','office']]) {
    bad({...city,routes:[{...first,from,to}]});
  }
  city.buildings.push(site('cashier','office'));
  bad(city);
  city.buildings.pop();
  folder.method='bird';
  bad(city);
});

test('pilot accepts a small embedded PNG and rejects remote, oversized or disguised sign images', () => {
  const encoded='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
  const prefix='data:image/png;base64,';
  const city=image=>({...blank(),buildings:[{...site('office'),image}]});
  assert.equal(validateCity(city(prefix+encoded)).buildings[0].image,prefix+encoded);
  const large = Buffer.from(encoded,'base64');
  large.writeUInt32BE(481,16);
  for (const image of ['https://example.test/logo.png','data:image/svg+xml,<svg/>',prefix+'PHN2Zy8+',
    prefix+large.toString('base64'),prefix+encoded+'!',prefix+'A'.repeat(524288)]) bad(city(image));
});
