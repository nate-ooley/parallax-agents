import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const sessionLifetime = 8 * 60 * 60 * 1000;
const digest = token => createHash('sha256').update(token).digest('hex');
const normalize = text => text.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
const tokenFormat = /^[\w-]{43}$/;
function fail(status, message) { throw Object.assign(new Error(message), { status }); }
function missing() { fail(404, 'Neighborhood not found.'); }

// A route can be part of a built-in story, an added building's source or
// an explicit Connect route. Return only the details needed by the map.
function summary({ data, version, updatedAt }) {
  const { id, name, buildings, story, routes } = JSON.parse(data);
  const builtIn = story === 'payroll' ? 4 : story === 'booking' ? 2 : 0;
  const added = buildings.filter(b => b.custom && b.source).length;
  return {
    id, name, version, updatedAt, routeCount: builtIn + added + (routes?.length ?? 0),
    buildings: buildings.map(({ style, name, logo }) => ({ style, name, logo: logo || '' })),
  };
}

const schema = `
  CREATE TABLE customers (id TEXT PRIMARY KEY, name TEXT NOT NULL) STRICT;
  CREATE TABLE users (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
    salt BLOB NOT NULL, passwordHash BLOB NOT NULL,
    role TEXT NOT NULL, customerId TEXT REFERENCES customers(id),
    CHECK ((role = 'admin' AND customerId IS NULL) OR (role = 'customer' AND customerId IS NOT NULL))
  ) STRICT;
  CREATE TABLE sessions (
    hash TEXT PRIMARY KEY, userId TEXT NOT NULL REFERENCES users(id), expires INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE cities (
    customerId TEXT NOT NULL REFERENCES customers(id),
    id TEXT NOT NULL, nameKey TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)),
    version INTEGER NOT NULL, updatedAt TEXT NOT NULL,
    PRIMARY KEY (customerId, id), UNIQUE(customerId, nameKey)
  ) STRICT;
  CREATE TABLE changes (
    customerId TEXT NOT NULL, cityId TEXT NOT NULL, version INTEGER NOT NULL,
    at TEXT NOT NULL, action TEXT NOT NULL, author TEXT NOT NULL,
    PRIMARY KEY (customerId, cityId, version),
    FOREIGN KEY (customerId, cityId) REFERENCES cities(customerId, id)
  ) STRICT;
  PRAGMA user_version = 1;`;

const preferences = `
  CREATE TABLE preferences (
    userId TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    customerId TEXT NOT NULL, cityId TEXT NOT NULL,
    view TEXT NOT NULL CHECK(view IN ('real','wire')),
    FOREIGN KEY (customerId, cityId) REFERENCES cities(customerId, id) ON DELETE CASCADE
  ) STRICT;
  PRAGMA user_version = 2;`;

export function openStore(filename, seed, previewState) {
  const db = new DatabaseSync(filename);
  function transaction(work) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  function write(customerId, city, version, action, author) {
    const nameKey = normalize(city.name);
    if (!nameKey) fail(400, 'Enter a neighborhood name.');
    const current = db.prepare('SELECT version FROM cities WHERE customerId = ? AND id = ?').get(customerId, city.id);
    if (!current && version !== 0) missing();
    if ((current?.version ?? 0) !== version)
      fail(409, 'This neighborhood changed. Reload it before saving again.');
    if (db.prepare('SELECT 1 FROM cities WHERE customerId = ? AND nameKey = ? AND id <> ?').get(customerId, nameKey, city.id))
      fail(409, 'A neighborhood with that name already exists in this folder.');
    const now = new Date().toISOString();
    db.prepare(`INSERT INTO cities (customerId, id, nameKey, data, version, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(customerId, id) DO UPDATE SET nameKey=excluded.nameKey, data=excluded.data,
        version=excluded.version, updatedAt=excluded.updatedAt`)
      .run(customerId, city.id, nameKey, JSON.stringify(city), version + 1, now);
    db.prepare('INSERT INTO changes (customerId, cityId, version, at, action, author) VALUES (?, ?, ?, ?, ?, ?)')
      .run(customerId, city.id, version + 1, now, action, author);
  }
  try {
    db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000');
    transaction(() => {
      const { user_version } = db.prepare('PRAGMA user_version').get();
      if (user_version === 2) return;
      if (user_version === 1) return db.exec(preferences);
      if (user_version !== 0 || !seed) throw new Error('Unrecognized or uninitialized pilot database.');
      db.exec(schema);
      db.exec(preferences);
      for (const customer of seed.customers) {
        db.prepare('INSERT INTO customers VALUES (?, ?)').run(customer.id, customer.name);
        for (const city of customer.cities)
          write(customer.id, city, 0, 'Created sample neighborhood', 'City Studio');
      }
      for (const account of seed.users) {
        const { id, name, email, role, customerId, password } = account;
        // Hosted preview seeds only include verifiers. The local launcher can
        // also initialize the database from newly generated test passwords.
        const salt = account.salt ?? randomBytes(16);
        const hash = account.passwordHash ?? (typeof password === 'string' && password && scryptSync(password, salt, 32));
        if (!Buffer.isBuffer(salt) || salt.length !== 16 || !Buffer.isBuffer(hash) || hash.length !== 32 || !normalize(email))
          throw new Error('Missing pilot credentials.');
        db.prepare('INSERT INTO users (id,name,email,salt,passwordHash,role,customerId) VALUES (?,?,?,?,?,?,?)')
          .run(id, name, normalize(email), salt, hash, role, customerId ?? null);
      }
      // Only a newly created in-memory preview accepts authenticated saved state.
      // User roles and password verifiers always come from the current server seed.
      if (previewState) {
        if (filename !== ':memory:') throw Error('Preview state requires an in-memory store');
        db.exec('DELETE FROM changes; DELETE FROM cities');
        for (const [table, width] of [['cities', 6], ['changes', 6], ['preferences', 4], ['sessions', 3]]) {
          const insert = db.prepare(`INSERT INTO ${table} VALUES (${Array(width).fill('?').join(',')})`);
          for (const row of previewState[table]) insert.run(...row);
        }
      }
    });
  } catch (error) {
    db.close();
    throw error;
  }

  const principals = new WeakMap();
  const session = db.prepare(`SELECT u.id, u.email, u.name, u.role, u.customerId
    FROM sessions s JOIN users u ON s.userId = u.id WHERE s.hash = ? AND s.expires > ?`);
  function login(email, password) {
    if (typeof email !== 'string' || !email || email.length > 254 ||
        typeof password !== 'string' || !password || password.length > 1024) return null;
    const row = db.prepare('SELECT id, salt, passwordHash FROM users WHERE email = ?').get(normalize(email));
    const candidate = scryptSync(password, row?.salt ?? Buffer.alloc(16), 32);
    if (!row || !timingSafeEqual(row.passwordHash, candidate)) return null;
    const token = randomBytes(32).toString('base64url');
    const now = Date.now();
    db.prepare('DELETE FROM sessions WHERE expires <= ?').run(now);
    db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(digest(token), row.id, now + sessionLifetime);
    return token;
  }
  function logout(token) {
    if (typeof token === 'string' && tokenFormat.test(token))
      db.prepare('DELETE FROM sessions WHERE hash = ?').run(digest(token));
  }
  function user(token) {
    if (typeof token !== 'string' || !tokenFormat.test(token)) return null;
    const hash = digest(token);
    const row = session.get(hash, Date.now());
    if (!row) return null;
    const principal = Object.freeze({ ...row });
    principals.set(principal, hash);
    return principal;
  }
  // Never derive authority from a browser-supplied role or customer ID.
  // Resolve the actual session again so logout also invalidates old handles.
  function actor(principal) {
    const hash = principals.get(principal);
    const row = hash && session.get(hash, Date.now());
    if (!row) missing();
    return row;
  }
  function authorize(principal, customerId) {
    const row = actor(principal);
    if (typeof customerId !== 'string' || (row.role !== 'admin' && row.customerId !== customerId)) missing();
    if (!db.prepare('SELECT 1 FROM customers WHERE id = ?').get(customerId)) missing();
    return row;
  }
  function list(principal) {
    const account = actor(principal);
    const folders = db.prepare("SELECT id, name FROM customers WHERE ? = 'admin' OR id = ? ORDER BY rowid")
      .all(account.role, account.customerId);
    const cities = db.prepare('SELECT data, version, updatedAt FROM cities WHERE customerId = ? ORDER BY rowid');
    return folders.map(({ id, name }) => ({ id, name, cities: cities.all(id).map(summary) }));
  }
  function read(principal, customerId, cityId) {
    authorize(principal, customerId);
    if (typeof cityId !== 'string') missing();
    const row = db.prepare('SELECT data, version, updatedAt FROM cities WHERE customerId = ? AND id = ?')
      .get(customerId, cityId);
    if (!row) missing();
    const history = db.prepare(`SELECT at, action, author AS "by" FROM changes
      WHERE customerId = ? AND cityId = ? AND version <= ? ORDER BY version DESC`)
      .all(customerId, cityId, row.version).map(change => ({ ...change }));
    return { city: JSON.parse(row.data), version: row.version, updatedAt: row.updatedAt, history };
  }
  function save(principal, customerId, city, version, action = 'Saved neighborhood') {
    return transaction(() => {
      const account = authorize(principal, customerId);
      if (!Number.isSafeInteger(version) || version < 0 || typeof city?.id !== 'string' ||
          !city.id || typeof city.name !== 'string' || !Array.isArray(city.buildings) ||
          typeof action !== 'string' || !action.trim()) fail(400, 'Invalid neighborhood update.');
      write(customerId, city, version, action, account.name);
      return read(principal, customerId, city.id);
    });
  }
  function preference(principal) {
    const account = actor(principal);
    const row = db.prepare(`SELECT customerId, cityId, view FROM preferences
      WHERE userId = ? AND (? = 'admin' OR customerId = ?)`)
      .get(account.id, account.role, account.customerId);
    return row ? { ...row } : null;
  }
  function setPreference(principal, customerId, cityId, view) {
    return transaction(() => {
      const account = authorize(principal, customerId);
      if (typeof cityId !== 'string' ||
          !db.prepare('SELECT 1 FROM cities WHERE customerId = ? AND id = ?').get(customerId, cityId)) missing();
      if (view !== 'real' && view !== 'wire') fail(400, 'Choose Realistic or Wireframe.');
      db.prepare(`INSERT INTO preferences (userId, customerId, cityId, view) VALUES (?, ?, ?, ?)
        ON CONFLICT(userId) DO UPDATE SET customerId=excluded.customerId, cityId=excluded.cityId, view=excluded.view`)
        .run(account.id, customerId, cityId, view);
      return { customerId, cityId, view };
    });
  }
  function snapshot() {
    if (filename !== ':memory:') throw Error('Only a preview can export state');
    return Object.fromEntries(['cities','changes','preferences','sessions'].map(table => [
      table, db.prepare('SELECT * FROM ' + table + ' ORDER BY rowid').all().map(row => Object.values(row)),
    ]));
  }
  return { close: () => db.close(), login, user, logout, list, read, save, preference, setPreference, snapshot };
}
