# Kerbalism Telemetry + Resource Burn-down - Plan

> **World scoping:** Kerbalism / stock-derived telemetry is per-vessel (and therefore per-session, which is `(worldId, airportId)`-scoped per [WORLD_AND_TIME_MODEL.md](../../../architecture/WORLD_AND_TIME_MODEL.md)). Failure-event alerts inherit the world stamping rules from [COMMS_SAFETY_PLAN.md](../../voice/COMMS_SAFETY_PLAN.md): server-time `createdAtMs`, plus the subject's `worldId` + `airportId` so cross-world controllers can decide whether to act. Storm-window timestamps are in-game UT for human display, server-time for ordering.

## Purpose

Two related telemetry expansions, shipped as one feature pack so they share the reflection probe + alert plumbing:

- **Resource burn-down (catalog 2.4 generalization)** - stock-derived `fuelSecondsRemaining` and `ecSecondsRemaining` on every telemetry frame. Tower can request "POB / fuel / EC" and get a real number, not a vibe. Pure stock, no Kerbalism dependency, ships first.
- **Kerbalism telemetry expansion** - reflection-probed Kerbalism fields (failures, life support, habitat, crew health, storm windows) bundled under a `kerbalism: { ... }` namespace. Failure events specifically auto-arm the MAYDAY flow from [COMMS_SAFETY_PLAN.md](../../voice/COMMS_SAFETY_PLAN.md) without the pilot pressing a button.

Lifted from [ROLEPLAY_FEATURES_CATALOG.md](../../ROLEPLAY_FEATURES_CATALOG.md) section 2.4 (POB / fuel / EC) and the deferred Kerbalism bullets at the top of section 4 (collected here so there's one place to look).

---

## Design intent

- **Stock first, Kerbalism second.** EC / fuel seconds are derived from stock `Vessel.GetConnectedResourceTotals` and don't need Kerbalism. They ship in Phase 2 and stand alone. Kerbalism fields are gated behind a single `kerbalismAvailable` capability flag and an opt-in reflection probe that mirrors the existing radiation probe in [TowerTelemetryPublisher.cs](../../../../PluginSrc/TowerTelemetryPublisher.cs) (line 456).
- **One namespace, not field sprawl.** Move `radiation` / `radiationAvailable` into `kerbalism: { radiation, … }` so the wire shape doesn't grow a sibling boolean per Kerbalism field. `kerbalismAvailable` is the single top-level capability flag. Cross-coordinated with `TowerWorldInventory.cs` so the tower can show "Pilot has Kerbalism" without waiting for the first frame.
- **~~Don't publish what nobody renders.~~** *Reversed at controller request.* Life-support / per-crew dose / storm fields now publish whenever Kerbalism is detected and render directly on the existing Tower Desk Pilot card + map-marker modal. The `KERBALISM_LIFESUPPORT_ENABLED` env-flag gate is dropped. CapCom / Recovery / RangeSafety panels in [mission-ops-seats](../../positions/mission-ops-seats/README.md) inherit the same wire shape as a second consumer.
- **Failures are the loudest signal Kerbalism produces; treat them like Mayday.** A part failure on the active vessel is a critical alert: the tower controller is informed, the strip is frozen, the squawk auto-sets to 7700, and the next 60 s of voice records. Same alert ceremony as a manual Mayday in [COMMS_SAFETY_PLAN.md](../../voice/COMMS_SAFETY_PLAN.md) §3, just with `source: "kerbalism-failure"` and a richer payload.
- **alerts.ts is shared infrastructure.** Whichever of this plan or [COMMS_SAFETY_PLAN.md](../../voice/COMMS_SAFETY_PLAN.md) ships first builds `backend/src/services/alerts.ts`; the second one inherits it. This plan assumes alerts.ts exists by Phase 3 — Phase 1 builds it if COMMS_SAFETY hasn't already.
- **Reflection probes never crash the telemetry loop.** Every Kerbalism call is wrapped per the existing radiation pattern: per-frame failures swallow silently; one-time probe failures log once and disable the field. The radiation probe is the reference implementation; reuse `_kerbalismProbed` semantics.

Cross-references: [COMMS_SAFETY_PLAN.md](../../voice/COMMS_SAFETY_PLAN.md) (alerts.ts shape, MAYDAY ceremony), [IDENTITY_PLAN.md](../../features/IDENTITY_PLAN.md) (squawk 7700 path), [REAL_TOWER_ROADMAP.md](../../REAL_TOWER_ROADMAP.md) §8 (alert engine inherits this shape), [mission-ops-seats](../../positions/mission-ops-seats/README.md) (consumer for the deferred life-support fields), [TELEMETRY_AND_TOWER_TRACKING_PLAN.md](../TELEMETRY_AND_TOWER_TRACKING_PLAN.md), [ROLEPLAY_FEATURES_CATALOG.md](../../ROLEPLAY_FEATURES_CATALOG.md) §2.4.

---

## Non-goals

- **No Kerbalism dependency at compile time.** All access is reflection-cached, exactly like the existing radiation probe. The plugin must build and run without Kerbalism installed.
- **No part-failure repair UI on the tower.** Tower sees the alert, not a "fix it" button. Repair is a pilot/EVA action in-game.
- **No mission-time predictions.** EC / fuel "seconds remaining" is `current_amount / current_drain`, no integration over a planned profile. Burn rate of zero → field is `null`, not `Infinity`.
- **No Kerbalism storm forecasting beyond what its API exposes.** If `KERBALISM.API.StormIncoming(body)` returns a window, we publish it. We don't infer storms from solar flux.
- **No alternative life-support mods.** USI-LS, Snacks, TAC-LS are out of scope. Kerbalism only. (Cheap to add later — same reflection pattern, different namespace.)
