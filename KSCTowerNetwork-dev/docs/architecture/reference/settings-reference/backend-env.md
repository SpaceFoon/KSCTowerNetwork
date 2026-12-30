# Backend env

Schema: `backend/src/config/env.ts` (Zod). Production guards reject development auth/bypass flags; false values in the production template are allowed.

## Core

| Var | Default | Notes |
|---|---|---|
| `NODE_ENV` | `development` | Standard. `production` enables strict guards. |
| `PORT` | `48787` | Backend HTTP port. |
| `APP_JWT_SECRET` | dev fallback | **Must override in prod.** Min 16 chars. |
| `APP_JWT_EXPIRES_IN_SECONDS` | `604800` (7 d) | TTL for `tower_web` and `plugin_session` JWTs (guest: fixed 12 h). |
| `OWNER_USER_ID` | unset | Pins exactly one user as owner. Cannot be banned/demoted. |
| `CORS_ORIGINS` | dev: any loopback origin; prod: required | Comma-separated allowlist. Production refuses to start if empty or `*`. `*` (dev) disables credentials. |

## Persistence

| Var | Default | Notes |
|---|---|---|
| `MARIADB_HOST` | `127.0.0.1` | |
| `MARIADB_PORT` | `3306` | |
| `MARIADB_USER` | `root` | Dev default; use a dedicated user in production. |
| `MARIADB_PASSWORD` | empty | Production refuses to start with an empty password. |
| `MARIADB_DATABASE` | `ksc_tower` | |
| `REDIS_URL` | `redis://127.0.0.1:6379` | |

## LiveKit

| Var | Default | Notes |
|---|---|---|
| `LIVEKIT_API_KEY` | unset | Required for voice. |
| `LIVEKIT_API_SECRET` | unset | Required for voice. |
| `LIVEKIT_WS_URL` | unset | Browser-facing wss URL. |
| `LIVEKIT_URL` | unset | Fallback for dashboards that use this name. Placeholders containing `example.com` are ignored. |
| `LIVEKIT_BRIDGE_IDENTITIES` | `ksp_bridge` | Comma-separated identities treated as the voice bridge (subscribe-only, clean display name). |
| `LIVEKIT_BRIDGE_GRANTS_JSON` | unset | Hashed, expiring bridge credentials scoped to named sessions. See [voice bridge configuration](../../components/VOICE_BRIDGE.md#production-credentials). |
| `LIVEKIT_BRIDGE_DISPLAY_NAME` | `Kerbal Space Program (voice bridge)` | What other participants see. |

## Telemetry

| Var | Default | Notes |
|---|---|---|
| `TELEMETRY_DEFAULT_SECONDS` | `5` | Adaptive default. Pilot polls at this rate. |
| `TELEMETRY_CLOSE_SECONDS` | `1` | Faster polling near runway. |
| `TELEMETRY_CLOSE_AGL_M` | `15000` | "Close" threshold in metres AGL. |
| `PILOT_IDLE_CLOSE_SECONDS` | `120` | Soft-close tower sessions when the last telemetry sample is older than this many seconds (same as lobby **Close**). `0` disables. Skips `dev-shared`, `ksc-radio-*`, `KSC-TOWER-*`, and sessions that never received telemetry. |
| `PILOT_IDLE_SWEEP_INTERVAL_SECONDS` | `30` | How often the backend runs the idle check (5–600). Ignored when `PILOT_IDLE_CLOSE_SECONDS` is `0`. |

## Live transport (HTTP WebSocket + UDP ingest)

Used by `backend/src/live/wsTransport.ts` and `backend/src/live/udpWorker.ts`.
See [ARCHITECTURE.md → Ports, firewall, live transport](../../ARCHITECTURE.md#ports-firewall-and-live-transport) and [PERFORMANCE_AND_HOT_PATHS.md](../../PERFORMANCE_AND_HOT_PATHS.md).

Authenticated plugin traffic uses HTTPS. The UDP listener is disabled by
default and accepts only empty-token packets for local development with
`DEV_OPEN_AUTH=1`; app JWTs are never sent over UDP.

| Var | Default | Notes |
|---|---|---|
| `LIVE_WS_ENABLED` | `true` | `false` disables the WebSocket live transport (browser falls back to HTTP polling where implemented). |
| `LIVE_WS_PATH` | `/v1/live/ws` | Path on the **same HTTP server** as Express; upgraded by `ws`. |
| `LIVE_UDP_ENABLED` | `false` | Optional local-development UDP listener. Requires `DEV_OPEN_AUTH=1` and empty-token packets. |
| `LIVE_UDP_HOST` | `127.0.0.1` | UDP bind address. Keep it on loopback; authenticated traffic uses HTTPS. |
| `LIVE_UDP_PORT` | `48788` | Local-development UDP port. |
| `LIVE_UDP_MAX_PACKET_BYTES` | `8192` | Datagrams larger than this are dropped before decode. |

The dev UDP path is limited to 15 telemetry packets per second per user and
256 queued telemetry side-effect jobs; excess work is dropped.

## ATIS (text, API and WAV rendering)

| Var | Default | Notes |
|---|---|---|
| `ATIS_WEATHER_PATH` | `./data/atis.weather.json` | Relative to backend process cwd (`backend/` when using npm scripts). |
| `ATIS_MODE` | `weather` | `weather` = minimal observation; `roleplay` = adds modular advisories/disclaimer/closer lines. |
| `ATIS_TICK_SECONDS` | `30` | How often the service re-reads the file and recomposes broadcast lines. |
| `ATIS_MIN_ADVANCE_SECONDS` | `60` | Floor between NATO letter advances; use `0` in dev to test advances immediately. |
| `ATIS_ROLEPLAY_INCLUDE_NOTAM_ADVISORIES` | `true` | In roleplay mode, convert NOTAM text into 1-3 short `Advisory ...` lines. |
| `ATIS_ROLEPLAY_MAX_NOTAM_ADVISORIES` | `2` | Cap for NOTAM-derived advisory lines (range 1..3). |
| `ATIS_ROLEPLAY_INCLUDE_FIELD_STATUS` | `true` | In roleplay mode, append one short randomized field-status line (pattern/training/ground ops). |
| `ATIS_ROLEPLAY_INCLUDE_DISCLAIMER` | `true` | Adds `Advisory only. Tower clearance required.` in roleplay mode. |
| `ATIS_ROLEPLAY_INCLUDE_CLOSER` | `true` | Adds concise closer `Information <letter>.` in roleplay mode. |

## Web login

| Var | Default | Notes |
|---|---|---|
| `WEB_LOGIN_USERS_JSON` | unset | JSON: `[{ "email": "...", "passwordHash": "...", "role": "...", "userId": "..." }]`. **Must be set in prod.** |
| `DEV_DEFAULT_WEB_USER` | `false` | Dev only. Allows the built-in `tower@ksc.local`/`tower12345` fallback. Throws in prod. |

## Clerk (optional)

| Var | Default | Notes |
|---|---|---|
| `CLERK_SECRET_KEY` | unset | Enables Clerk-issued tokens via `verifyToken`. |
| `CLERK_JWT_KEY` | unset | Public key for Clerk verification. |

## Dev / debug (all forbidden in prod)

| Var | Default | Notes |
|---|---|---|
| `DEV_OPEN_AUTH` | `false` | Skip external auth; use `DEV_USER_ID`. **Throws in prod.** |
| `DEV_BEARER_SECRET` | unset | Static shared bearer (≥20 chars). Constant-time compared. **Throws in prod.** |
| `DEV_USER_ID` | `dev_local` | Identity used when dev-open auth wins. |
| `DEV_USER_ROLE` | `owner` | Role for the dev principal. Legacy names (`tower`/`supervisor`/`admin`) are auto-translated. |
| `DEV_VOICE_IDENTITY_HEADER` | unset | Header name (e.g. `x-ksc-voice-identity`) that overrides `DEV_USER_ID` per request. **Throws in prod.** |
| `DEV_IN_MEMORY` | `false` | Force in-memory persistence even if DB is reachable. **Throws in prod.** |

## Additional variables

| Var | Default | Notes |
|---|---|---|
| `TRUST_PROXY` | `loopback, linklocal, uniquelocal` | Express trust-proxy setting. |
| `DEV_OPEN_AUTH_BRIDGE_TO_PLUGIN` | `true` | With `DEV_OPEN_AUTH`, map web requests to the userId the plugin last authenticated as from the same IP. |
| `DEV_OPEN_AUTH_BRIDGE_TTL_SECONDS` | `1800` | How long that bridge target lasts. |
| `REGISTRATION_MODE` | `closed` | `closed`, `open`, `invite_only` or `open_or_invite`. |
| `REGISTRATION_DEFAULT_ROLE` | `pilot` | Role for self-registered accounts. |
| `REGISTERED_USERS_PATH` | `./data/registered-users.json` | Registered-user store (argon2id hashes). |
| `INVITE_CODES_PATH` | `./data/invite-codes.json` | Invite-code store. |
| `PROJECT_DISPLAY_NAME` | `KSC Tower Network` | Landing-page name. |
| `PROJECT_TAGLINE` | built-in text | Landing-page tagline. |
| `PLUGIN_DOWNLOAD_URL` | unset | Plugin download link on the landing page. |
| `PLUGIN_CKAN_IDENTIFIER` | unset | CKAN identifier for the install snippet. |
| `PROJECT_REPO_URL` | unset | Footer repository link. |
| `PROJECT_DISCORD_URL` | unset | Footer community link. |
| `ATIS_LIVE_WEATHER` | on (off under tests) | Fetch live Open-Meteo weather. |
| `ATIS_REFERENCE_LAT` / `ATIS_REFERENCE_LON` | `28.5729` / `-80.649` | Observation point for letter-advance hysteresis. |
| `ATIS_FALLBACK_LAT` / `ATIS_FALLBACK_LON` | `28.5729` / `-80.649` | Fallback weather point. |
| `ATIS_TOWER_WEATHER_LAT` / `ATIS_TOWER_WEATHER_LON` / `ATIS_TOWER_WEATHER_LABEL` | `38.9072` / `-77.0369` / `Washington, DC (tower reference)` | Weather point for controller+ tower web. |
| `ATIS_LIVE_CACHE_SECONDS` | `600` | Live weather cache TTL. |
| `ATIS_LIVE_CACHE_MAX_IPS` | `500` | Max cached client IPs. |
