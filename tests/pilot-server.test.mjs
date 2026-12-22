import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startPilot } from '../pilot/server.mjs';
import { makeStory } from '../city-demo/studio-routes.js';

test('local pilot HTTP sessions, folders and saves', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'parallax-pilot-test-'));
  let server;
  t.after(async () => {
    if (server?.listening) await new Promise(resolve => server.close(resolve));
    await rm(directory, { recursive: true, force: true });
  });
  server = await startPilot({ port: 0, directory });
  const origin = 'http://127.0.0.1:' + server.address().port;
  const accounts = JSON.parse(await readFile(join(directory, 'accounts.json'), 'utf8'));
  const customers = accounts.filter(a => a.role === 'customer');
  assert.equal(customers.length, 3);
  const [first, second] = customers;
  const session = '/api/session';
  const folder = id => '/api/folders/' + id;
  const neighborhood = (customerId, cityId) => folder(customerId) + '/cities/' + cityId;

  async function request(path, { method='GET', as, body, source=origin } = {}) {
    const headers = {};
    if (method !== 'GET') headers.Origin = source;
    if (as?.cookie) headers.Cookie = as.cookie;
    if (method !== 'GET' && as?.sessionId) headers['X-Pilot-Session'] = as.sessionId;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    return fetch(origin + path, {method, headers, body:JSON.stringify(body), redirect:'error'});
  }
  async function get(path, as) {
    const response = await request(path, {as});
    assert.equal(response.status, 200, path);
    return response.json();
  }
  async function signIn({email,password,role}, as) {
    const response = await request(session, {method:'POST', body:{email,password}, as});
    assert.equal(response.status, 200);
    const header = response.headers.get('set-cookie');
    assert.ok(header && /;\s*HttpOnly/i.test(header));
    const data = await response.json();
    assert.equal(data.user.role, role);
    assert.ok(typeof data.sessionId === 'string' && data.sessionId.length);
    assert.ok(!JSON.stringify(data).includes(password));
    return {...data, cookie:header.split(';')[0]};
  }
  const put = (path, as, body, source) => request(path, {method:'PUT', as, body, source});
  const denied = response => assert.ok([400,401,403,404,409].includes(response.status), 'Expected rejection, got HTTP ' + response.status);

  await t.test('a wrong password and unauthenticated folder reads fail', async () => {
    const invalid = await request(session, {method:'POST', body:{email:first.email,password:'incorrect'}});
    assert.equal(invalid.status, 401);
    assert.equal((await request(folder(first.customerId))).status, 401);
  });

  const admin = await signIn(accounts.find(a => a.role === 'admin'));
  const alice = await signIn(first);
  const bob = await signIn(second);
  await t.test('the admin sees every folder while customers see only their own', async () => {
    assert.deepEqual(admin.folders.map(f=>f.id).sort(), customers.map(a=>a.customerId).sort());
    for (const user of [alice,bob]) {
      const {folders} = await get(session, user);
      assert.deepEqual(folders.map(f=>f.id), [user.user.customerId]);
      assert.deepEqual(folders, user.folders);
      const path = folder(user.user.customerId);
      assert.deepEqual(await get(path, admin), await get(path, user));
    }
  });

  await t.test('customer folders, saves and preferences are isolated on the server', async () => {
    const path = folder(second.customerId);
    const before = await get(path,bob);
    const {city,version} = before.cities[0];
    assert.equal((await request(path, {as:alice})).status, 404);
    const other = neighborhood(second.customerId, city.id);
    assert.equal((await request(other, {as:alice})).status,404);
    assert.deepEqual(await get(other,admin),before.cities[0]);
    assert.equal((await put(other,alice,{city:{...city,name:'Unwanted rename'},version})).status,404);
    const insert = { ...city, id:'new-square', name:'Unwanted insert' };
    assert.equal((await put(neighborhood(second.customerId,insert.id),alice,{city:insert,version:0})).status,404);
    denied(await put('/api/preference',alice,{customerId:second.customerId,cityId:city.id,view:'wire'}));
    assert.deepEqual(await get(path,bob),before);
  });

  await t.test('origin, session binding, body identity and stale saves are checked before updating history', async () => {
    const path = folder(first.customerId);
    const record = (await get(path,alice)).cities[0];
    const city = {...record.city,name:'Jardin des Lilas'};
    const url = neighborhood(first.customerId,city.id);
    const body = {city,version:record.version};
    denied(await put(url,alice,body,'https://unrelated.invalid'));
    denied(await put(url,{cookie:alice.cookie},body));
    denied(await put(url,{cookie:alice.cookie,sessionId:admin.sessionId},body));
    denied(await put(url,alice,{...body,city:{...city,id:'mismatch'}}));
    denied(await put(url,alice,{...body,city:{...city,customerId:second.customerId}}));
    assert.equal((await put(url,alice,body)).status,200);
    assert.equal((await put(url,admin,body)).status,409);
    const saved = (await get(path,admin)).cities.find(c=>c.city.id===city.id);
    assert.equal(saved.city.name, city.name);
    assert.equal(saved.version,record.version+1);
    assert.equal(saved.history.length,record.history.length+1);
    assert.equal(saved.history[0].by,alice.user.name);
    assert.equal((await put(url,admin,{city:record.city,version:saved.version})).status,200);
    assert.equal((await get(path,alice)).cities[0].history[0].by,admin.user.name);
  });

  await t.test('preferences survive sign-out while old sessions immediately lose access', async () => {
    const customerId = first.customerId;
    const cityId = alice.folders[0].cities[0].id;
    const preference = {customerId,cityId,view:'wire'};
    assert.ok((await put('/api/preference',alice,preference)).ok);
    denied(await request(session,{method:'DELETE',as:{cookie:alice.cookie}}));
    assert.equal((await request(session,{method:'DELETE',as:alice})).status,200);
    assert.equal((await request(folder(customerId),{as:alice})).status,401);
    const fresh = await signIn(first);
    assert.deepEqual(fresh.preference,preference);
    assert.deepEqual((await get(session,bob)).preference,bob.preference);
    denied(await put('/api/preference',{...fresh,sessionId:alice.sessionId},preference));
  });

  await t.test('a new customer neighborhood retains its buildings and replayable connections', async () => {
    const path = folder(second.customerId);
    const city = {
      id:'rue-des-fleurs', name:'Rue des Fleurs', draft:true, story:'custom',
      buildings:[
        {id:'office',custom:true,name:'Office',style:'tower',role:'Assign the job.',source:'',method:'walk'},
        {id:'crew',custom:true,name:'Crew',style:'atelier',role:'Confirm the visit.',source:'office',method:'bird'}
      ],
      routes:[{id:'return',from:'crew',to:'office',method:'bird',label:'Confirmed job'}]
    };
    const url = neighborhood(second.customerId,city.id);
    assert.ok((await put(url,bob,{city,version:0})).ok);
    assert.equal((await put(url,bob,{city,version:0})).status,409);
    const saved = (await get(path,admin)).cities.find(c=>c.city.id===city.id);
    assert.equal(saved.version,1);
    assert.equal(saved.history.length,1);
    assert.deepEqual(saved.city.routes,city.routes);
    const story = makeStory(saved.city);
    assert.deepEqual(story(story(0).duration).log.slice(-2).map(e=>e.nodeId),['crew','office']);
    const summary = (await get(session,bob)).folders[0].cities.find(c=>c.id===city.id);
    assert.equal(summary.routeCount,2);
    assert.equal(summary.buildings.length,2);
  });

  await t.test('switching users invalidates a previous admin sign-in without affecting an independent session', async () => {
    const previous = await signIn(accounts.find(a=>a.role==='admin'));
    const next = await signIn(first,previous);
    assert.equal((await request(session,{as:previous})).status,401);
    assert.equal((await request(folder(second.customerId),{as:next})).status,404);
    assert.equal((await get(session,admin)).folders.length,3);
  });

  await t.test('database and account files are outside the public assets, even for admins', async () => {
    const filenames = await readdir(directory);
    assert.ok(filenames.includes('accounts.json'));
    for (const file of filenames) {
      for (const path of ['/'+file, '/pilot/'+file, '/.local-pilot/'+file]) {
        for (const as of [undefined,admin]) {
          const response = await request(path,{as});
          assert.equal(response.status,404,path);
          await response.body?.cancel();
        }
      }
    }
  });
});
