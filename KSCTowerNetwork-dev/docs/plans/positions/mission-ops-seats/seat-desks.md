# 6. CapCom: per-mission dynamic positions

CapCom positions don't exist in `positions.json`. They're created on demand:

- Trigger: any crewed vessel becomes "active" (telemetry frame with `crewCurrent > 0` AND `situation` is `ORBITING / SUB_ORBITAL / ESCAPING`).
- Server creates a position record `capcom-mission-{vesselId}` with `frequencyId: "freq-cc-{vesselId}"` (LiveKit subroom name), `stripFilter: "vessel:{vesselId}"`, `requiredScope: "capcom"`, `kind: "mission-dynamic"`.
- A user with `capcom` scope sees these in the "+ Add position…" popover, filtered by world.
- Auto-archived 5 minutes after the vessel lands AND the position is unclaimed.

CapCom desk (Component 7c) shows MET clock, life-support countdowns from [kerbalism-telemetry](../../telemetry/kerbalism-telemetry/README.md) Phase 4, crew dose chips, storm window, plus the existing chat + voice subroom.

# 7. Seat-specific desks (UI variants)

[GROUND_SEAT_PLAN.md](../GROUND_SEAT_PLAN.md) §6 introduced "TowerDesk scope variant." Same pattern, three more variants. Each variant shares the existing TowerDesk chrome (map, telemetry table, comms card, chat) but swaps the workflow column.

## 7a. Range Safety Desk (`scope = range-safety`)

Workflow column:

- **Trajectory tape** — vertical-speed + AoA + altitude trend over the last 60 s (data already in telemetry frames).
- **Downrange distance** to KSC + ground track polyline on the map.
- **Downrange exclusion zones** — server-stored polygon set per `(worldId, airportId)`; RSO can edit. Renders as red-hatched polygons on the map.
- **HOLD button** — pushes a hold-countdown command (existing `TowerCountdownState.cs` plumbing) to the active session. Sub-button: SCRUB (publishes a 0-length countdown, clears the HUD).
- **ABORT button** — bright red, requires confirm-tap (3 s hold). Issues an `AlertEvent { severity: "critical", source: "rso-abort", payload: { issuedByUserId, reason } }` AND publishes a LiveKit data message `{ type: "rso-abort" }` that the plugin can render as a HUD banner. Does NOT auto-fire `ActionGroup.Abort` (non-goal); the pilot decides.
- **Phase-of-flight chip**: PRE-LAUNCH / LIFTOFF / MAX-Q / STAGE-SEP / ORBIT-INSERTION / SAFE-ABORT-WINDOW / ZONE-OF-EXCLUSION. Derived server-side from telemetry (altitude + vertical speed bands).

## 7b. Recovery Desk (`scope = recovery`)

Triggered by a vessel hitting `situation: SPLASHED` or `situation: LANDED` post-flight. Workflow column:

- **Splashdown chip** — coords, biome, sea state (sea state is a stub: hardcoded "Calm" for now, hooks for Kerbalism/MAS later).
- **Drift estimate** — last-known surface velocity carried forward at a configurable decay (default 50% per minute). Renders as an arrow on the map plus a 95% probability ellipse that grows with elapsed minutes since splashdown.
- **Recovery state chip**: SPLASHED / DRIFTING / RECOVERED / LOST.
- **Mark recovered** button — writes `recovery_state = RECOVERED`, alerts resolved, vessel removed from drift display.
- **SAR coordination chat** — separate conversation pinned to the recovery position; auto-includes splashdown coords + crew manifest as the first message.

## 7c. CapCom Desk (`scope = capcom`, mission-dynamic position)

- **MET clock** — driven by `universalTime` field; format MM:DD:HH:MM:SS from mission start.
- **Crew manifest** — names + (when [kerbalism-telemetry](../../telemetry/kerbalism-telemetry/README.md) Phase 4 ships) per-crew dose + stress chips.
- **Life support strip** — O2 / H2O / food / EC seconds remaining as horizontal bars; amber under 1 hour, red under 5 minutes.
- **Habitat readout** — pressure + breathable + CO2 ppm.
- **Storm warning panel** — visible only when `kerbalism.storm.incoming === true`. Shows ETA + expected duration as a countdown.
- **Annotation log** — CapCom posts timestamped entries (e.g. "Burn complete, 142 m/s residual") that go into the timeline (REAL_TOWER_ROADMAP §7) and into the CapCom subroom chat.
- **Subroom voice** — private LiveKit room with the pilot. Other concurrent positions held by this user are still RX-monitored on their respective rooms.
