import { appById, appDistrict } from '../city-demo/studio-apps.js';
import { isGusto, maxSites, validateRoute } from '../city-demo/studio-routes.js';
import { templates } from '../city-demo/studio-story.js';

const appSites = appDistrict().buildings;
const styles = new Set(['clock', 'hotel', 'atelier', 'cafe', 'tower']);
const pngPrefix = 'data:image/png;base64,';

function invalid(message) {
  throw Object.assign(new Error(message), { status: 400 });
}

function fields(record, allowed) {
  if (!record || typeof record !== 'object' || Object.getPrototypeOf(record) !== Object.prototype ||
      Object.keys(record).some(key => !allowed.includes(key))) invalid('Unexpected neighborhood fields.');
}

function id(value) {
  if (typeof value !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(value) ||
      Object.hasOwn(Object.prototype, value) || value === 'prototype') invalid('Invalid neighborhood, building or route ID.');
  return value;
}

function text(value, limit, field) {
  if (typeof value !== 'string' || !value.trim() || value.length > limit || /\p{Cc}/u.test(value))
    invalid('Enter a valid ' + field + ' of up to ' + limit + ' characters.');
  return value.trim();
}

// Studio redraws uploads to a bounded PNG canvas before sending. Persist only
// that representation, never an external URL or an executable image format.
function image(value = '') {
  if (value === '') return value;
  const fail = () => invalid('Use a local sign image up to 480 × 180 pixels.');
  if (typeof value !== 'string' || !value.startsWith(pngPrefix) || value.length > 512 * 1024) fail();
  const data = value.slice(pngPrefix.length);
  const bytes = Buffer.from(data, 'base64');
  if (bytes.toString('base64') !== data || bytes.length < 57 ||
      bytes.subarray(0, 16).toString('hex') !== '89504e470d0a1a0a0000000d49484452' ||
      bytes.subarray(-12).toString('hex') !== '0000000049454e44ae426082') fail();
  const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
  if (!width || !height || width > 480 || height > 180) fail();
  return value;
}

function addedSite(site, earlier) {
  fields(site, ['id', 'custom', 'app', 'name', 'role', 'image', 'source', 'logo', 'style', 'method']);
  const result = { id: id(site.id), custom: true, name: text(site.name, 32, 'building name'),
    role: text(site.role, 140, 'description'), style: site.style, image: image(site.image),
    logo: site.logo === undefined ? '' : site.logo, source: site.source === undefined ? '' : site.source,
    method: site.method };
  if (!styles.has(result.style)) invalid('Choose a building style.');
  if (site.app !== undefined) {
    if (!appById(site.app)) invalid('Choose an app from the catalog.');
    result.app = site.app;
  }
  if (result.logo !== '' && (!appById(result.logo) || result.image || (result.app && result.app !== result.logo)))
    invalid('Choose one matching sign logo.');
  const sender = earlier.find(b => b.id === result.source);
  if (earlier.length ? !sender : result.source !== '') invalid('Choose an earlier building for this handoff.');
  if (!['walk', 'bird'].includes(result.method) || (!sender && result.method !== 'walk'))
    invalid('The first handoff starts on foot. Choose a courier or pigeon for later deliveries.');
  if (result.method === 'bird' && (isGusto(sender) || isGusto(result))) invalid('Gusto handoffs require a walking courier.');
  return result;
}

function fixedSite(site, original) {
  if (!original) invalid('Unrecognized sample building.');
  fields(site, Object.keys(original));
  if (Object.keys(original).some(key => site[key] !== original[key])) invalid('Restore the original sample buildings.');
  return { ...original };
}

// Derive all persistence and ownership metadata outside this function. Project
// into fresh records so arbitrary client keys never become renderer or DB state.
export function validateCity(input) {
  fields(input, ['id', 'name', 'draft', 'story', 'buildings', 'routes']);
  const city = { id: id(input.id), name: text(input.name, 42, 'neighborhood name'),
    draft: true, story: input.story, buildings: [], routes: [] };
  const base = templates.find(t => t.story === city.story);
  if (!base && city.story !== 'custom') invalid('Unknown sample story.');
  if (!Array.isArray(input.buildings) || input.buildings.length > maxSites ||
      input.buildings.length < (base?.buildings.length || 0)) invalid('Check the number of buildings in the neighborhood.');
  const ids = new Set(), names = new Set();
  for (const site of input.buildings) {
    const original = base?.buildings[city.buildings.length];
    const building = original ? fixedSite(site, original)
      : site?.custom === true ? addedSite(site, city.buildings)
      : fixedSite(site, !base && appSites.find(app => app.id === site?.id));
    const name = building.name.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ');
    if (ids.has(building.id) || names.has(name)) invalid('Each building needs a unique name and ID.');
    ids.add(building.id);
    names.add(name);
    city.buildings.push(building);
  }
  const routes = input.routes === undefined ? [] : input.routes;
  if (!Array.isArray(routes) || routes.length > 100) invalid('A neighborhood can have up to 100 routes.');
  const routeIds = new Set();
  for (const item of routes) {
    fields(item, ['id', 'from', 'to', 'method', 'label']);
    const route = { id: id(item.id), from: id(item.from), to: id(item.to),
      method: item.method, label: text(item.label, 96, 'route description') };
    if (routeIds.has(route.id)) invalid('Each route needs a unique ID.');
    routeIds.add(route.id);
    const error = validateRoute(city, route);
    if (error) invalid(error);
    city.routes.push(route);
  }
  return city;
}
