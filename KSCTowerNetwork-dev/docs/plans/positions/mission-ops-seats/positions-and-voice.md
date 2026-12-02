# 1. Scope vocabulary expansion

Extend the `ControllerScope` union from [GROUND_SEAT_PLAN.md](../GROUND_SEAT_PLAN.md):

```ts
type ControllerScope =
  | "all"            // wildcard, default for legacy users
  | "tower"
  | "ground"
  | "approach"       // reserved for catalog 4.2
  | "range-safety"
  | "recovery"
  | "capcom";
```

Admin user editor in [AdminDesk.tsx](../../../../web/src/pages/AdminDesk.tsx) gets multi-select chips for the new scopes. Existing `all`-scope controllers transparently get the new seats (back-compat).

# 2. Position registry expansion

Extend `backend/data/positions.json` (from [HANDOFF_PLAN.md](../HANDOFF_PLAN.md)):

```jsonc
[
  { "id": "tower-ksc",     "displayName": "KSC Tower",    "frequencyId": "freq-twr-ksc",    "stripFilter": "air-domain",       "requiredScope": "tower",        "kind": "airport-fixed" },
  { "id": "ground-ksc",    "displayName": "KSC Ground",   "frequencyId": "freq-gnd-ksc",    "stripFilter": "ground-domain",    "requiredScope": "ground",       "kind": "airport-fixed" },
  { "id": "rso-ksc",       "displayName": "KSC Range",    "frequencyId": "freq-rng-ksc",    "stripFilter": "rocket-ascent",    "requiredScope": "range-safety", "kind": "airport-fixed" },
  { "id": "recovery-ksc",  "displayName": "KSC Recovery", "frequencyId": "freq-rec-ksc",    "stripFilter": "post-splashdown",  "requiredScope": "recovery",     "kind": "airport-fixed" }
]
```

CapCom positions are *not* in this static file — they're created dynamically per crewed mission (Component 6).

New `kind` field distinguishes airport-fixed positions (one per `(worldId, airportId)`) from `mission-dynamic` (one per active crewed vessel). Defaults to `airport-fixed` for back-compat.

# 3. Concurrent-positions runtime model

The single biggest change to [HANDOFF_PLAN.md](../HANDOFF_PLAN.md): a user can hold N positions instead of 1.

**Server side** (backend/src/services/positions.ts from HANDOFF_PLAN):

- Position ownership state stays per-position-id (Redis key: `position:{positionId}:owner` → userId). No change to ownership exclusivity.
- New per-user "held positions" set (Redis: `user:{userId}:positions` → set of positionIds). Maintained as a side effect of claim/release; used for fan-out queries ("list every position this user owns").
- New per-user "active TX position" key (Redis: `user:{userId}:activeTx` → positionId). Defaults to the most recently claimed position. Updated by an explicit endpoint.

New endpoints:

- `POST /v1/tower/positions/:id/claim` — already exists (HANDOFF_PLAN). Now appends to the user's held set instead of replacing it. Enforces `controllerScopes` includes the position's `requiredScope` (or `all`). Caps at `MAX_CONCURRENT_POSITIONS_PER_USER` (default 4).
- `POST /v1/tower/positions/:id/release` — already exists. Removes from the held set. If released position was the active TX, server auto-promotes the most recently claimed remaining position; if none, active TX clears.
- `POST /v1/tower/positions/:id/activate-tx` — new. Sets active TX position. Must be in the user's held set. Side effect: voice service rebinds the LiveKit primary track to the new frequency (sub-second per PER_FREQUENCY_CHANNELS_PLAN target).
- `GET /v1/tower/positions/me` — returns the user's full held-positions list, the active TX, the union of write scopes, the union of strip filters, and the union of monitored frequencies.

# 4. Voice routing for concurrent positions

[per-frequency-channels](../../voice/per-frequency-channels/README.md) already designed multi-room grants ("one primary, N monitors"). Concurrent positions is "primary = frequency of the active TX position; monitors = frequencies of all other held positions."

LiveKit token issuance (`issueLiveKitToken`):

- For each held position, grant subscribe + publish on its frequency room.
- Server-side metadata channel emits a `tx-position-changed` data message when active TX flips, so the web client knows which room is currently the publish target. Web flips a single boolean per room (`canPublish`).
- The plugin radio panel honors a single PTT but keys publish only into the active TX room.

Edge cases:

- **Cross-frequency emergency overhear.** A held but non-active monitor frequency carrying a Mayday plays at +6 dB and visually marks the chip red on the PositionBar. Click to switch active TX, the PTT is now over there.
- **Held positions with the same frequency.** Position registry MUST have unique `frequencyId` per held set, OR the dedupe collapses to one room grant. (Currently no collision in the static registry; CapCom subrooms are per-mission so unique.)
