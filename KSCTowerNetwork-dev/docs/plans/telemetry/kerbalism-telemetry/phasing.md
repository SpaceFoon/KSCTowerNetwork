# Phasing

## Phase 1 - Alert event scaffolding (shared)

If [COMMS_SAFETY_PLAN.md](../../voice/COMMS_SAFETY_PLAN.md) Phase 1 hasn't shipped: build `alerts.ts`, the four endpoints, SSE stream, `AlertsBanner`, `useAlertsStream()`. Otherwise skip — already done.

Exit: dev `POST /v1/dev/alerts/inject` renders on every connected tower client within 1 s.

## Phase 2 - Stock burn-down (no Kerbalism)

- `fuelSecondsRemaining` + `ecSecondsRemaining` on telemetry.
- Backend type + zod.
- Two rows on the Pilot telemetry card + marker modal.
- Color thresholds (amber < 60 s, red < 15 s).

Exit: a flight with depleting fuel shows a live countdown next to the Mass row that ticks down each telemetry frame.

## Phase 3 - Kerbalism failure events + namespace migration

- Move `radiation` under `kerbalism.radiation`; keep legacy fields for one release.
- Reflection probe for `OnPartFailure` (subscribe in flight scene).
- `POST /v1/telemetry/:sessionId/kerbalism-failure` endpoint.
- Failure-source alert ceremony (squawk 7700, strip freeze, 60 s recording, dedupe).
- Wrench-icon styling on AlertsBanner.
- "STAND DOWN" pilot button on [TowerRadioGui.cs](../../../../PluginSrc/TowerRadioGui.cs).

Exit: in a Kerbalism save, force a part failure; within 2 s the tower sees a critical wrench banner, squawk reads 7700, strip is frozen, the next 60 s of voice on the session frequency are captured.

## Phase 4 - Life support / per-crew dose / storm window (SHIPPED — brought forward onto Tower Desk)

> Originally deferred until [mission-ops-seats](../../positions/mission-ops-seats/README.md). Pulled forward at controller request — the "days left on food/water/O2" answer is too useful to wait on the CapCom seat.

Shipped:

- Reflection probes for `Kerbalism.API.ResourceAmount` / `ResourceRate` covering Food, Water, Oxygen, Nitrogen, Atmosphere, WasteAtmosphere, CarbonDioxide. Empties filtered out per-vessel.
- Per-resource `secondsRemaining` + `daysRemaining` computed from net rate; `daysRemaining` uses the home body's rotation period so RSS / Kerbin / GPP all read correctly.
- Per-kerbal Kerbalism `doseRad` array via `Radiation(ProtoCrewMember)` overload (defensive — empty when the build doesn't expose it).
- Storm-window probe (`StormIncoming` + optional `StormDuration`).
- Stock crew expansion (`crewStats[]`: trait, level, courage, stupidity, veteran/badass) published unconditionally so the crew detail also works on stock saves.
- UI: per-resource rows + per-kerbal expansion + storm row on [TowerDesk.tsx](../../../../web/src/pages/TowerDesk.tsx) Pilot card and the [KerbinTowerMap.tsx](../../../../web/src/components/KerbinTowerMap.tsx) marker modal.

Deferred to a later phase (still aligned with the CapCom seat in [mission-ops-seats](../../positions/mission-ops-seats/README.md)):

- Habitat pressure / breathable / CO₂ ppm — Kerbalism doesn't expose a stable static API surface for these and the controller's "days left" ask is satisfied by the per-resource burn-down.
- Per-crew stress / `KerbalismLifeSupportPublish` opt-out / `KERBALISM_LIFESUPPORT_ENABLED` gate — all dropped now that the bundle is unconditional.

Exit (met): in a Kerbalism save with a crewed vessel, the Pilot telemetry card shows live Food / Water / O₂ / N₂ / Atmosphere rows with `Xd Yh Zm` countdowns and the Crew row expands per-kerbal with trait, level, and Kerbalism dose.
