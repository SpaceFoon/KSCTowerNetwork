# Development

For **server hosting only**, use [SERVER_HOSTING.md](../operations/SERVER_HOSTING.md): the Bash/PowerShell server commands avoid the player bridge and Windows-only plugin build. The development commands below also run player-side components.

## Prerequisites

- **Node 24.22.1 LTS** for development (matches the bundled bridge runtime).
- **PowerShell 7+** for the build scripts. Windows-only path: KSP is
  Win32-shaped, the C# build script invokes `csc.exe`/`dotnet`, and the
  bridge ships portable Windows `node.exe`.
- A Kerbal Space Program install with the `KSCTowerNetwork` mod installed
  under `GameData/`.
- (Optional) MariaDB and Redis. Without them, the backend runs with
  `DEV_IN_MEMORY=true`.

## Source checkout

This repository stores source and runtime templates. Build the plugin DLL and
bridge runtime locally using the commands in AGENTS.md. Copy
GameData/KSCTowerNetwork/PluginData/settings.example.cfg to settings.cfg if
needed; per-install settings and invite/user stores are ignored. Charts are optional and downloaded separately by the server owner; see [chart installation](../architecture/reference/AEROCHART_REFERENCE.md). Font binaries are excluded. See [repository setup](../../../REPOSITORY_SETUP.md).

## First-time setup

```powershell
# From KSCTowerNetwork-dev/
npm run install
```

That one command installs dependencies for the root workspace, backend, web, and
voice bridge; copies `.env.example` → `.env.development` when those files are
missing (existing files are left alone); on Windows it downloads the pinned **Node v24.22.1 win-x64** into
`GameData/KSCTowerNetwork/PluginData/bridge-runtime/node/node.exe` (not in Git —
GitHub size limits / AV).

Plain `npm install` also works — npm runs the same `install` script after root
deps are fetched.

Prerequisites: **Node 24.22.1 LTS**, **PowerShell 7+** on
Windows for plugin build scripts.

Then start everything:

```powershell
npm run dev
```

`backend/.env.development` is local-only (gitignored). Copy from
`.env.example` if missing, then put your LiveKit keys there. Relevant presets:

```
NODE_ENV=development
DEV_OPEN_AUTH=true
DEV_USER_ID=dev_local
DEV_USER_ROLE=tower
DEV_DEFAULT_WEB_USER=1
DEV_VOICE_IDENTITY_HEADER=x-ksc-voice-identity
OWNER_USER_ID=admin_local
APP_JWT_SECRET=change-me-to-a-long-random-secret
LIVEKIT_API_KEY=...
LIVEKIT_API_SECRET=...
LIVEKIT_WS_URL=wss://your-project.livekit.cloud
```

## Running everything

This starts three services in parallel through `scripts/run-dev.mjs` and the
`concurrently` 10 ESM API (Node 24.22.1 LTS). On Windows, the launcher first clears
listeners on the configured development ports. The stock defaults are:

| Service | Port | URL |
|---|---|---|
| Backend (`tsx watch`) | 48787 | http://127.0.0.1:48787/v1/health |
| Web (`vite dev`) | 45173 | http://127.0.0.1:45173 |
| Voice bridge (`tsx watch`) | 47372 / 47373 | (TCP only) |

Or individually:

```powershell
npm run dev:backend
npm run dev:web
npm run dev:bridge
```

## Default dev logins

From `backend/.env.development` `WEB_LOGIN_USERS_JSON` (copied from
`.env.example`). The `DEV_DEFAULT_WEB_USER` fallback login is a single
`tower@ksc.local` / `tower12345` account instead:

| Email | Password | Role |
|---|---|---|
| `admin@ksc.local` | `admin12345` | owner |
| `controller@ksc.local` | `controller12345` | controller |
| `pilot@ksc.local` | `pilot12345` | pilot |

## Testing two roles in one browser

Open two **separate browser profiles** (or one regular + one private
window) and log in as different users. The `tower_web` JWT in
`localStorage` is per-profile, so this gives you two independent sessions
hitting the same backend.

For a quick **bridge identity** override without spinning up a real
plugin, set the dev voice header in your fetch:

```js
fetch("/v1/session/dev-shared/livekit-token", {
  method: "POST",
  headers: { "x-ksc-voice-identity": "ksp_bridge" }
});
```

## Building the plugin

KSP must be **closed**.

```powershell
cd KSCTowerNetwork-dev
.\build-plugin.ps1
```

The script:

1. If KSP is open, the compile succeeds but the copy into `Plugins\` fails (`Quit KSP`).
2. Validates `GameData/KSCTowerNetwork/` only contains
   `Plugins/`/`Patches/`/`Props/`/`PluginData/`/`Localization/`/`Scripts/`.
3. Compiles `PluginSrc/*.cs` against `<KSP>/KSP_x64_Data/Managed/*.dll`.
4. Drops `KSCTowerNetwork.Client.dll` into `Plugins/`.

Open KSP and the plugin loads automatically.

### Plugin listen-UI unit tests (no KSP)

Pure annunciator rules live in `PluginSrc/TowerVoiceListenUiLogic.cs` and are
exercised by `plugin-tests/run-listen-ui-tests.ps1`. From `KSCTowerNetwork-dev/`:

```bash
npm run test:plugin-listen-ui
```

See [plugin → Automated tests](../architecture/components/plugin/listen-ui-and-tests.md#automated-tests-listen-ui-logic).

## Building the bridge runtime

Whenever you change `bridge.ts` or want to refresh the bundled `node.exe`:

```powershell
cd KSCTowerNetwork-voice-bridge\voice-bridge
.\scripts\build-bridge-runtime.ps1 -NodeExePath "C:\Program Files\nodejs\node.exe"
```

This produces a self-contained
`GameData/KSCTowerNetwork/PluginData/bridge-runtime/` with `node`, the
compiled bridge, native deps, and `start-bridge.cmd`.

For a quick TS-only rebuild without re-bundling node:

```powershell
npm run build
```

## Building client and server releases

Follow [RELEASING.md](../operations/RELEASING.md). The public builder produces both packages
from clean committed source, runs checks and retains license notices. It does
not copy private local settings or optional installed chart/game assets.

## Linting / typecheck

```powershell
cd backend && npx tsc --noEmit
cd ..\web && npm run typecheck
cd ..\..\KSCTowerNetwork-voice-bridge\voice-bridge && npx tsc --noEmit
```

The web build runs `npm run typecheck` before Vite bundles the app, so TypeScript
errors fail the build. Run `npm test --prefix web` from the dev workspace for the
web regression suite. There's no global lint runner; rely on TS's strict mode +
the editor's inline diagnostics.

## Test coverage

Run the existing backend, web, and voice-bridge test suites with coverage from
`KSCTowerNetwork-dev/`:

```powershell
npm run test:coverage
```

LCOV reports are written under each package's `coverage/` directory and saved
as GitHub Actions artifacts. The README badge reports whether those coverage
jobs passed; it does not display a percentage. Backend, web, and voice-bridge
JavaScript/TypeScript are instrumented; the C# plugin harness is not.

## Mutation testing (tower logic)

Pure tower derivation modules under `backend/src/tower/` are held to **≥80%**
mutation score via [Stryker](https://stryker-mutator.io/). Scope and threshold
live in `backend/stryker.config.json`. Rule intent and telemetry flow are
documented in [`TOWER_LOGIC.md`](../architecture/TOWER_LOGIC.md).

```powershell
# From KSCTowerNetwork-dev/
npm run test:mutation

# Or directly in backend/
cd backend
npm run test:mutation
```

The HTML report is written to `backend/reports/mutation/mutation.html` (~5 min
on a typical laptop). Unit tests alone:

```powershell
cd backend
node --import tsx --test src/tower/*.test.ts
```

## Hot-reload behavior

| Service | Reload trigger |
|---|---|
| Backend | `tsx watch` restarts on `.ts`/`.json` change. State (in-memory) is lost. |
| Web | Vite HMR, no full reload for component changes. |
| Bridge | `tsx watch` restart. KSP's plugin will reconnect on the next PCM/control retry tick. |

## Resetting state

In-memory mode: just restart the backend.

MariaDB mode: drop and recreate the database; migrations re-run on boot:

```sql
DROP DATABASE ksc_tower;
CREATE DATABASE ksc_tower;
```

Redis mode: `FLUSHDB` against the configured `REDIS_URL`.

## Useful one-liners

```powershell
# Tail backend log:
npm run dev:backend

# Curl health:
curl http://127.0.0.1:48787/v1/health

# Mint a guest token (bypassing the UI):
curl -X POST http://127.0.0.1:48787/v1/auth/guest -H 'Content-Type: application/json' -d '{}'

# List active sessions as admin (dev-open):
curl http://127.0.0.1:48787/v1/lobby/rooms

# See every route in api.ts:
rg "apiRouter\.(get|post|put|patch|delete)" backend/src/routes/api.ts
```

## Flightwall validation

From `web/`, run `npm.cmd test -- src/tower/flightWallGuidance.test.ts
src/tower/towerAircraftTracks.test.ts`, then `npm.cmd run build`. Start Vite
and open `/flightwall-preview.html` to inspect selectable tracks, zoom/reset,
Traffic/Stale/No traffic states and the stacked narrow layout.

From `backend/`, run `node --import tsx --test
src/integration/craftThumbnail.http.integration.test.ts` and
`npm.cmd run typecheck`. The HTTP test covers pilot-only publication,
controller/member reading, invalid/oversized images, craft changes, session
closure and thumbnail expiration.

From the dev root, run `powershell.exe -NoProfile -ExecutionPolicy Bypass
-File .\plugin-tests\run-craft-thumbnail-tests.ps1` for exact thumbnail lookup,
save isolation, missing names and traversal rejection. Rebuild the plugin
with `build-plugin.ps1`; an external game install can provide its assemblies
through `-KspManagedPath` (output remains in the repository).

In-game acceptance still requires a pilot to fly a saved craft with its
beacon enabled and the rebuilt DLL, confirm the correct editor thumbnail on
the web Flightwall, then switch to a differently named craft and confirm the
old image disappears. Compilation and local HTTP tests do not prove that
live KSP-to-browser path.

## Portfolio screenshot

The portfolio's Flightwall image (`tower-flightwall.jpg`, 1280x720) is rendered
by CI with fictional data only: built-in sample traffic, no backend, KSP,
LiveKit, real server or real callsigns.
`.github/workflows/portfolio-media.yml` triggers on pushes to `main`, on
`workflow_dispatch` (which also publishes when triggered on `main`), and on
pull requests that touch the web app or the capture scripts.
Non-fork PRs use the self-hosted `pc` runner; fork PRs are skipped.
The publish step (copy to `$HOME/portfolio-media/KSCTowerNetwork/latest/` on
the `pc` runner) runs when `github.ref == 'refs/heads/main'` — that covers
both `push` and `workflow_dispatch` on main — so PRs render the image but
do not publish it, and the portfolio is not affected by unreviewed changes.
The portfolio's media puller (`ci-media-pull.timer`, every 30 min) reads
the image from that folder, imports it into the media library and rebuilds the
portfolio checkout's `dist/`. It does **not** deploy to Cloudflare Pages;
deployment requires explicit approval and a manual run with `--publish` (see
the portfolio's AGENTS.md). A desktop notification is sent when `dist/`
changes and the site is ready to deploy.
A failed capture run keeps its render log in
`$HOME/portfolio-media/KSCTowerNetwork/logs/`.

To produce the same file locally (Linux, Docker and Node 24):

```bash
npm ci --prefix KSCTowerNetwork-dev/web
npm ci --prefix KSCTowerNetwork-dev/scripts/portfolio-media
KSCTowerNetwork-dev/scripts/portfolio-media/capture.sh /path/to/out
```

`capture.sh` starts Vite on a free loopback port and screenshots
`/flightwall-preview.html?capture=portfolio` with the pinned
`mcr.microsoft.com/playwright` image, so fonts match on every machine. API
calls get a 404 (the card shows its missing-photo state). `shoot.mjs` fixes the
browser clock and runs exactly three sweeps plus a fixed offset, so an
unchanged UI gives identical bytes. Keep the image tag in `capture.sh` in step
with `playwright-core` in that folder's `package.json`. The out-dir defaults to
`KSCTowerNetwork-dev/portfolio-media/`, which Git ignores.

## Moving an existing local checkout

Keep the legacy checkout until the new checkout has passed local login,
voice and in-game telemetry checks. Ignored configuration does not travel
with a clone: preserve backend/web dotenv files, plugin settings/auth,
local invite/user stores, release configuration and optional fonts/maps.
Keep backups before replacing configuration, and keep all private files
ignored. Dependency directories and generated runtime output must belong
to the new checkout rather than junctions into the legacy checkout.

For a source checkout outside KSP, build against the game's assemblies:

```powershell
# From KSCTowerNetwork-dev/, with KSP closed:
.\build-plugin.ps1 -KspManagedPath '<KSP install>\KSP_x64_Data\Managed'
```

The compiler response file supports both Windows PowerShell and PowerShell
7, including paths with spaces. The DLL is written to the checkout's
`GameData/`, not automatically installed into the external game directory.

Backend `npm test` preloads `backend/test/setup.cjs` before TypeScript imports.
It selects test mode, in-memory persistence and dummy signing settings, and
clears LiveKit credentials. The env loader skips local dotenv files for
`NODE_ENV=test` and Node test-runner children. Integration tests release
MariaDB/Redis handles on completion. This keeps personal dev configuration
from overriding fixtures or making tests contact the owner's LiveKit project.

### Persistent local development ports

WSL mirrored networking can reserve Linux's ephemeral TCP range on Windows,
causing EADDRINUSE without an ordinary listener. On the migrated owner's PC,
that range is 44620–48715, which includes all three stock web/voice ports.
Keep WSL and Docker running and choose available ports outside that range.
See [Microsoft's explanation](https://github.com/microsoft/WSL/issues/40169).

Create ignored `KSCTowerNetwork-dev/dev-ports.local.json`:

```json
{ "webPort": 48800, "pcmPort": 48801, "ctlPort": 48802 }
```

Restart `npm run dev` after editing it. The launcher prints the selected ports;
`dev:web`, `dev:bridge` and `dev:clean-ports` use the same configuration.
Vite also reads it when launched directly from `web/`. Missing keys retain
stock defaults. Values must be distinct integers from 1024 through 65535,
excluding backend ports 48787/48788; unknown keys and malformed JSON fail
startup. The backend URL stays on 48787.

In the local plugin `PluginData/settings.cfg`, match all four settings:

```text
voiceListenPort = 48801
voiceCtlPort = 48802
bridgeEnv_PCM_PORT = 48801
bridgeEnv_CTL_PORT = 48802
```

The migrated checkout has these settings and the local JSON installed.
An existing KSP installation needs the same settings before in-game checks.
Starting the TCP listeners alone does not prove game audio works.

The migrated owner's chart source is in ignored `.local-assets/`. After a
web build, install charts again before serving the built app:

```powershell
# From web/:
.\scripts\install-charts.ps1 -PdfPath '..\..\.local-assets\Kerbin_AEROCHARTS-25-nov-2017.pdf'
node .\node_modules\vite\bin\vite.js preview --host 127.0.0.1 --port 48803 --strictPort
```
