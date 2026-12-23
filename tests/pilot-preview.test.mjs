import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomBytes, scryptSync } from 'node:crypto';
import { servePreview } from '../pilot/preview.mjs';

const origin = 'https://fictional-preview.vercel.app';
const cityPath = 'folders/atelier/cities/le-marais';
const accounts = ['admin', 'atelier', 'lumiere', 'belle'];
const passwords = Object.fromEntries(accounts.map(id => [id, randomBytes(18).toString('base64url')]));
const verifiers = Object.fromEntries(accounts.map(id => {
  const salt = randomBytes(16);
  return [id, [salt.toString('base64url'), scryptSync(passwords[id], salt, 32).toString('base64url')]];
}));
const env = {
  VERCEL_ENV: 'preview', VERCEL_GIT_COMMIT_REF: 'codex/city-studio-preview',
  BLOB_STORE_ID: 'store_fictional', PARALLAX_PREVIEW_KEY: randomBytes(32).toString('base64url'),
  PARALLAX_PREVIEW_USERS: JSON.stringify(verifiers),
};
const credentials = id => ({email:id+'@parallax.test', password:passwords[id]});

// Each request sees only the last committed bytes. The fake also enforces
// conditional writes when a second request changes the object during a save.
function privateBlob() {
  const blob = {
    reads: [], writes: [], version: 0, bytes: null,
    async get(path, options) {
      blob.reads.push({path, options});
      if (blob.failure === 'get') throw Error('private read error');
      if (!blob.bytes) return null;
      const compressed = new Headers(options.headers).get('accept-encoding') !== 'identity';
      const etag = (compressed ? 'W/' : '') + '"' + blob.version + '"';
      return {statusCode:200, stream:new Response(blob.bytes).body, blob:{etag, size:blob.bytes.length}};
    },
    async put(path, bytes, options) {
      blob.writes.push({path, options});
      if (blob.failure === 'put') throw Error('private write error');
      if (blob.beforePut) {
        const compete = blob.beforePut;
        blob.beforePut = null;
        await compete();
      }
      if (blob.bytes && options.ifMatch !== '"' + blob.version + '"')
        throw Object.assign(Error('Concurrent change'), {name:'BlobPreconditionFailedError'});
      blob.bytes = Buffer.from(bytes);
      return {etag:'"' + (++blob.version) + '"'};
    },
  };
  return blob;
}

async function call(blob, path, {method='GET', body, session, source=origin, config=env, expected=200}={}) {
  const headers = {};
  if (method !== 'GET') headers.Origin = source;
  if (body) headers['Content-Type'] = 'application/json';
  if (session) {
    headers.Cookie = session.cookie;
    headers['x-pilot-session'] = session.sessionId;
  }
  const request = new Request(origin+'/api/pilot?path='+encodeURIComponent(path),
    {method, headers, body:JSON.stringify(body)});
  const response = await servePreview(request, config, blob);
  assert.equal(response.status, expected, method+' '+path+' returned '+response.status);
  assert.match(response.headers.get('cache-control'), /no-store/);
  const data = await response.json();
  assert.ok(!Object.hasOwn(data,'snapshot'));
  assert.doesNotMatch(JSON.stringify(data), /private (read|write) error|passwordHash|PARALLAX_PREVIEW/);
  if (!response.ok) assert.equal(response.headers.get('set-cookie'), null);
  return {data, cookie:response.headers.get('set-cookie')};
}

async function login(blob, id) {
  // New browser, no previous cookie, session ID or client-side workspace.
  const {data, cookie} = await call(blob, 'session', {method:'POST', body:credentials(id)});
  assert.ok(cookie.startsWith('__Host-parallax_pilot=') && cookie.includes('HttpOnly') &&
    cookie.includes('Secure') && cookie.includes('SameSite=Strict'));
  assert.equal(data.user.role, id === 'admin' ? 'admin' : 'customer');
  assert.ok(!JSON.stringify(data).includes(passwords[id]));
  return {...data, cookie:cookie.split(';')[0]};
}

test('preview gates and malformed requests are checked before contacting cloud storage', async () => {
  const blob = privateBlob();
  for (const override of [{VERCEL_ENV:'production'}, {VERCEL_GIT_COMMIT_REF:'main'},
    {PARALLAX_PREVIEW_USERS:''}, {PARALLAX_PREVIEW_KEY:''}, {BLOB_STORE_ID:''}]) {
    await call(blob, 'session', {method:'POST', body:credentials('admin'), config:{...env,...override}, expected:404});
  }
  await call(blob, 'session', {expected:401});
  await call(blob, 'session', {method:'POST', source:'https://example.org', body:credentials('admin'), expected:403});
  await call(blob, 'session', {method:'POST', body:{password:'x'.repeat(2049)}, expected:413});
  await call(blob, '../highlevel', {expected:404});
  assert.equal(blob.reads.length + blob.writes.length, 0);
});

test('a new customer session sees the saved admin edit while other customers remain isolated', async () => {
  const blob = privateBlob();
  const admin = await login(blob, 'admin');
  assert.equal(admin.folders.length, 3);
  const {data:{city,version}} = await call(blob, cityPath, {session:admin});
  const body = {city:{...city, name:'Square des Lilas'}, version};
  await call(blob, cityPath, {method:'PUT', session:admin, body});

  const customer = await login(blob, 'atelier');
  assert.deepEqual(customer.folders.map(f=>f.id), ['atelier']);
  assert.equal(customer.folders[0].cities[0].name, body.city.name);
  const {data:saved} = await call(blob, cityPath, {session:customer});
  assert.equal(saved.version, version+1);
  assert.equal(saved.city.name, body.city.name);
  assert.equal(saved.history[0].by, admin.user.name);

  const other = await login(blob, 'lumiere');
  assert.deepEqual(other.folders.map(f=>f.id), ['lumiere']);
  assert.ok(!JSON.stringify(other).includes(body.city.name));
  const before = blob.version;
  await call(blob, cityPath, {session:other, expected:404});
  await call(blob, cityPath, {method:'PUT', session:other, body:saved, expected:404});
  await call(blob, cityPath, {method:'PUT', session:customer, body, expected:409});
  assert.equal(blob.version, before);
  await call(blob, 'session', {method:'DELETE', session:customer});
  await call(blob, 'session', {session:customer, expected:401});
  await call(blob, 'session', {session:admin});

  assert.ok(!blob.bytes.includes(body.city.name) && !blob.bytes.includes(admin.user.email));
  assert.equal(new Set([...blob.reads,...blob.writes].map(r=>r.path)).size, 1);
  for (const {options} of blob.reads) {
    assert.equal(options.access, 'private');
    assert.equal(options.useCache, false);
    assert.equal(new Headers(options.headers).get('accept-encoding'), 'identity');
  }
  assert.equal(blob.writes[0].options.allowOverwrite, false);
  for (const {options} of blob.writes) {
    assert.equal(options.access, 'private');
    assert.equal(options.addRandomSuffix, false);
  }
});

test('a competing write cannot silently overwrite a newer cloud version', async () => {
  const blob = privateBlob();
  const admin = await login(blob, 'admin');
  const customer = await login(blob, 'atelier');
  const {data:{city,version}} = await call(blob, cityPath, {session:admin});
  const save = (session, name, expected) => call(blob, cityPath,
    {method:'PUT', session, body:{city:{...city,name},version}, expected});
  blob.beforePut = () => save(customer, 'First saved', 200);
  await save(admin, 'Stale save', 409);
  const {data:saved} = await call(blob, cityPath, {session:admin});
  assert.equal(saved.city.name, 'First saved');
  assert.equal(saved.version, version+1);
  assert.equal(saved.history[0].by, customer.user.name);
});

test('a save racing with logout rechecks the session before retrying', async () => {
  const blob = privateBlob();
  const admin = await login(blob, 'admin');
  const customer = await login(blob, 'atelier');
  const {data:{city,version}} = await call(blob, cityPath, {session:customer});
  blob.beforePut = () => call(blob, 'session', {method:'DELETE', session:customer});
  await call(blob, cityPath, {method:'PUT', session:customer, body:{city:{...city,name:'Late edit'},version}, expected:401});
  assert.equal((await call(blob, cityPath, {session:admin})).data.version, version);
  await call(blob, 'session', {session:customer, expected:401});
});

test('storage failures never acknowledge unsaved logins, changes or sign-outs', async () => {
  const blob = privateBlob();
  for (const failure of ['get','put']) {
    blob.failure = failure;
    await call(blob, 'session', {method:'POST', body:credentials('admin'), expected:503});
  }
  assert.equal(blob.version, 0);
  blob.failure = null;
  const session = await login(blob, 'admin');
  const {data:{city,version}} = await call(blob, cityPath, {session});
  blob.failure = 'put';
  await call(blob, cityPath, {method:'PUT', session, body:{city:{...city,name:'Unsaved'},version}, expected:503});
  await call(blob, 'session', {method:'DELETE', session, expected:503});
  blob.failure = null;
  assert.equal((await call(blob, cityPath, {session})).data.city.name, city.name);
  const before = blob.version;
  blob.bytes[blob.bytes.length-1] ^= 1;
  await call(blob, 'session', {method:'POST', body:credentials('admin'), expected:503});
  assert.equal(blob.version, before);
});
