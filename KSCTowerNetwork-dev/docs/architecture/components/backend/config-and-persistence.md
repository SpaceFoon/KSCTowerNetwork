# Environment

See [settings-reference](../../reference/settings-reference/README.md) for the exhaustive list.
Production guards in `env.ts` will refuse to start when:

- `APP_JWT_SECRET` is still the dev default.
- `DEV_OPEN_AUTH=true`.
- `DEV_BEARER_SECRET` is set.
- `DEV_VOICE_IDENTITY_HEADER` is set.
- `DEV_DEFAULT_WEB_USER=true`.
- `DEV_IN_MEMORY=true`.

These guards exist because each one was a real production foot-gun at some
point in the project. Don't remove them.

# Persistence

`services/store.ts` picks one of three backends at boot:

| Mode | Selector | Use |
|---|---|---|
| **MariaDB + Redis** | DB reachable, `DEV_IN_MEMORY=false`. | Production. Redis is used for ephemeral state (queues, cache); MariaDB for sessions/users/messages/bans. |
| **MariaDB only** | DB reachable, no Redis. | Smaller deployments. Repository falls back to in-process for queues. |
| **In-memory** | `DEV_IN_MEMORY=true`, or DB unreachable in dev. | Local dev. State lost on restart. |

Schema lives in `lib/db.ts` `runMigrations()` — additive only, never drops.
Idempotent: safe to re-run on every boot.

# `services/repository.ts`

The single largest file in the backend (~66 KB). All persistence reads/writes
go through it. **Don't add new persistence code anywhere else** — keep the
"backend swappable" property by funneling everything here.

Domain entities:

- `SessionRecord` — one ATC call/session. Fields include `id`, `pilotUserId`,
  `controllerUserId`, `craftName`, `squawk`, `callsign`, `status`, etc.
- `UserAccess` — `{ role, capabilities, isMuted, muteExpiresAt? }`.
- `MessageRecord` — discriminated by scope: `lobby`, `session`, `dm`.
- `BanRecord` — `{ userId, kind: 'ban'|'mute'|'ip', expiresAt?, reason? }`.

Key invariants enforced here:

- **Owner immunity**: `OWNER_USER_ID` cannot be banned, muted, or demoted.
  `isOwnerImmuneId()` is the single source of truth.
- **Role rank**: `ROLE_RANK` and `roleAtLeast()` are always used for
  comparisons — never compare roles by string equality outside this file.
- **Capabilities are derived from role**, not stored per-user:
  `capabilitiesFor(role)`. To grant a one-off cap, mint a different role.

# `services/livekit.ts`

- `isLiveKitConfigured()` checks `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`,
  and a non-placeholder `LIVEKIT_WS_URL`/`LIVEKIT_URL`.
- `ensureLiveKitRoom(name)` creates the room idempotently via the LiveKit
  Server SDK so participants don't race to create on first join.
- `issueLiveKitToken({ room, identity, name, canPublish })` mints a JWT.
  - The voice bridge identity (`LIVEKIT_BRIDGE_IDENTITIES`, default
    `ksp_bridge`) gets `canPublish=false` (subscribe-only) and a clean
    display name (`LIVEKIT_BRIDGE_DISPLAY_NAME`).
  - Web tower/pilot get full publish.
- `revokePublishForIdentity` and `kickIdentityFromAllRooms` are mod
  operations.
