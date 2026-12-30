# Troubleshooting

Symptom-first lookup. Each entry: what you see → what's likely wrong → how
to fix.

## Backend won't start

### `Error: APP_JWT_SECRET must be overridden in production`

`NODE_ENV=production` and `APP_JWT_SECRET` is still the dev default
(`dev-only-change-me-please`). Set a long random secret.

### `Error: DEV_* auth flags must not be set in production`

A dev flag is set with `NODE_ENV=production`. `DEV_BEARER_SECRET` and
`DEV_OPEN_AUTH` produce this message; `DEV_VOICE_IDENTITY_HEADER`,
`DEV_DEFAULT_WEB_USER` and `DEV_IN_MEMORY` throw `<NAME> must not be set in production`.
Unset it. Don't bypass the guard — those flags exist because each one was
a real prod foot-gun.

### `ZodError` at startup

Something in the env doesn't match the schema in `backend/src/config/env.ts`.
The error names the field. Common: `MARIADB_PORT` is non-numeric, or a
URL is empty string instead of unset.

### `connect ECONNREFUSED 127.0.0.1:3306`

MariaDB unreachable. In development the backend falls back to in-memory data
and logs `MariaDB not used - in-memory data (connection refused)`. In
production it refuses to start (`Refusing to start: NODE_ENV=production requires
a reachable MariaDB`): start MariaDB or fix `MARIADB_HOST`.

## Web SPA

### "No auth configured" error from API

Backend doesn't have `DEV_OPEN_AUTH`, no `DEV_BEARER_SECRET`, and no
Clerk keys, and no `WEB_LOGIN_USERS_JSON`. In dev, set
`DEV_OPEN_AUTH=true` and `DEV_DEFAULT_WEB_USER=true`. In prod, set
`WEB_LOGIN_USERS_JSON` (and Clerk keys if using Clerk).

### CORS error in browser console

Backend's `CORS_ORIGINS` doesn't include your web origin. Set
`CORS_ORIGINS=https://your-host` (exact match including protocol). `*`
works but disables credentialed requests. Restart backend.

### Login succeeds, then every request 401s

`localStorage.getItem('ksc_tower_bearer')` is set but the token's signature
doesn't validate. Likely the backend was restarted with a new
`APP_JWT_SECRET`. Clear localStorage (`ksc_tower_bearer` and `ksc_tower_user`) and re-login.

### Map doesn't render in TowerDesk

`worldMaps` layer hasn't been baked yet. The KSP plugin's
`TowerBasemapBaker` must run at least once with a vessel on Kerbin to
publish `/v1/world-maps/:sessionId`. Until a bake exists the map uses the
bundled per-body basemap (`web/public/maps/basemap.json`) or the schematic fallback.

### Mic active but other participants hear silence

Open the browser console with the LiveKit room connected and check that
`LocalParticipant.audioTracks` is non-empty and unmuted. Then verify the
Kerbalizer worklet didn't throw — the worklet logs to console on init.
On Safari/iOS the AudioWorklet is sometimes blocked; the fallback chain
should engage automatically.

## Lobby and tower sessions

### Tower room disappeared from the lobby while I was still "in" KSP

The backend may have **auto-closed** the session after **`PILOT_IDLE_CLOSE_SECONDS`**
(default **120**) without a fresh **`POST /v1/telemetry/:sessionId`** (last
`lastTelemetryAt` too old). Typical causes: quit to space center without a
successful `scene_left` path, game crash, beacon off with no further samples, or
long AFK with no flight scene sending telemetry. **Fix:** start telemetry again
and open a new room, or raise / disable the idle window — see
[settings-reference → Telemetry](../architecture/reference/settings-reference/backend-env.md#telemetry)
(`PILOT_IDLE_CLOSE_SECONDS`, `PILOT_IDLE_SWEEP_INTERVAL_SECONDS`).

### My room stayed in the lobby after I closed KSP

**Expected for up to ~2 minutes** (default idle close) if the last telemetry
timestamp is still "fresh" from the server's point of view, or longer if you
never flew (no `lastTelemetryAt` — idle auto-close does not run). To remove the
room immediately, use **Close** on the lobby card (`DELETE /v1/session/:id`).
Closing the **browser** tab while seated as **controller** releases the tower
seat via `release-tower`; **pilots** are not auto-closed on tab unload.

## KSP plugin

### Plugin not loaded

Open `<KSP>/KSP.log`. Search for `KSCTowerNetwork`. Common:

- `Could not load assembly`: DLL built against wrong KSP version. Rebuild
  with `build-plugin.ps1` against your install's Managed/ folder.
- `Cannot find type ...` from KSPAddon: the DLL is fine but a dependent
  mod is missing (e.g. RasterPropMonitor for the IVA prop).

### KSP freezes for 1-3 seconds when toggling PTT

A blocking TCP send is happening on the main thread. Make sure the call
goes through `TowerVoiceBridgeControl.EnqueueSend` (background thread),
not raw `socket.Write`. See `AUDIT.md` H-P1.

### `auth.cfg` exists but plugin asks for login again

Plugin API calls return 401: the `plugin_session` token expired (default 7 days,
`APP_JWT_EXPIRES_IN_SECONDS`), `APP_JWT_SECRET` changed, or the account was banned.
Sign in again via the Tower login GUI.

### Voice bridge doesn't auto-start

Check `settings.cfg`:

- `autoStartVoiceBridge = True`
- `bridgeExecutable` points to an existing `start-bridge.cmd`

Check the KSP log for the spawn line. Search KSP.log for
`bridge executable not found`; if present, the path in `bridgeExecutable` is wrong.

### `[voice-bridge] FATAL: ... is missing`

`start-bridge.cmd` prints `[voice-bridge] FATAL: ...node\node.exe is missing` (exit 87)
or `...app\dist\bridge.js is missing` (exit 88): the bundled `bridge-runtime/` folder isn't where the plugin expects it.
Re-run `build-bridge-runtime.ps1` or extract a fresh release ZIP.

## Voice bridge

### `livekit-token HTTP 401`

Backend rejected the token request. Causes:

- `LIVEKIT_BRIDGE_IDENTITIES` doesn't include `ksp_bridge`.
- `DEV_VOICE_IDENTITY_HEADER` not set in dev (so the bridge can't
  introduce itself as `ksp_bridge`).
- LiveKit creds (`LIVEKIT_API_KEY`/`SECRET`) missing.

### `livekit-token HTTP 404`

Wrong `TOWER_API_BASE`. The bridge's `start-bridge.cmd` should set this
from the plugin's settings. Verify in the bridge's stdout banner.

### Bridge connects, plays audio, then goes silent after ~10 minutes

LiveKit token TTL expired and the bridge missed `RoomEvent.Disconnected`.
Old build. Rebuild from current `bridge.ts` — the disconnect handler with
exponential backoff was added specifically for this.

### KSP closes but `node.exe` lingers

Watchdog disabled (`KSP_WATCHDOG` unset) or `tasklist` failed. Check the
bridge log for "watchdog check failed". Set `KSP_WATCHDOG=1` in
`start-bridge.cmd`. On non-Windows the watchdog is a no-op by design.

### Bridge crashes on first `MIC_ON`

You're running an old build that captured audio in-process. Current
bridge uses `publishData` + tower-side mic; never opens a mic. Rebuild.

## LiveKit

### `Failed to connect to room: invalid token`

Token's `room` claim doesn't match the room name the client is joining.
Backend mints `tower-{sessionId}` — make sure the client passes the same
sessionId. The wsUrl in the token-mint response is also the right one to
use; don't substitute a different one.

### Browser hears echo

Both tower and bridge are subscribed to the tower's own publish (loop).
Tower-side LiveKit `RoomOptions` should have `dynacast: true` and the
bridge should not have any echo-cancel side-effect. If it persists, the
KSP `AudioSource` may be picking up speaker output via the system mic
when the user has speakers (not headphones). Use headphones or enable
echo cancellation on the OS side.

### Web **Incoming** meter stuck at 0 while you still hear remote audio

Hard-refresh the tower web app after upgrades. Older builds used only
frequency-domain analyser reads (often flat for Opus speech) and did not
reliably `resume()` the Web Audio context created per remote track; current
`web/src/voice/livekit.ts` blends time-domain RMS and awaits `AudioContext`
`resume()` after subscribe.

On **Booth (spectators)**, the meter appears only after **Join booth voice**
— `BoothDesk` uses the same `subscribeIncomingLevel` path as ops `VoiceDesk`.

## Database / persistence

### Sessions disappear on restart

In development the backend uses in-memory persistence when `DEV_IN_MEMORY=true`
or the startup DB ping fails (the pool is marked skipped and `isDbAvailable()` returns
false). In production a failed ping refuses to start instead of falling back.
Fix: ensure MariaDB is running before starting the backend, and check the
`MARIADB_*` env vars.

## Build scripts

### `build-plugin.ps1: Copy to GameData failed ... Quit KSP`

The compile succeeds but the copy fails because KSP locks `Plugins\KSCTowerNetwork.Client.dll`. Close KSP and rebuild.

### `build-plugin.ps1: GameData hygiene check failed for <ModRoot> / Disallowed entries ...`

Something not in the allowlist (`Plugins`, `Patches`, `Props`,
`PluginData`, `Localization`, `Scripts`) is in the mod root. Move or
remove it. The check is intentional — it stops source files leaking into
shipped builds.

### `build-bridge-runtime.ps1: NodeExePath not found`

Pass `-NodeExePath "C:\Program Files\nodejs\node.exe"` (or wherever your
Node 24.22.1 LTS install lives).

## When in doubt

1. Check `backend` stdout for stack traces.
2. Check `<KSP>/KSP.log` for `KSCTowerNetwork` lines.
3. Check the bridge log (its own stdout, captured by `start-bridge.cmd`
   into `<KSP>/bridge.log` if redirected).
4. Open the web SPA's browser console.
5. Verify `curl https://api.example.com/v1/health` from an external IP.

## EADDRINUSE with no visible listener under WSL

WSL mirrored networking can reserve Linux ephemeral TCP ports without an
ordinary Windows listener. Check the Linux range with
`wsl -d Ubuntu -- cat /proc/sys/net/ipv4/ip_local_port_range` (use your distro
name). Choose available ports outside that range in ignored
`KSCTowerNetwork-dev/dev-ports.local.json`, then restart `npm run dev`.
Match the plugin listen/control ports and bridge environment settings. See
[DEVELOPMENT.md](../development/DEVELOPMENT.md#persistent-local-development-ports) for the
configuration and [Microsoft WSL issue 40169](https://github.com/microsoft/WSL/issues/40169)
for the reservation behavior.
