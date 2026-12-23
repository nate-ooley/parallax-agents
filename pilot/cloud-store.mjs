import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { BlobPreconditionFailedError } from '@vercel/blob';
import { openStore } from './store.mjs';

// All deployments on this preview branch share one small encrypted workspace.
// Domain separation keeps data from the old browser-only preview incompatible.
const path = 'city-studio/v1/workspace.bin';
const context = Buffer.from('parallax-city-studio/cloud/v1');
const maxSize = 12 * 1024 * 1024;

function seal(state, key) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(context);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(state), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]);
}

async function load(blob, key) {
  // A compressed response carries a weak ETag that Blob will reject on PUT.
  // Request the uncached original, retaining the strong tag for these bytes.
  const hit = await blob.get(path, {
    access:'private', useCache:false, headers:{'Accept-Encoding':'identity'},
  });
  if (hit === null) return {};
  if (hit.statusCode !== 200 || !hit.blob.etag || hit.blob.size > maxSize) throw Error('Cannot read workspace');
  const bytes = Buffer.from(await new Response(hit.stream).arrayBuffer());
  if (bytes.length < 29 || bytes.length > maxSize) throw Error('Invalid workspace');
  const cipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0,12));
  cipher.setAAD(context);
  cipher.setAuthTag(bytes.subarray(12,28));
  const state = JSON.parse(Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString('utf8'));
  if (!state || !Array.isArray(state.cities) || !state.cities.length) throw Error('Incomplete workspace');
  return {state, etag:hit.blob.etag};
}

function checkSize(state, bytes) {
  // Leave room for history and metadata in the function's folder response.
  const sizes = new Map();
  for (const [folder, , , data] of state.cities)
    sizes.set(folder, (sizes.get(folder) || 0) + Buffer.byteLength(data));
  for (const entry of state.changes)
    sizes.set(entry[0], (sizes.get(entry[0]) || 0) + Buffer.byteLength(JSON.stringify(entry)) + 100);
  if (bytes.length > maxSize || Math.max(...sizes.values()) > 3 * 1024 * 1024)
    throw Object.assign(Error('The preview folder is full. Try a smaller sign or fewer buildings.'), {status:413});
}

export async function withWorkspace({blob, key, seed, write, cityEdit}, operation) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const {state, etag} = await load(blob, key);
    const store = openStore(':memory:', seed, state);
    let result, next;
    try {
      result = operation(store);
      if (!write) return result;
      next = store.snapshot();
    } finally {
      store.close();
    }
    const bytes = seal(next, key);
    if (cityEdit) checkSize(next, bytes);
    try {
      await blob.put(path, bytes, {
        access:'private', contentType:'application/octet-stream', addRandomSuffix:false,
        ...(etag ? {ifMatch:etag} : {allowOverwrite:false}),
      });
      return result;
    } catch (error) {
      // Only retry a known rejected write. Reload and recheck the session and
      // the city's original version, including when another user signed out.
      if (!(error instanceof BlobPreconditionFailedError) && error.name !== 'BlobPreconditionFailedError' &&
          !(!etag && /already exists/i.test(error.message))) throw error;
    }
  }
  throw Object.assign(Error('The shared preview is busy. Please retry.'), {status:503});
}
