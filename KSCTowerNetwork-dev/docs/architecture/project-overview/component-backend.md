# Backend (`KSCTowerNetwork-dev/backend/`)

- Express 5 + TypeScript, single process, single `/v1/*` router.
- Persistence: MariaDB + Redis when reachable; falls back to in-process
  `Map`/`Set` (`DEV_IN_MEMORY=1`).
- Auth: three token types — `tower_web` (web user JWT), `plugin_session` (KSP
  plugin JWT), `guest` (anonymous browser viewer JWT) — all signed with
  `APP_JWT_SECRET`. Optional Clerk verification via `CLERK_SECRET_KEY` /
  `CLERK_JWT_KEY`. Dev shortcut: `DEV_OPEN_AUTH=1` maps every request to
  `DEV_USER_ID` unless a real `tower_web` JWT is presented.
- LiveKit: server SDK mints per-room JWTs; backend computes `canPublish`
  per role (pilot + assigned tower can publish; mods/admins subscribe).
- Roles: `guest < pilot < controller < mod < supermod < owner`. `OWNER_USER_ID`
  is hard-pinned and immune from bans/role changes. Capabilities derive from
  role rank, e.g. `voice:speak` requires ≥pilot, `mod:ban_perm` requires ≥supermod.
- Default ports: API on **`48787`** (production), Vite dev web on **`45173`**,
  optional local-development UDP on **`48788`** (disabled by default), PCM TCP
  **`47372`** and control TCP **`47373`** between KSP and the local voice
  bridge. Authenticated plugin traffic uses HTTPS. **Firewall and live
  transport** are spelled out in
  [`docs/architecture/ARCHITECTURE.md`](../ARCHITECTURE.md#ports-firewall-and-live-transport);
  **hot routes + profiling** in [`docs/architecture/PERFORMANCE_AND_HOT_PATHS.md`](../PERFORMANCE_AND_HOT_PATHS.md).

Key files:

| Path | Purpose |
|---|---|
| `src/index.ts` | HTTP server, optional development UDP and live WS attach, pilot-idle sweep, graceful shutdown. |
| `src/pilotIdleSessionSweep.ts` | Timer-driven soft-close of tower sessions with stale telemetry (`PILOT_IDLE_*` env). |
| `src/config/env.ts` | Zod schema + production guards (refuses to boot with `DEV_*` flags or default JWT secret in prod). |
| `src/middleware/auth.ts` | Token verification, role/capability gates, IP-ban gate. |
| `src/middleware/bridgeAuth.ts` | Loads and authenticates expiring bearer grants for the LiveKit token route. |
| `src/routes/api.ts` | All HTTP endpoints (~230 KB, ~6,000 lines; one big router). |
| `src/validation/telemetrySchemas.ts` | Zod schemas for telemetry samples and status, shared by the HTTP telemetry routes and the UDP worker. |
| `src/services/repository.ts` | DB+Redis+in-memory repository (sessions, users, queues, bans, mutes, scoring, messages). The hub. |
| `src/services/livekit.ts` | Token issuance, room lifecycle, kick, revoke publish. |
| `src/services/pluginAuth.ts` | Code-exchange flow that hands KSP a `plugin_session` JWT. |
| `src/services/webAuth.ts` | Email/password login → `tower_web` JWT. |
| `src/services/guestAuth.ts` | Anonymous lobby viewers → `guest` JWT. |
| `src/services/scoring.ts` | Detects landing/launch events from telemetry; awards points. |
| `src/services/hullcamStore.ts` | In-memory ring of recent JPEG frames per `(sessionId, cameraId)`. |
| `src/services/craftThumbnailStore.ts` | Validated saved craft PNGs: 128 sessions, 256 KiB each, five-minute TTL. Pilot-only POST and controller/member GET `/craft-thumbnail/:sessionId`; see API_REFERENCE. |
| `src/services/worldInventory.ts` | Per-session record of which planet pack / launch sites the pilot's KSP install has. |
| `src/services/worldMaps.ts` | Catalog of map basemaps + navaids per body. |
| `test/setup.cjs` | Backend test preload: test mode, in-memory persistence, dummy signing settings and empty LiveKit credentials before imports; local dotenv files are skipped in tests. |
| `src/lib/db.ts` | MariaDB pool + schema bootstrap. |
| `src/lib/redis.ts` | Redis client + ping. |
