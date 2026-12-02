# Mission Ops Seats: Range Safety + Recovery + CapCom - Plan

> **World scoping:** Inherits position scoping from [HANDOFF_PLAN.md](../HANDOFF_PLAN.md) and frequency scoping from [per-frequency-channels](../../voice/per-frequency-channels/README.md), both `(worldId, airportId)`-keyed per [WORLD_AND_TIME_MODEL.md](../../../architecture/WORLD_AND_TIME_MODEL.md). Recovery splashdown coords + downrange polygons are world-scoped (drift estimates use the subject's `worldId` to look up sea-state assumptions). CapCom subrooms are per-mission, world-agnostic in shape but stamped with the host vessel's `worldId`. User-level `controllerScopes` remain world-agnostic.

## Purpose

Make catalog sections 4.4 (Range Safety Officer), 4.5 (Recovery / SAR coordinator), and 4.6 (CapCom) real, with one important twist: **a single tower controller can hold multiple positions simultaneously**, not just swap between them. This matches small-field reality where one human runs Tower + Ground + Approach as a "combined position."

Lifted from [ROLEPLAY_FEATURES_CATALOG.md](../../ROLEPLAY_FEATURES_CATALOG.md) sections 4.4 / 4.5 / 4.6, with a new constraint (concurrent positions) layered on top of the foundations from [GROUND_SEAT_PLAN.md](../GROUND_SEAT_PLAN.md), [HANDOFF_PLAN.md](../HANDOFF_PLAN.md), and [per-frequency-channels](../../voice/per-frequency-channels/README.md).

## Foundations already in place (or planned)

These plans do most of the heavy lifting; this plan threads them together:

- [GROUND_SEAT_PLAN.md](../GROUND_SEAT_PLAN.md) - introduced `controllerScopes: ControllerScope[]` (an array, not a single value). Multi-role at the *capability* layer is already designed; this plan extends the scope vocabulary and makes the "active position set" plural at the *runtime* layer.
- [HANDOFF_PLAN.md](../HANDOFF_PLAN.md) - position model with `frequencyId` + `stripFilter` per position. Ownership is per-position (Redis `SET NX` keyed by position id), so a user holding multiple positions is a natural extension — no race-condition surface change.
- [per-frequency-channels](../../voice/per-frequency-channels/README.md) - multi-room LiveKit grants (one primary TX + N monitor RX). The "monitor multiple, transmit on one" model is already part of that plan; concurrent positions is just "active TX = the one tied to the user's active position."
- [RUNWAY_LOCKS_PLAN.md](../RUNWAY_LOCKS_PLAN.md) - per-position write scope already enforced server-side; concurrent positions get the union of write scopes for whichever positions they currently hold.

So most of the framework already exists. This plan is mostly: **(a) the new scope/position vocabulary**, **(b) the concurrent-positions runtime model**, **(c) the seat-specific UIs and data flows**.

---

## Design intent

- **Concurrent positions, not fast-swap.** A user with `controllerScopes: ["tower", "range-safety", "recovery", "capcom"]` can `claim` all four simultaneously. They appear as four chips in the PositionBar; the user picks one as their *active TX position* (where their voice transmits and which clearance buttons are highlighted) but receives RX + alerts from all four. This is the "combined position" pattern from real ATC.
- **One user, many seats; one seat, one user.** Position ownership stays exclusive per position (existing `SET NX` semantics). Two users cannot both be Range Safety. But one user can be Range Safety AND Tower AND CapCom for mission Foo.
- **Active TX position is the single source of truth for voice routing.** Multiple held positions → multiple monitored frequencies → exactly one transmit frequency. Switching active TX is a one-click PositionBar action with a sub-second voice retune (per [per-frequency-channels](../../voice/per-frequency-channels/README.md) sub-second tune knob target).
- **Each seat owns a *write scope*; the user gets the union.** Range Safety can scrub countdowns + write downrange polygons. Recovery can mark vessels recovered + edit splashdown polygons. CapCom can post mission-elapsed-time annotations. A user holding all three gets all three permissions; the server enforces per-action regardless of which seat is "active TX" right now.
- **CapCom is special: it's per-mission, not per-airport.** Range Safety and Recovery are airport-scoped positions (one RSO per `(worldId, airportId)`). CapCom is mission-scoped: one CapCom per crewed *vessel*, in a private LiveKit subroom with that vessel's pilot. Multiple CapCom seats can exist concurrently across the system (one per active crewed mission). One user can hold many CapCom seats at once if they're flying solo as control.
- **The scope vocabulary doesn't blow up authorization checks.** Existing `roleAtLeast` / capability checks stay role-based (`controller`); scope checks are layered on top inside the position-claim and write-scope endpoints. Adding `range-safety`, `recovery`, `capcom` is three new strings, not three new roles.
- **Don't ship the seats without the data.** RSO needs trajectory + downrange position. Recovery needs splashdown + drift. CapCom needs life support + crew health. Phase 4 of [kerbalism-telemetry](../../telemetry/kerbalism-telemetry/README.md) is the data side; this plan's Phase 3 is the consumer.

Cross-references: [GROUND_SEAT_PLAN.md](../GROUND_SEAT_PLAN.md), [HANDOFF_PLAN.md](../HANDOFF_PLAN.md), [per-frequency-channels](../../voice/per-frequency-channels/README.md), [RUNWAY_LOCKS_PLAN.md](../RUNWAY_LOCKS_PLAN.md), [kerbalism-telemetry](../../telemetry/kerbalism-telemetry/README.md), [REAL_TOWER_ROADMAP.md](../../REAL_TOWER_ROADMAP.md) §6 (handoff) + §7 (timeline) + §8 (alerts), [ROLEPLAY_FEATURES_CATALOG.md](../../ROLEPLAY_FEATURES_CATALOG.md) §4.4 / §4.5 / §4.6.

---

## Non-goals

- **No real-time ballistic prediction.** Range Safety abort decisions surface trajectory + altitude + downrange distance; the human decides. Predicted impact zones are stretch-goal Phase 6, not core.
- **No automatic abort triggers.** The RSO's abort button is human-in-the-loop. We never auto-fire `ActionGroup.Abort`.
- **No on-vessel pilot-physics for recovery.** Drift estimates are surface-current heuristics + last-known velocity. We don't simulate parachute drift forward.
- **No CapCom voice-to-text.** CapCom subroom is voice + text chat, no transcription. (Could pair with the planned checklist STT in catalog 2.2 later.)
- **No more than 4 concurrent positions per user.** Cap is product-tested ergonomics; PositionBar UI breaks past 4 chips. Configurable, but defaults to 4.
- **No "split brain" handoff.** Concurrent positions does not mean two users sharing one position. Same exclusive ownership as today.
