# Settings reference

## Backend env (see `backend/.env.example`)

| Var | Purpose |
|---|---|
| `NODE_ENV` | `development` / `production`. Production triggers all the safety guards. |
| `PORT` | Listen port (default `48787`). |
| `APP_JWT_SECRET` | Long random secret. **Required in prod.** |
| `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET` / `LIVEKIT_WS_URL` | From LiveKit Cloud project. |
| `LIVEKIT_BRIDGE_IDENTITIES` | CSV of identities treated as the KSP voice-bridge (default `ksp_bridge`). |
| `LIVEKIT_BRIDGE_GRANTS_JSON` | Optional hashed, expiring bridge credentials scoped to named sessions. See [voice bridge configuration](../components/VOICE_BRIDGE.md#production-credentials). |
| `MARIADB_*` / `REDIS_URL` | Persistence. |
| `CORS_ORIGINS` | CSV allowlist. **Required in prod**: empty value causes startup to refuse with an error (loopback fallback is dev-only). |
| `WEB_LOGIN_USERS_JSON` | JSON array `[{userId,email,passwordHash,role}]` (argon2id; plaintext `password` accepted with a warning) for the email/password login. |
| `OWNER_USER_ID` | Hard-pinned owner. |
| `CLERK_SECRET_KEY` / `CLERK_JWT_KEY` | Optional Clerk verification path. |
| `TELEMETRY_DEFAULT_SECONDS` / `TELEMETRY_CLOSE_SECONDS` / `TELEMETRY_CLOSE_AGL_M` | Adaptive cadence knobs. |
| `ATIS_WEATHER_PATH` | Static KSC weather JSON for ATIS text (default `./data/atis.weather.json`, cwd = `backend/`). |
| `ATIS_TICK_SECONDS` | ATIS scheduler interval (default `30`). |
| `ATIS_MIN_ADVANCE_SECONDS` | Minimum wall time between NATO letter advances (default `60`; set `0` locally to test advances quickly). |
| `DEV_OPEN_AUTH` / `DEV_BEARER_SECRET` / `DEV_USER_ID` / `DEV_USER_ROLE` | Dev shortcuts (banned in prod). |
| `DEV_VOICE_IDENTITY_HEADER` | When `DEV_OPEN_AUTH=1`, lets a request introduce its own identity (used by the bridge and for two-tab tests). |
| `DEV_IN_MEMORY` | Force in-memory persistence even if MariaDB is reachable. |
| `LIVE_UDP_ENABLED` / `LIVE_UDP_HOST` / `LIVE_UDP_PORT` | Optional local-development UDP; disabled by default, loopback only, and empty-token only. Authenticated plugin traffic uses HTTPS. |
| `DEV_DEFAULT_WEB_USER` | Allow the built-in `tower@ksc.local` / `tower12345` login as a fallback. |

## Web env (see `web/.env.example`, `web/.env.production.example`)

| Var | Purpose |
|---|---|
| `VITE_API_BASE` | Backend origin in split-origin prod. Unset = relative `/v1` (single-origin or Vite dev proxy). |
| `VITE_DEV_LOGIN_PRESETS` | JSON array fueling the dev login dropdown. Gated on `import.meta.env.DEV`. |

## KSP plugin (`PluginData/settings.cfg` — see `settings.example.cfg`)

| Key | Purpose |
|---|---|
| `towerApiHost` / `towerApiPort` / `towerApiPath` / `towerApiTls` | Backend URL. Split keys because KSP's ConfigNode parser treats `//` inside a value as a comment. |
| `sessionId` | Tower channel name (`dev-shared`, `tower-public`, …). |
| `voiceListenHost/Port` | Where `TowerVoicePlayback` connects to the bridge. |
| `voiceCtlHost/Port` | Where `TowerVoiceBridgeControl` sends `MIC_ON`/`OFF`. |
| `pushToTalkKey` | Unity `KeyCode` name (default `R`). |
| `autoStartVoiceBridge` | Spawn `start-bridge.cmd` at game start. |
| `bridgeExecutable` / `bridgeWorkingDirectory` / `bridgeArguments` | Launcher knobs. |
| `bridgeEnv_*` | Only `bridgeEnv_PCM_HOST`, `_PCM_PORT`, `_CTL_HOST`, `_CTL_PORT`, `_BRIDGE_IDENTITY` are passed to the bridge process. |
| `skipTowerLogin` | Bypass the login window (for dev backends with `DEV_OPEN_AUTH`). |
| `rememberTowerEmail` / `persistTowerSessionToken` | Persist credentials into `auth.cfg`. |
| `kosBridgeEnabled` / `kosBridgeArchivePath` / `kosBridgeAutoInstallScript` / `kosBridgePollSeconds` | kOS ACARS bridge. |
| `enableHullCamRelay` / `hullCamFps` / `hullCamJrtiBaseUrl` / `hullCamMaxBytes` | JRTI HullCam relay. |

## Voice bridge env (read by `bridge.ts`)

`TOWER_API_BASE`, `SESSION_ID`, `PCM_HOST/PORT`, `CTL_HOST/PORT`,
`KSP_WATCHDOG`, `KSP_PROCESS_NAME`, `KSP_WATCH_INTERVAL_MS`,
`KSP_WATCH_MISSES_BEFORE_EXIT`, `BRIDGE_IDENTITY`, `DEV_VOICE_IDENTITY_HEADER`.
