# 4. Backend: alerts.ts (shared with COMMS_SAFETY) + failure receive endpoint

Build `backend/src/services/alerts.ts` per [COMMS_SAFETY_PLAN.md](../../voice/COMMS_SAFETY_PLAN.md) §1 (single shape, Redis sorted set, four endpoints, SSE stream). This plan ships it if COMMS_SAFETY hasn't.

New endpoint owned by this plan:

- `POST /v1/telemetry/:sessionId/kerbalism-failure` (plugin-only auth via `TowerApiAuth.ApplyBearer`). Body validated with zod:

```ts
const failureSchema = z.object({
  kind: z.string().min(1).max(40),
  partTitle: z.string().max(200).optional(),
  description: z.string().max(500).optional(),
  flightTimeSec: z.number().nonnegative().optional(),
  atRadarAlt: z.number().optional(),
  atSurfaceSpeed: z.number().optional(),
  crewOnBoard: z.number().int().min(0).max(64).optional()
});
```

Side effects per failure (matches Mayday ceremony in [COMMS_SAFETY_PLAN.md](../../voice/COMMS_SAFETY_PLAN.md) §3):

1. Write `AlertEvent { severity: "critical", source: "kerbalism-failure", sessionId, payload, createdAtMs }`.
2. Force squawk to 7700 via the same path as Mayday (idempotent — already 7700 → no-op).
3. Freeze the strip (`session.frozen = true`).
4. Trigger 60 s voice recording on the session frequency.
5. Append a critical timeline entry.
6. Idempotent dedupe key: `(sessionId, kind, partTitle)` within a 30-second window. Prevents a part failing repeatedly during plasma blackout from spamming six alerts.

Pilot can resolve the alert in-game via a "STAND DOWN" button on [TowerRadioGui.cs](../../../../PluginSrc/TowerRadioGui.cs) (same control as the existing Mayday confirm pattern, just inverted). Tower can resolve from the AlertsBanner.

# 5. Plugin + backend: life-support / per-crew dose / storm window (Phase 4 — brought forward)

> **Status update:** Phase 4 was originally deferred until [mission-ops-seats](../../positions/mission-ops-seats/README.md) (CapCom seat) shipped. Brought forward at controller request: "Kerbalism telemetry should include food, atmo, water, O2, nitrogen — or at least the days left." The fields now publish unconditionally when Kerbalism is detected (the `KERBALISM_LIFESUPPORT_ENABLED` env-flag gate is dropped) and render directly on the existing Tower Desk pilot card + map-marker modal. CapCom seat will inherit the same wire shape when it lands; no second migration needed.

Reflection-probed under the `kerbalism` namespace alongside radiation. Each sub-block is independently optional — an old Kerbalism build without `StormIncoming` still publishes `lifeSupport` and `crew`. Field set:

```jsonc
// Top-level (alongside radiation/radiationAvailable, kept for one release of back-compat):
"kerbalismAvailable": true,
"kerbalism": {
  "lifeSupport": {
    // One entry per Kerbalism life-support resource the vessel actually carries (the plugin
    // filters empties so a stock-fuel-only craft isn't bloated). `secondsRemaining` /
    // `daysRemaining` are null when net production is non-negative — there's no
    // "remaining" to predict. Days are in **home-body days** (Kerbin = 6 h, RSS Earth = 24 h)
    // so the controller's reading matches what KSP shows the player.
    "food":            { "amount": 240.0, "max": 600.0, "ratePerSec": -0.0028, "secondsRemaining": 86400, "daysRemaining": 4.0 },
    "water":           { "amount": 90.0,  "max": 240.0, "ratePerSec": -0.0021, "secondsRemaining": 43200, "daysRemaining": 2.0 },
    "oxygen":          { "amount": 18.4,  "max": 60.0,  "ratePerSec": -0.0010, "secondsRemaining": 18420, "daysRemaining": 0.85 },
    "nitrogen":        { "amount": 12.0,  "max": 30.0,  "ratePerSec": 0,        "secondsRemaining": null,  "daysRemaining": null },
    "atmosphere":      { "amount": 101.3, "max": 101.3, "ratePerSec": 0,        "secondsRemaining": null,  "daysRemaining": null },
    "wasteAtmosphere": { "amount": 4.2,   "max": 50.0,  "ratePerSec": 0.0008,   "secondsRemaining": null,  "daysRemaining": null },
    "carbonDioxide":   { "amount": 0.48,  "max": 10.0,  "ratePerSec": 0.0003,   "secondsRemaining": null,  "daysRemaining": null }
  },
  "crew": [
    // Per-kerbal Kerbalism radiation dose. Empty when this Kerbalism build doesn't expose
    // the Radiation(ProtoCrewMember) overload — stock crew stats still surface via the
    // top-level `crewStats` array below.
    { "name": "Jebediah Kerman", "doseRad": 0.84 },
    { "name": "Bill Kerman",     "doseRad": 0.71 }
  ],
  "storm": {
    // Solar storm window for the vessel's current main body. `incoming=false` is published
    // in the calm; `durationSec` only when StormDuration is exposed by this Kerbalism build.
    "incoming": true,
    "durationSec": 14400
  }
},

// Top-level, parallel to crewNames — published regardless of Kerbalism so the crew expansion
// works on stock saves. Per-kerbal Kerbalism dose stays in `kerbalism.crew[]` so the two
// surfaces stay disjoint and either is independently usable.
"crewStats": [
  { "name": "Jebediah Kerman", "trait": "Pilot",     "type": "Crew", "experienceLevel": 5, "experience": 32.0, "courage": 0.50, "stupidity": 0.85, "isVeteran": true,  "isBadass": true  },
  { "name": "Bill Kerman",     "trait": "Engineer",  "type": "Crew", "experienceLevel": 4, "experience": 18.5, "courage": 0.30, "stupidity": 0.10, "isVeteran": true,  "isBadass": false }
]
```

> **Habitat block deferred.** Pressure / breathable / CO₂ ppm are not in this bring-forward — Kerbalism doesn't expose a stable static API for habitat reads, and the controller's "days left" ask is satisfied by the per-resource burn-down. Add when the CapCom seat in [mission-ops-seats](../../positions/mission-ops-seats/README.md) demands it.

UI surface: rendered directly on the Pilot telemetry card in [TowerDesk.tsx](../../../../web/src/pages/TowerDesk.tsx) + the marker modal in [KerbinTowerMap.tsx](../../../../web/src/components/KerbinTowerMap.tsx). One row per LS resource (`Food: 4 d · 240 / 600`), per-kerbal expansion under the Crew row (`Jebediah Kerman · Pilot L5 · C50 S85 · 0.84 rad/s`), and a `Storm: INCOMING · …` row when one is inbound. Future CapCom desk in [mission-ops-seats](../../positions/mission-ops-seats/README.md) inherits the same wire shape — second consumer, no second migration.
