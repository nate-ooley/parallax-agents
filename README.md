# Parallax Agents

A cinematic marketing site for **Parallax Agents** — deploy a swarm of frontier AI
agents (Anthropic, OpenAI, Gemini) to run your business. Design, deploy, and
orchestrate 20–30 agents per employee from one console.

> The site includes a marketing homepage, a synthetic-data agent demo, a private
> HighLevel workflow viewer and a shared City Studio preview.

## Highlights

- **Ambient agent swarm** — a live canvas particle network of provider‑colored
  agents that links up and reacts to the cursor.
- **The Constellation** — an interactive radial visualization: one employee at the
  center, leads and specialists orbiting, beams flowing, full hover inspection.
- **Mission‑control console** — a typing terminal that deploys a swarm in front of you.
- Custom cursor, magnetic buttons, 3D tilt, parallax depth, scroll reveals, animated
  counters, and full `prefers-reduced-motion` fallbacks.

## Run locally

Use Node.js 22. The public site and demo need no environment variables. Run `npm ci` before the full test suite to install the server-side storage client.

```bash
npm run dev
# → http://127.0.0.1:4175
# → http://127.0.0.1:4175/city-demo/
```

The server binds only to `127.0.0.1`. To choose another port, run
`npm run dev -- --port 4176`. Startup builds the public assets into `dist/`;
restart after editing source files to rebuild them.

`GET /api/health` uses the same handler locally and on Vercel. It returns
`ok`, `service: "parallax-agents"`, `mode: "demo"`, and a fresh ISO `checkedAt`.
`HEAD` returns the same status and headers without a body; other methods return
405 with `Allow: GET, HEAD`. Health responses are not cached.

This checks the web server, not customer integrations or AI-provider availability.
All agent-demo inputs, costs, messages, and appointments remain synthetic.

## City Studio

Open [the studio guide](city-demo/README.md) for sample timelines, architectural views and draft controls. Use `/city-demo/?embed=1` to open the MaidLuxe square directly.

### Local customer and admin pilot

On a Mac, double-click **Launch City Studio.command** in Finder. Alternatively, run `npm run pilot` with Node 22.23 and open http://127.0.0.1:4188/. Leave Terminal open while using the pilot. Control+C stops it.

The first run creates four fictional accounts with unique random passwords. Open `.local-pilot/accounts.json` locally to find them. Keep this file private. Sign out before switching roles or use a separate browser profile.

| Sign-in | Starting view |
| --- | --- |
| `admin@parallax.test` | All customer folders and the 3D map |
| `lumiere@parallax.test` | Lumière Renovations · Saint-Martin |
| `atelier@parallax.test` | Petit Atelier · Le Marais |
| `belle@parallax.test` | Belle Maison · Montmartre |

Select a folder or district and choose **Open neighborhood**. Drag to rotate the map or focus it and use the arrow keys, +, − and Home. Each customer can create cities and edit buildings and connections in their own folder. Admins can edit all folders. Choose **Refresh map** to see changes from another session.

The local SQLite database saves edits, who made them and each login’s last city and view. **Saved changes** shows edit history. **Activity** replays sample events. If someone saves a newer version first, reload it before reapplying your edit. Nothing connects to real services or payroll.

This pilot is for local evaluation with the four supplied accounts. The database and logins stay in the Git-ignored `.local-pilot/` directory. The public site build excludes the pilot and its data.

### Protected City Studio preview

Open `/city-demo/studio.html` on the protected Vercel preview for `codex/city-studio-preview`. Complete Vercel authentication on each device. Use the four fictional email addresses above with their separate preview passwords.

To test a shared edit, sign in as the admin, open Saint-Martin in Lumière Renovations, and change a building or route. Wait for **Saved**. On another device, sign in as `lumiere@parallax.test` and open Saint-Martin. **Saved changes** shows who made the edit. Reload an already open neighborhood or use **Refresh map** to see changes from other sessions. A conflict requires reloading the saved version before reapplying your edits.

The Node function at `/api/pilot` validates sign-ins and restricts each customer to their own folder. It loads the shared sample database from an encrypted snapshot in private Vercel Blob storage. Conditional writes protect against simultaneous updates. This setup is for a small pilot with synthetic data. The Mac launcher and any browser-only copies from earlier previews remain separate. The cloud preview does not import those edits or connect to HighLevel or payroll.

Keep each folder below 3 MiB including its history. Use small sign images. The preview reads the whole workspace for each request and stores an updated copy after a successful write. Sessions expire after eight hours.

For deployment, connect a private Blob store to the preview environment using `BLOB_STORE_ID` with Vercel OIDC or a server-only `BLOB_READ_WRITE_TOKEN`. Keep `PARALLAX_PREVIEW_USERS` (JSON mapping each sample account ID to its base64url scrypt salt and verifier) and `PARALLAX_PREVIEW_KEY` (32 random bytes encoded as base64url) in the preview branch's server secrets. Preserve the encryption key across deployments to read saved changes. Never add credentials or the local database to Git. The public build excludes the sign-in page.

## Private HighLevel city

`/city-live/` is a separate owner-only view of three existing Autocraft Studios
workflows. It reads HighLevel through `/api/highlevel`; the integration token
stays on the server. Sign in with the generated owner access key. Sessions expire
after eight hours, and replacing `PARALLAX_VIEWER_KEY` invalidates all sessions.
This is a single-owner pilot, not a customer account or tenant management system.

Configure the three server-only values listed in `.env.example`. The current
Vercel connection is scoped to Preview and the feature branch. The private owner
key is also saved locally in ignored `.env.viewer` for Nathan; it is not the
HighLevel token. Never commit either credential or put it into a URL.

The view shows actual workflow names and published/draft states. These states
do not prove execution. On November 5, 2026, the workflow inventory API succeeded,
but HighLevel refused execution logs with `WORKFLOW_API_NOT_ENABLED_FOR_LOCATION`.
Until that capability is enabled, activity history and run counts are unavailable.
The UI must show that limitation explicitly; it must never substitute demo data.

If enabled, the logs reader fetches a complete 24-hour snapshot and groups records
by workflow and execution. A successful step does not prove a booking, delivery,
or completed workflow. No customer names, addresses, message content, raw errors,
or raw workflow definitions are returned to the browser. No workflows or CRM
records are changed by this connection.

For the planned provider-neutral design and the current pilot's limits, see
[connector architecture](docs/connector-architecture.md). This is a proposal;
the application does not yet offer plug-and-play n8n or multi-tenant connections.

## Structure

```
index.html    structure + content
styles.css    design system + section styling
main.js       swarm, constellation, parallax, interactions
city-demo/   interactive agent quarter and its tests
city-live/   private workflow city and sign-in interface
api/         health, City Studio, private session and read-only HighLevel handlers
pilot/       City Studio sign-in, folders, admin map and database
lib/         server-only authentication and HighLevel projection
scripts/     dependency-free build and local server
dist/        generated public assets (ignored by Git)
DESIGN.md     full design system & build guide
```

See **[DESIGN.md](DESIGN.md)** for the complete design system: tokens, typography,
components, every section, and how the swarm and constellation work.

## Deploy

`npm run build` copies an explicit allowlist of public files into `dist/`: the
unchanged homepage's HTML/CSS/JavaScript and the City Studio runtime and artwork in
`city-demo/` and the private view's static shell in `city-live/`. Tests, documentation, source configuration, and credentials are
excluded. `npm test` checks city routes, playback, the demo event engine, connection projections, private
authentication, and the HighLevel reader using synthetic source responses.

Vercel settings are committed in `vercel.json`: framework preset **Other**
(`null`), build command `node scripts/build.mjs`, output directory `dist`.
Vercel discovers the handlers in `api/` separately as Node.js Functions; they are
not published as static files. The public demo needs no secrets. The private
connection fails closed when its server configuration or owner session is missing.

The existing homepage stays at `/`; the interactive demo stays at `/city-demo/`.
Deploying requires a separate Vercel deployment action. A successful local build
or local health response does not establish hosted availability or custom-domain
routing.
