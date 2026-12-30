# Layout

```
backend/src/
├── index.ts                 # HTTP server bootstrap, live UDP/WS, pilot-idle sweep
├── pilotIdleSessionSweep.ts # Timer: soft-close sessions with stale telemetry (see docs/architecture/reference/settings-reference/backend-env.md § Telemetry)
├── config/
│   └── env.ts               # Zod-validated process.env, prod guards
├── lib/
│   ├── db.ts                # MariaDB pool + migration runner
│   ├── redis.ts             # ioredis client (optional)
│   ├── logger.ts            # Pino instance
│   └── httpRequestLogSilence.ts  # mute pino-http for noisy polling routes
├── middleware/
│   └── auth.ts              # requireAuth, requireRole, requireCapability, IP ban
├── routes/
│   └── api.ts               # All /v1/* endpoints (one big router on purpose)
├── services/
│   ├── repository.ts        # The core: sessions, users, roles, msgs, bans
│   ├── webAuth.ts           # WEB_LOGIN_USERS_JSON parsing + tower_web JWT mint
│   ├── pluginAuth.ts        # plugin_session JWT exchange flow
│   ├── guestAuth.ts         # guest JWT mint + IP fingerprint
│   ├── livekit.ts           # LiveKit token mint, room ensure, kick
│   ├── scoring.ts           # Telemetry → score event detection
│   ├── hullcamStore.ts      # In-memory latest-frame-per-camera store
│   ├── hullcamCompress.ts   # Lazy sharp re-encode (mozjpeg + WebP) cached on the frame
│   ├── craftThumbnailStore.ts # Validated saved craft PNGs; bounded in-memory store
│   ├── worldInventory.ts    # Per-session vessel/runway/airfield catalog
│   └── worldMaps.ts         # Static map layers (basemap, navaids)
├── tower/                   # Pure tower rules — see TOWER_LOGIC.md
│   ├── afterTelemetry.ts    # Post-telemetry hooks (violations, sequencing, …)
│   ├── approachQueue.ts
│   ├── separation.ts
│   ├── flightEdges.ts
│   ├── phaseTimeline.ts
│   ├── runwayState.ts
│   ├── landingQuality.ts
│   ├── violations.ts
│   ├── radioState.ts        # Also called from repository.setTelemetry
│   └── telemetryReplyPayload.ts
└── types/
    └── express.d.ts         # `req.auth` augmentation
```

Tower derivation rules (thresholds, flows, implemented vs planned) are documented
in [`TOWER_LOGIC.md`](../../TOWER_LOGIC.md). Mutation-tested modules: `npm run test:mutation`
from `KSCTowerNetwork-dev/`.

# Bootstrap

`index.ts` calls `buildHttpApp()` in `httpApp.ts`, which does, in order:

1. (`config/env.ts`, at import) Loads `.env` and (in non-prod) `.env.development` via `dotenv`, except in test mode or Node test-runner children. `npm test` preloads `backend/test/setup.cjs` for isolated in-memory fixtures and clears LiveKit credentials before imports.
2. Configures `pino-http` with the silence list from `httpRequestLogSilence.ts`
   so high-frequency polls (telemetry, hullcam) don't drown the log.
3. Helmet + CORS. CORS is **explicit allowlist**:
   - `CORS_ORIGINS=https://tower.example.com,https://other.example.com`.
   - Empty `CORS_ORIGINS` in dev allows any `http(s)` `localhost` / `127.0.0.1` / `[::1]` origin on any port.
   - In production `CORS_ORIGINS` is required; empty or `*` refuses to start.
   - The `*` wildcard (dev only) disables credentialed CORS automatically.
4. Body parsers (per-route, see `httpApp.ts`):
   - Global JSON parser: `1 mb` limit. Tight on purpose so chat / auth /
     telemetry can't be flooded with megabyte payloads.
   - Heavy JSON routes (`/v1/world-inventory/*` ≤ 4 MB,
     `/v1/world-maps/*` ≤ 72 MB) skip the global parser and mount their own
     bigger ones — keep the `HEAVY_JSON_ROUTE_PREFIXES` list in `httpApp.ts`
     in sync if you add another such route.
   - HullCam (`POST /v1/hullcam/*`) uses `express.raw({ type: "image/jpeg",
     limit: 192 KB })` — see [HullCam pipeline](hullcam-transport-and-limits.md#hullcam-pipeline) below.
5. Mounts `apiRouter` at `/v1`.
6. `await initDbSchema()` when MariaDB is reachable.
7. `app.listen(env.PORT)` — the same Node process also runs optional
   local-development **UDP** ingest (`live/udpWorker.ts`, disabled by default),
   **WebSocket** live push (`live/wsTransport.ts`), and
   (unless `PILOT_IDLE_CLOSE_SECONDS=0`) a **`pilotIdleSessionSweep`** timer that
   soft-closes tower sessions when `lastTelemetryAt` is older than that threshold
   (same outcome as lobby **Close**; skips `dev-shared`, `ksc-radio-*`,
   `KSC-TOWER-*`, and sessions that never received telemetry). Tunables:
   [settings-reference → Telemetry](../../reference/settings-reference/backend-env.md#telemetry).
   `SIGINT`/`SIGTERM` clear the sweep, live transports, and HTTP server.
