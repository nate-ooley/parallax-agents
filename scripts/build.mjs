import { copyFile, lstat, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { apps } from '../city-demo/studio-apps.js';

export const PROJECT_ROOT = fileURLToPath(new URL('../', import.meta.url));
export const DIST_DIR = resolve(PROJECT_ROOT, 'dist');

// Public site allowlist. The protected preview adds only its sign-in shell.
export const PUBLIC_FILES = Object.freeze([
  'index.html',
  'styles.css',
  'main.js',
  'city-demo/index.html',
  'city-demo/styles.css',
  'city-demo/studio.js',
  'city-demo/studio-apps.js',
  'city-demo/studio-tower.js',
  'city-demo/studio.css',
  'city-demo/studio-actors.js',
  'city-demo/studio-fountain.js',
  'city-demo/studio-street.js',
  'city-demo/studio-wire.js',
  'city-demo/studio-scene.js',
  'city-demo/studio-layers.js',
  'city-demo/studio-geometry.js',
  'city-demo/studio-story.js',
  'city-demo/studio-editor.js',
  'city-demo/studio-connect.js',
  'city-demo/studio-routes.js',
  'city-demo/demo.js',
  'city-demo/demo-team.js',
  'city-demo/art/facades.png',
  ...apps.map(app=>'city-demo/art/'+app.file),
  'city-demo/art/square.png',
  'city-demo/art/stories.png',
  'city-demo/engine.js',
  'city-demo/connections.js',
  'city-demo/city.js',
  'city-live/index.html',
  'city-live/styles.css',
  'city-live/app.js',
]);

const previewFiles = ['pilot/index.html', 'pilot/map.js', 'pilot/map.css', 'pilot/portal.js', 'pilot/portal.css'];

function previewEnabled() {
  return process.env.VERCEL_ENV === 'preview' &&
    process.env.VERCEL_GIT_COMMIT_REF === 'codex/city-studio-preview' &&
    /^[\w-]{43}$/.test(process.env.PARALLAX_PREVIEW_KEY) &&
    Boolean(process.env.PARALLAX_PREVIEW_USERS?.trim()) &&
    Boolean(process.env.BLOB_STORE_ID?.trim() || process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

export function renderPilot(template, source) {
  const fragment = source.match(/<section id="demo"[\s\S]*?<\/section>/)?.[0];
  if (!fragment?.includes('studio-dialog') || !template.includes('<!-- STUDIO -->')) {
    throw new Error('Cannot load City Studio controls');
  }
  return template.replace('<!-- STUDIO -->', () => fragment);
}

export async function build() {
  const preview = previewEnabled();
  // Validate the complete input before clearing the previous build.
  const inputs = preview ? [...PUBLIC_FILES, ...previewFiles] : PUBLIC_FILES;
  await Promise.all(inputs.map(async (file) => {
    const info = await lstat(resolve(PROJECT_ROOT, file));
    if (!info.isFile()) throw new Error(`Public asset must be a regular file: ${file}`);
  }));
  await rm(DIST_DIR, { recursive: true, force: true });
  await mkdir(resolve(DIST_DIR, 'city-demo/art'), { recursive: true });
  await mkdir(resolve(DIST_DIR, 'city-live'), { recursive: true });
  await Promise.all(PUBLIC_FILES.map(file => copyFile(
    resolve(PROJECT_ROOT, file), resolve(DIST_DIR, file),
  )));
  if (preview) {
    const out = resolve(DIST_DIR, 'city-demo');
    const template = await readFile(resolve(PROJECT_ROOT, 'pilot/index.html'), 'utf8');
    const source = await readFile(resolve(out, 'index.html'), 'utf8');
    const page = renderPilot(template, source)
      .replace('<body data-pilot>', '<body data-pilot="preview">')
      .replace('LOCAL PILOT', 'PRIVATE PREVIEW')
      .replace('Local · Sample data', 'Shared preview · Sample data')
      .replace('<!-- PREVIEW SIGN IN -->', ' Admins and customers share saved edits across devices within each customer folder.')
      .replace('<!-- PREVIEW HISTORY -->', ' Edits are shared across devices in this folder. Reload the page to see the latest changes.');
    await writeFile(resolve(out, 'studio.html'), page);
    await Promise.all(previewFiles.slice(1).map(file => copyFile(
      resolve(PROJECT_ROOT, file), resolve(out, file.slice('pilot/'.length)),
    )));
  }
  return DIST_DIR;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await build();
  console.log(`Built ${PUBLIC_FILES.length} public assets in dist/` + (previewEnabled() ? ' and the City Studio preview' : ''));
}
