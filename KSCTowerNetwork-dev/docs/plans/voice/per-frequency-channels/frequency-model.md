# Frequency model

## Default frequency set (KSC, v1)

Configured in a new backend file `backend/data/frequencies.json` or env-bound via `FREQUENCIES_JSON`. Each entry carries **two human-facing names** plus the canonical id:

- `id` — internal canonical slug, world-scoped (e.g. `stock/ksc-tower`). Never shown to users; what every other backend resource keys on.
- `shortName` — short English handle a human would say in chat (e.g. `stock2`, `RSS-twr`, `guard`). Case-insensitive, unique within a world. This is what shows up in compact UI chips and what a controller would type in a casual chat shorthand like "go stock2".
- `navCode` — the numeric tune code a pilot enters into the in-game nav computer / radio panel, and the token a controller broadcasts in the text channel to retune them (see section 6 for the chat-number-as-tune wiring). Globally unique across worlds *and* across the per-world frequency tables — the in-game radio is a dumb numeric keypad and must not require world disambiguation.
- `display` — long descriptive label (e.g. "Stock KSC Tower"). Shown in tooltips, full panels, audit logs.
- `mhz` — cosmetic notional MHz string (e.g. `118.5`). Pure flavor; no logic keys on it. Optional.

v1 ships with (one stock world + one RSS world shown to illustrate the cross-world numeric uniqueness; the catalog grows per world):

| ID | shortName | navCode | Display | MHz | Purpose | Default role access |
|----|-----------|---------|---------|-----|---------|---------------------|
| `stock/ksc-ground`   | `stock1`   | `217` | Stock KSC Ground   | 121.7  | Taxi / pushback / ramp | controller_ground+, all pilots |
| `stock/ksc-tower`    | `stock2`   | `185` | Stock KSC Tower    | 118.5  | Active runway / pattern | controller+, all pilots |
| `stock/ksc-approach` | `stock3`   | `191` | Stock KSC Approach | 119.1  | Inbound / vectoring | controller+, all pilots |
| `stock/ksc-ctaf`     | `stock-c`  | `228` | Stock KSC CTAF     | 122.8  | Self-announce when no controller online | all (pilots can talk uncontrolled) |
| `stock/atis-ksc`     | `stock-a`  | `196` | Stock ATIS KKSC    | 119.65 | Continuous ATIS broadcast | listen only for everyone except the ATIS bot |
| `rss/ksc-ground`     | `RSS1`     | `317` | RSS KSC Ground     | 121.9  | Taxi / pushback / ramp | controller_ground+, all pilots |
| `rss/ksc-tower`      | `RSS2`     | `267` | RSS KSC Tower      | 126.7  | Active runway / pattern | controller+, all pilots |
| `rss/ksc-approach`   | `RSS3`     | `285` | RSS KSC Approach   | 128.55 | Inbound / vectoring | controller+, all pilots |
| `rss/ksc-ctaf`       | `RSS-c`    | `328` | RSS KSC CTAF       | 132.8  | Self-announce when no controller online | all |
| `rss/atis-ksc`       | `RSS-a`    | `292` | RSS ATIS KKSC      | 129.2  | Continuous ATIS broadcast | listen only |
| *(world-agnostic)* `guard` | `guard` | `121` | Guard | 121.5 | Emergency / crosstalk | all (talk + monitor by default) |

Schema (one entry):

```json
{
  "id": "stock/ksc-tower",
  "worldId": "stock",
  "airportId": "ksc",
  "shortName": "stock2",
  "navCode": "185",
  "display": "Stock KSC Tower",
  "mhz": "118.5",
  "purpose": "Active runway / pattern",
  "talkRoles": ["pilot", "controller", "mod", "supermod", "owner"],
  "monitorRoles": ["pilot", "controller", "mod", "supermod", "owner", "guest"],
  "atisLoop": false
}
```

Validation rules enforced at config load time in `frequencies.ts`:

- `id` matches `^[a-z0-9-]+(/[a-z0-9-]+)?$`. The world-agnostic frequencies (`guard`) have no slash; world-scoped ones must be `{worldId}/{slug}`.
- `shortName` matches `^[A-Za-z][A-Za-z0-9-]{0,7}$` (1–8 chars, ASCII, leading letter). Case-insensitive uniqueness checked **per world** (including world-agnostic entries treated as a virtual `*` world).
- `navCode` matches `^[0-9]{3,4}$` (3- or 4-digit numeric). **Global uniqueness across the entire frequencies.json** — `stock2` and `RSS2` cannot share a code. Codes `7700`, `7600`, `7500`, `1200` are reserved (squawk codes from [IDENTITY_PLAN.md](../../features/IDENTITY_PLAN.md), see 2.3) and rejected at load.
- Bad config aborts boot with a loud error listing every collision; the fallback minimal `[ksc-tower, guard]` set still satisfies these rules.

Two free helpers on the loaded registry:

- `lookupByNavCode(code: string): Frequency | null` — primary entry point for the chat-number tune path (section 6) and the in-game radio keypad.
- `lookupByShortName(world: string, name: string): Frequency | null` — for chat shorthand and admin tooling. Falls back to world-agnostic if no per-world match.

## Persistent vs ephemeral rooms

Two kinds of LiveKit rooms coexist after this change:

- **Frequency rooms** (new, persistent): one per entry in the frequency table, named `freq-{id}` (e.g. `freq-ksc-tower`). Created lazily on first listener. Live indefinitely.
- **Session rooms** (existing, ephemeral): `tower-${sessionId}`, one per session, used as private mission sidebars / CapCom (catalog 4.6). Unchanged.

A user is typically in 1-3 frequency rooms (one primary + 1-2 monitors) and at most one session room.

## Talk vs monitor semantics

LiveKit doesn't model "monitor only" directly, but it does model `canPublish` per room.

- **Primary**: token grant has `canPublish: true, canSubscribe: true` for that room.
- **Monitor**: token grant has `canPublish: false, canSubscribe: true` for that room.
- **Off**: not granted, client doesn't join that room.

A user can have at most one primary at any time. Switching primary requires re-issuing the token (cheap).
