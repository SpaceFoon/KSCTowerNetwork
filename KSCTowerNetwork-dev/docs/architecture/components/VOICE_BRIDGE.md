# Voice Bridge

Tiny standalone Node process that owns the LiveKit room from the KSP
machine's side. Lives next to KSP, **not** on the server.

Source: `KSCTowerNetwork-voice-bridge/voice-bridge/src/bridge.ts`
Built into: `GameData/KSCTowerNetwork/PluginData/bridge-runtime/app/dist/bridge.js`
Bundled with: a portable `node.exe` so end users don't install Node.
Launched by: KSP plugin (`TowerVoiceBridgeLauncher.cs`) via
`PluginData/bridge-runtime/start-bridge.cmd`.

## Why a separate process

`@livekit/rtc-node` is a native module that loads PortAudio along with its
own native segfault handler. Running it inside the same Unity process as
KSP crashed the game the moment the mic got published. Splitting it out
means:

- Crashes in the bridge can be auto-restarted without taking KSP down.
- Native audio bindings stay out of Unity's address space.
- The bridge can be updated independently of the C# plugin.

## What it actually does

1. Fetches a LiveKit token from the backend (`POST /v1/session/{id}/livekit-token`)
   using `Authorization: Bearer $KSC_VOICE_BRIDGE_TOKEN` (or, dev only with no token, the `x-ksc-voice-identity` header).
2. Connects to LiveKit as participant `ksp_bridge`.
3. **Subscribe-only**: never publishes audio, never opens a mic.
4. Mixes all incoming remote audio tracks via `AudioMixer`
   (s16le, 48 kHz, 1 ch, 20 ms blocks).
5. **Listens on TCP `127.0.0.1:47372` (PCM downlink)** — every connected
   socket gets the mixed PCM stream broadcast to it. The KSP plugin's
   `TowerVoicePlayback` is the consumer.
6. **Listens on TCP `127.0.0.1:47373` (control uplink)** — accepts simple
   newline-delimited commands and translates them into LiveKit data-channel
   messages.

## Wire protocol

### PCM downlink (`PCM_PORT`, default `47372`)

- Server-style TCP. Bridge accepts, plugin connects.
- On accept, the bridge writes one ASCII banner line:
  ```
  TOWER_PCM s16le 48000 mono\n
  ```
- After the banner: continuous raw `Int16LE` mono samples at 48 kHz, no
  framing, no headers. ~960 samples per 20 ms block (the mixer's blocksize).
- No keepalive. The plugin should reconnect on EOF.

### Control uplink (`CTL_PORT`, default `47373`)

- Server-style TCP. Bridge accepts, plugin connects.
- Newline-terminated commands, ASCII:

| Sent (plugin → bridge) | Reply | Effect |
|---|---|---|
| `PING\n` | `PONG\n` | Heartbeat / liveness check. |
| `MIC_ON\n` | `OK mic_on\n` or `ERR …\n` | Bridge publishes `{ type:"ksp_ptt", on:true, from:"ksp_bridge" }` on the LiveKit reliable data channel. |
| `MIC_OFF\n` | `OK mic_off\n` or `ERR …\n` | Same with `on:false`. |
| `SESSION:<id>\n` | `OK session <id>\n` (or `ERR session id missing`) | Re-joins LiveKit for that session. |
| anything else | `ERR unknown command\n` | — (an over-long unterminated line gets `ERR control buffer overflow` and the socket is closed) |

The data-channel packet is the only reason the bridge talks to LiveKit
**outbound** at all. The actual audio for the pilot's voice is published
by the **tower's browser tab** when it sees this packet.

## LiveKit data-channel contract

```json
{ "type": "ksp_ptt", "on": true,  "from": "ksp_bridge" }
{ "type": "ksp_ptt", "on": false, "from": "ksp_bridge" }
```

Sent with `reliable: true`. Don't change `type` without updating the
listener in the web SPA (`web/src/voice/kspPttWire.ts`, `livekit.ts`, `pages/VoiceDesk.tsx`, `components/AppShell.tsx`).

## Reconnect / token refresh

- `RoomEvent.Disconnected` → `reconnectRoom()`:
  - Exponential backoff (`500ms · 2^n`, capped at 30 s, attempts capped
    only by `shuttingDown`).
  - Each attempt re-fetches a fresh token (LiveKit tokens have a TTL; old
    one will be expired after a long disconnect).
  - First successful reconnect resets the attempt counter.

This whole block is the fix for the bug where the bridge silently stayed
in `Disconnected` after the first server-side drop. Don't remove it.

## KSP watchdog

When `KSP_WATCHDOG=1` (which `start-bridge.cmd` sets by default):

- Every `KSP_WATCH_INTERVAL_MS` (default 5000), check if `KSP_x64.exe` is
  in the `tasklist` output.
- If absent for `KSP_WATCH_MISSES_BEFORE_EXIT` consecutive polls
  (default 3), the bridge cleanly shuts down.

Fail-open: if `tasklist` itself errors, the bridge keeps running.

This means: **closing KSP closes the bridge**, no orphan Node processes.
On non-Windows the watchdog is a no-op (returns true).

## Environment

| Variable | Default | Notes |
|---|---|---|
| `TOWER_API_BASE` | `http://127.0.0.1:48787/v1` | Backend `/v1` URL. `start-bridge.cmd` injects this from the plugin's settings. |
| `SESSION_ID` | `ksc-radio-twr` | Room name suffix; `tower-{SESSION_ID}` is the LiveKit room. `start-bridge.cmd` overrides this to `dev-shared` for local dev. |
| `KSC_VOICE_BRIDGE_TOKEN` | unset | Per-bridge bearer credential. Required when the bridge process runs with `NODE_ENV=production`. |
| `BRIDGE_IDENTITY` | `ksp_bridge` | Development identity. The backend grant determines the production identity. |
| `DEV_VOICE_IDENTITY_HEADER` | `x-ksc-voice-identity` | Development identity header used when no bearer is configured. The backend accepts it only in dev open-auth. |
| `PCM_HOST` / `PCM_PORT` | `127.0.0.1` / `47372` | Downlink listen socket. |
| `CTL_HOST` / `CTL_PORT` | `127.0.0.1` / `47373` | Control listen socket. |
| `ALLOW_NON_LOOPBACK_BIND` | unset | Set to `1` only for intentional trusted-LAN use; otherwise non-loopback PCM/CTL binds are refused. These sockets have no authentication. |
| `KSP_WATCHDOG` | unset | `1`/`true`/`yes`/`on` enables watchdog. |
| `KSP_PROCESS_NAME` | `KSP_x64.exe` | Override for non-default builds. |
| `KSP_WATCH_INTERVAL_MS` | `5000` | Min 2000. |
| `KSP_WATCH_MISSES_BEFORE_EXIT` | `3` | Min 1. |
| `KSP_IDLE_GRACE_MS` | `15000` | How long after the last KSP TCP socket closes before leaving the LiveKit room. Min 1000. |
| `SESSION_REJOIN_DELAY_MS` | `450` | Wait after leaving LiveKit before re-joining (prevents "Participant already exists" on session swap). Min 0. |
| `LIVEKIT_TOKEN_FETCH_TIMEOUT_MS` | `8000` | Token-fetch request timeout. Min 1000. |
| `CTL_MAX_BUFFER_BYTES` | `8192` | Maximum buffered bytes on the control (CTL) socket. Min 1024. |

## Production credentials

1. Use a dedicated bridge identity per installation and include it in the backend's
   `LIVEKIT_BRIDGE_IDENTITIES`. Give it the pilot role and use the existing session
   access policy. For ordinary rooms, register it as a spectator on each intended
   session. Server-owned radio sessions already allow pilots.
2. Generate a bearer by prefixing 32 bytes of cryptographically random data encoded
   as lowercase hex with `ksc_bridge_`. Keep the bearer in a secret store and inject
   it as `KSC_VOICE_BRIDGE_TOKEN` into the bridge process environment. For plugin
   auto-start, pass it through the parent KSP environment. Set `NODE_ENV=production`
   for the bridge and configure a trusted HTTPS `TOWER_API_BASE`. Keep the bearer
   out of command arguments, plugin settings and release files.
3. Hash the **complete bearer** as UTF-8 with SHA-256, without a trailing newline.
   Set `LIVEKIT_BRIDGE_GRANTS_JSON` in the backend environment to an array with
   one entry per bearer. Each entry has `sha256` (64 lowercase hex characters),
   `identity` (the dedicated bridge identity), `sessionIds` (an explicit nonempty
   list), and `expiresAt` (UTC ISO 8601). Restart the backend to load the grant.
   Grants permit only ops token requests for listed sessions. Session membership
   and moderation still apply. Bridge grants permit receiving audio and sending
   existing PTT control data.
4. To rotate, add a new hash and expiry alongside the current grant, restart the
   backend, and restart KSP or the standalone bridge with the new bearer. Once it
   can join the intended sessions, remove the old grant and restart the backend.
   Removing a grant or reaching its expiry blocks new token requests. LiveKit
   tokens already issued retain their 30-minute join lifetime, and connected
   participants remain subject to normal room moderation.

An unset grant list leaves bridge bearer authentication disabled. Local development
continues to use the dev identity header with `DEV_OPEN_AUTH`.

## start-bridge.cmd

Generated by `build-bridge-runtime.ps1`. Responsibilities:

- Resolve the bundled `node.exe` (next to the script).
- Use the configured backend URL and session passed by the plugin. Standalone
  production launches must provide an HTTPS `TOWER_API_BASE`.
- Require the inherited bridge credential in production. Use the localhost HTTP
  fallback only when launching in development without a credential.
- Set `KSP_WATCHDOG=1` if missing.
- `node app\dist\bridge.js`.

If you need to attach a debugger: edit the cmd file to pass
`--inspect=127.0.0.1:9229` to `node`.

## Dependency toolchain

Both the legacy outer package and the maintained inner package require Node 24+
and use LiveKit RTC 1.1.0, Node typings 26.6.5, tsx 4.23.15, and TypeScript 7.0.2.
Node typings do not change the supported runtime minimum. The outer `npm start`
uses Node from PATH through tsx rather than a machine-specific Node 18 path.

LiveKit 1.0 marks the SDK stable; 1.1 adds RPC interceptors. The bridge's audio,
room, and data APIs remain compatible. TypeScript 7 builds the existing NodeNext
configuration without source changes. The SDK now shares CJS implementation
files with an ESM wrapper. The postinstall script applies local guards to
`dist/room.cjs` and `src/room.ts`. It disposes the incoming FFI handle for
duplicate participant events and retains the data-handle disposal guard.

Run `npm ci`, `npm run postinstall`, `npm exec tsc -- --noEmit`, `npm test`, and
`npm run build` in the inner package before packaging. If npm blocks lifecycle
scripts, explicitly run `npm run postinstall` to apply the local SDK guards.

## Upgrade compatibility review (2026-10-10)

The review covers RTC 0.13.25 through 1.1.0 and TypeScript 5.9.3 through 7.0.2
for both bridge packages. It does not upgrade the backend or web compiler.

| Upstream change | Bridge impact and verification |
|---|---|
| RTC 1.0 declares stability; 1.1 adds RPC interceptors | No RPC or data-stream API usage in this bridge. Existing Room, AudioFrame, AudioMixer, AudioStream, and reliable publishData signatures remain supported. |
| RTC 0.13.33 uses shared CJS with an ESM wrapper | Rebased both crash guards onto 1.1.0's room.cjs and source; runtime packager overlays room.cjs and rejects missing guards. |
| RTC 0.13.32 closes streams on unsubscribe | AudioStream remains a ReadableStream; the existing reader adapter and unsubscribe removal remain valid. SDK teardown is idempotent. |
| RTC disconnect clears all room listeners | Confirmed in both 0.13.25 and 1.1.0. Added roomLifecycle.ts to restore the bridge's audio and disconnect handlers after every explicit disconnect. This repairs a pre-existing channel-switch/room-reuse bug. |
| TypeScript 7 removes the old compiler API | Bridge scripts invoke tsc directly. There are no compiler-API consumers, ts-node, TypeScript ESLint, or framework compiler plugins in these packages. tsx executes via esbuild. No TypeScript 6 compatibility alias is needed. |
| TypeScript 6/7 changes configuration defaults and removes deprecated options | ES2022, NodeNext, strict, and types: [node] are already explicit. The emitting config already sets rootDir: src and outDir: dist. No removed options or import assertions are used. |
| TypeScript 7 changes JS/JSDoc and template literal type analysis | Only .ts sources are checked; no affected type-level string utilities are used. |
| PTT publishData previously used an as-never cast | Removed the cast so the reliable options are checked against the installed SDK. |

Sources: [LiveKit RTC changelog](https://github.com/livekit/node-sdks/blob/main/packages/livekit-rtc/CHANGELOG.md),
[SDK room implementation](https://github.com/livekit/node-sdks/blob/main/packages/livekit-rtc/src/room.ts),
[TypeScript 7 release notes](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/),
[TypeScript 6 migration changes](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-6-0.html),
and [TypeScript native compiler differences](https://github.com/microsoft/typescript-go/blob/main/CHANGES.md).
The disconnect comparison also used the published 0.13.25 npm archive and the
installed 1.1.0 source, rather than relying only on the moving main branch.

Validation: both package type checks, TypeScript 7 build, 13 passing bridge tests,
local runtime packaging, shared ESM/CJS class identity, actual 48 kHz mono audio
mixing, and packaged bridge startup on ephemeral loopback ports. Three regression
tests exercise listener restoration
after successful, no-op, and failed disconnects over repeated room reuse. Native
SDK loading and patched event guards were checked offline. A live LiveKit/KSP
session is still needed to verify end-to-end voice and channel retuning.

## Building the runtime

From `KSCTowerNetwork-voice-bridge/voice-bridge/`:

```powershell
# Build TypeScript only:
npm run build

# Full runtime including portable node + start script + native deps:
.\scripts\build-bridge-runtime.ps1 -NodeExePath "C:\Program Files\nodejs\node.exe"
```

The runtime gets copied into
`GameData/KSCTowerNetwork/PluginData/bridge-runtime/`. End users get this
folder verbatim from the release ZIP.

See `RUNTIME_DISTRIBUTION.md` (in the bridge repo) for the ZIP layout and
distribution recipe.

## Common bridge issues

| Symptom | Likely cause |
|---|---|
| KSP logs `[KSCTowerNetwork] connect refused 127.0.0.1:47372` | Bridge not started; check `autoStartVoiceBridge` and `bridgeExecutable` paths. |
| Bridge logs `livekit-token HTTP 401` | Backend rejected; bridge identity not in `LIVEKIT_BRIDGE_IDENTITIES`, or LiveKit creds unset. |
| Bridge connects, then disconnects every ~10 minutes, no reconnect | Old build without the `RoomEvent.Disconnected` handler. Rebuild from source. |
| KSP exits but Node lingers | Watchdog disabled or `tasklist` permission denied. Set `KSP_WATCHDOG=1` and verify `KSP_PROCESS_NAME`. |
| Tower hears nothing from pilot | Tower tab needs to be the one publishing mic; verify `ksp_ptt` data-channel packet received in browser console. |
