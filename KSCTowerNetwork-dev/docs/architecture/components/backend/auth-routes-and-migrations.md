# Authentication middleware

`middleware/auth.ts` exports the four helpers used by every protected route:

| Middleware | Behavior |
|---|---|
| `loadIpBan` | Checks IP against ban table. Mounted globally before any auth. |
| `requireAuth` | Verifies bearer; sets `req.auth = { userId, tokenType, ip, displayName?, email? }`. Falls back through dev-open / dev-bearer / Clerk in that order. |
| `requireRole(min)` | 403 if `effectiveRole(req) < min`. |
| `requireCapability(cap)` | 403 if `cap` not in `capabilitiesFor(role)`. |

**Token type → identity mapping** is in [AUTH_AND_ROLES.md](../../reference/AUTH_AND_ROLES.md).

# Routes

`routes/api.ts` is intentionally one file (~58 KB). Reasons:

- Easier to scan the full surface in one pass.
- Easier to enforce that every route has `requireAuth` (or an explicit
  comment for the few that don't, e.g. `/health`, `/auth/login`).
- Avoids a folder of tiny routers each with their own middleware boilerplate.

When you add a route:

1. Define a Zod schema near the top of the file (or beside the handler if
   only used once).
2. Pick the right gate: `requireAuth` + (one of) `requireRole` /
   `requireCapability`.
3. Touch `repository.ts`, not `db.ts`/`redis.ts` directly.
4. If you change the request/response shape, update
   [API_REFERENCE.md](../../reference/API_REFERENCE.md).

# Logging

- Pino + pino-http. JSON in prod, pretty in dev.
- `httpRequestLogSilence.ts` mutes:
  - `POST /v1/telemetry/*`
  - `POST /v1/hullcam/*/snapshot.jpg`
  - `GET /v1/hullcam/*/snapshot.jpg`
  - `GET /v1/session/*/messages` and similar polling reads.
  Otherwise these would be most of the log volume.
- Errors always log full stack. Don't `console.log`; use `logger.error`.

# Adding a migration

`lib/db.ts` has a single `runMigrations()` function with sequential numbered
migrations:

```ts
async function runMigrations() {
  await migrate(1, "create users table",      "CREATE TABLE IF NOT EXISTS …");
  await migrate(2, "create sessions table",   "…");
  // …
}
```

Append-only. Never reuse a number. Never alter a previously applied SQL —
write a new migration that does the alter.

# Telemetry-driven adaptive intervals

`POST /v1/telemetry/{sessionId}` returns a `nextTelemetrySeconds`. The
plugin obeys it. Backend logic (in `routes/api.ts`):

- Default: `TELEMETRY_DEFAULT_SECONDS` (5).
- Within `TELEMETRY_CLOSE_AGL_M` (15 km AGL) or moving fast on the runway:
  `TELEMETRY_CLOSE_SECONDS` (1).

Tweak via env when running on slow links.

# Craft thumbnails

`POST /v1/craft-thumbnail/:sessionId` accepts a pilot-only `image/png` body
(maximum 256 KiB) with URL-encoded `x-craft-name`. The session must be open
and the name must match current telemetry. Sharp decodes with a four-million
pixel limit, bounds the image to 960 by 540 without upscaling, preserves
transparency, and refuses normalized PNGs over 256 KiB. The craft name is
checked again after decoding in case the pilot switched craft. The existing
heavy-publish limiter applies.

`GET /v1/craft-thumbnail/:sessionId?craftName=...` permits controllers to read
radar craft photos; pilots/spectators need session membership. Banned users
are rejected. The requested, stored and active telemetry names must match.
Closed sessions and missing/expired images return 404. Success returns PNG
with `Cache-Control: private, no-store`. No arbitrary image URL or local
filesystem path is accepted. Storage is process-local, capped at 128 sessions
(32 MiB of PNG bytes), with five-minute expiration and oldest-entry eviction.
The plugin's minute refresh restores images after backend restarts.
