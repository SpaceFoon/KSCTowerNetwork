# Per-Frequency Channels - Plan

> **World scoping:** Per-airport ATC frequencies (Ground / Tower / Approach / CTAF / ATIS) are `(worldId, airportId)`-scoped per [WORLD_AND_TIME_MODEL.md](../../../architecture/WORLD_AND_TIME_MODEL.md). `frequencies.json` is per-world; frequency ids are disambiguated server-side as `{worldId}/{slug}` even when the UI label abbreviates to "KSC TWR". RSS-KSC Tower and stock-KSC Tower are distinct LiveKit rooms. Cross-world general/Guard frequencies remain world-agnostic.

## Purpose

Replace the single per-session voice room with a set of persistent ATC frequencies (Ground / Tower / Approach / CTAF / Guard) that users tune to and monitor independently. A user has *one* primary frequency they transmit on at any time, plus zero or more monitor-only frequencies they hear in the background.

Lifted from [ROLEPLAY_FEATURES_CATALOG.md](../../ROLEPLAY_FEATURES_CATALOG.md) section 1.3 into its own plan because it touches the LiveKit token model, every voice surface in web + plugin, and is a hard prerequisite for handoff ([REAL_TOWER_ROADMAP.md](../../REAL_TOWER_ROADMAP.md) section 6), the multi-role seats (catalog section 4), the ATIS frequency move ([ATIS_PLAN.md](../ATIS_PLAN.md) Phase 5), and CapCom (catalog 4.6).

---

## Design intent

Real ATC works because each frequency is its own conversation. A pilot calls Ground for taxi, switches to Tower at the hold short, then Departure once airborne. A controller working Tower can have Ground in their other ear at low volume to coordinate. The current single-room model collapses all of that into one Discord-style channel.

We want:

- **Persistent frequencies**, not per-session rooms. Frequencies survive across sessions; sessions just *use* them.
- **One primary, many monitors.** Talk on one, listen to many. Standard ATC ear-piece model.
- **Cheap switching.** Tuning to a different frequency should feel like turning a knob, not reconnecting to a server.
- **Backwards-compatible.** Existing `tower-${sessionId}` per-session rooms keep working as private "session sidebars" (mission CapCom in catalog 4.6), they just are no longer the only place voice happens.

Cross-references: [ATIS_PLAN.md](../ATIS_PLAN.md) (Phase 5 of ATIS depends on this); [REAL_TOWER_ROADMAP.md](../../REAL_TOWER_ROADMAP.md) sections 6 + 9; [VOICE_IMPLEMENTATION_PLAN.md](../../../archive/VOICE_IMPLEMENTATION_PLAN.md); [ghosts-and-tower-view](../../telemetry/ghosts-and-tower-view/README.md) (orthogonal but ships in parallel); [ROLEPLAY_FEATURES_CATALOG.md](../../ROLEPLAY_FEATURES_CATALOG.md) (entry).

---

## Non-goals

- Not real radio physics. No range falloff, no propagation delay, no stuck-frequency simulation.
- Not multi-airport. KSC frequencies only in v1.
- Not user-creatable frequencies. The set is configured server-side (admin can add to a config file; users cannot conjure new freqs).
- Not per-frequency PTT keys. One PTT, transmits on whatever primary is currently tuned.
