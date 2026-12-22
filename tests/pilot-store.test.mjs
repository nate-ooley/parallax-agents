import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openStore } from '../pilot/store.mjs';
import { templates } from '../city-demo/studio-story.js';
import { appDistrict } from '../city-demo/studio-apps.js';

const city = (id, name) => ({
  id, name, story: 'custom', routes: [{ id: 'transfer', from: 'a', to: 'b', method: 'bird', label: 'Inquiry' }],
  buildings: [
    { id: 'a', name: 'Google', style: 'cafe', logo: 'google', role: 'Check the calendar' },
    { id: 'b', name: 'HighLevel', style: 'tower', logo: 'highlevel', role: 'Schedule a follow-up' }
  ]
});
const account = id => ({
  id, email: id + '@example.test', name: id + ' operator', password: id + '-synthetic-password!',
  role: id === 'admin' ? 'admin' : 'customer', customerId: id === 'admin' ? null : id,
});
const seed = {
  customers: [
    { id: 'north', name: 'Northern company', cities: [city('square', 'North village')] },
    { id: 'south', name: 'Southern company', cities: [city('square', 'South village')] },
  ],
  users: ['admin', 'north', 'south'].map(account)
};
const login = (store, id) => store.login(account(id).email, account(id).password);
const missing = { status: 404 };
const conflict = { status: 409 };

test('folder counts follow the built-in, custom and explicit sample deliveries without exposing uploads', t => {
  const custom = appDistrict();
  custom.buildings.push({ id: 'review', custom: true, style: 'hotel', name: 'Review',
    source: 'microsoft', method: 'walk', image: 'private image' });
  const store = openStore(':memory:', {
    customers: [{ id: 'north', name: 'North', cities: [...templates, custom] }],
    users: [account('north')],
  });
  t.after(() => store.close());
  const principal = store.user(login(store, 'north'));
  const [{ cities }] = store.list(principal);
  assert.deepEqual(cities.map(c => c.routeCount), [4, 2, 6]);
  assert.ok(!JSON.stringify(cities).includes('private image'));
  assert.equal(store.read(principal, 'north', custom.id).city.buildings.at(-1).image, 'private image');
});

test('pilot credentials, hashed sessions, logout and eight-hour expiry', t => {
  const store = openStore(':memory:', seed);
  t.after(() => store.close());
  const { email, password } = account('north');
  assert.equal(store.login(email, 'wrong'), null);
  assert.equal(store.login('none@example.test', password), null);
  assert.equal(store.user('x'.repeat(43)), null);
  const first = store.login('  ' + email.toUpperCase(), password);
  const second = login(store, 'north');
  assert.ok(first && second && first !== second);
  const principal = store.user(first);
  assert.deepEqual(principal, { id: 'north', name: 'north operator', email, role: 'customer', customerId: 'north' });
  store.logout(first);
  assert.equal(store.user(first), null);
  assert.throws(() => store.list(principal), missing);
  const other = store.user(second);
  assert.deepEqual(other, principal);
  const now = Date.now();
  t.mock.method(Date, 'now', () => now + 8 * 60 * 60 * 1000);
  assert.equal(store.user(second), null);
  assert.throws(() => store.save(other, 'north', city('square', 'Changed'), 1), missing);
});

test('customer boundaries include queries, writes, creation, history and same city IDs across folders', t => {
  const store = openStore(':memory:', seed);
  t.after(() => store.close());
  const [admin, north, south] = seed.users.map(({ id }) => store.user(login(store, id)));
  assert.deepEqual(store.list(admin).map(f => f.id), ['north', 'south']);
  const folders = store.list(north);
  assert.equal(folders.length, 1);
  assert.equal(folders[0].id, 'north');
  const overview = folders[0].cities[0];
  assert.equal(overview.routeCount, 1);
  assert.deepEqual(overview.buildings[1], { style: 'tower', name: 'HighLevel', logo: 'highlevel' });
  assert.ok(!('routes' in overview));
  const before = store.read(south, 'south', 'square');
  assert.equal(before.city.name, 'South village');
  assert.throws(() => store.list({ ...north, role: 'admin' }), missing);
  assert.throws(() => store.read(north, 'south', 'square'), missing);
  assert.throws(() => store.read(admin, 'ghost', 'square'), missing);
  assert.throws(() => store.save(north, 'south', city('square', 'Wrong update'), 1), missing);
  assert.throws(() => store.save(south, 'north', city('new', 'Wrong creation'), 0), missing);
  assert.deepEqual(store.read(admin, 'south', 'square'), before);
  const ownerEdit = store.save(north, 'north', city('square', 'Updated square'), 1, 'Renamed');
  const adminEdit = store.save(admin, 'north', city('square', 'Main square'), ownerEdit.version, 'Updated name');
  assert.equal(adminEdit.version, 3);
  assert.deepEqual(adminEdit.history.map(h => h.by), ['admin operator', 'north operator', 'City Studio']);
  assert.deepEqual(store.read(north, 'north', 'square'), adminEdit);
  assert.deepEqual(store.read(south, 'south', 'square'), before);
});

test('saved changes persist across restarts, reject stale edits and duplicate names, and never reseed', t => {
  const root = mkdtempSync(join(tmpdir(), 'city-pilot-'));
  const file = join(root, 'cities.sqlite');
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const store = openStore(file, seed);
  let token, updated;
  try {
    token = login(store, 'north');
    const principal = store.user(token);
    const cityData = city('new', 'South village');
    const created = store.save(principal, 'north', cityData, 0, 'Created');
    assert.equal(created.version, 1);
    updated = store.save(principal, 'north', { ...cityData, name: 'Étoile' }, 1, 'Renamed');
    assert.throws(() => store.save(principal, 'north', cityData, 1), conflict);
    assert.throws(() => store.save(principal, 'north', cityData, 0), conflict);
    assert.throws(() => store.save(principal, 'north', city('dup', ' E\u0301TOILE '), 0), conflict);
    assert.throws(() => store.save(principal, 'north', city('new', ' NORTH   village '), 2), conflict);
    assert.throws(() => store.save(principal, 'north', city('missing', 'No data'), 1), missing);
    assert.deepEqual(store.read(principal, 'north', 'new'), updated);
  } finally {
    store.close();
  }
  const contents = readFileSync(file);
  assert.ok(!contents.includes(token));
  for (const { password } of seed.users) assert.ok(!contents.includes(password));
  const reopened = openStore(file, { users: [], customers: [] });
  try {
    const saved = reopened.read(reopened.user(token), 'north', 'new');
    assert.deepEqual(saved, updated);
    assert.deepEqual(saved.history.map(h => h.action), ['Renamed', 'Created']);
    assert.equal(saved.history[0].at, saved.updatedAt);
    assert.equal(reopened.list(reopened.user(login(reopened, 'admin'))).length, 2);
  } finally {
    reopened.close();
  }
});

test('first-version databases gain separate, persistent, authorized user preferences', t => {
  const root = mkdtempSync(join(tmpdir(), 'city-pilot-preferences-'));
  const file = join(root, 'existing.sqlite');
  t.after(() => rmSync(root, { recursive: true, force: true }));
  openStore(file, seed).close();
  const old = new DatabaseSync(file);
  old.exec('DROP TABLE preferences; PRAGMA user_version = 1');
  old.close();
  const store = openStore(file);
  const expected = { customerId: 'north', cityId: 'square', view: 'wire' };
  try {
    const [admin, north, south] = seed.users.map(({ id }) => store.user(login(store, id)));
    assert.equal(store.preference(north), null);
    assert.deepEqual(store.setPreference(north, 'north', 'square', 'wire'), expected);
    assert.equal(store.preference(admin), null);
    assert.equal(store.preference(south), null);
    assert.throws(() => store.setPreference(north, 'south', 'square', 'real'), missing);
    assert.throws(() => store.setPreference(north, 'north', 'missing', 'real'), missing);
    assert.throws(() => store.setPreference(north, 'north', 'square', 'unknown'), { status: 400 });
    assert.deepEqual(store.preference(north), expected);
    store.setPreference(admin, 'north', 'square', 'wire');
    store.setPreference(admin, 'south', 'square', 'real');
    assert.equal(store.read(north, 'north', 'square').version, 1);
  } finally {
    store.close();
  }
  const reopened = openStore(file);
  try {
    assert.deepEqual(reopened.preference(reopened.user(login(reopened, 'north'))), expected);
    assert.deepEqual(reopened.preference(reopened.user(login(reopened, 'admin'))),
      { customerId: 'south', cityId: 'square', view: 'real' });
  } finally {
    reopened.close();
  }
});
