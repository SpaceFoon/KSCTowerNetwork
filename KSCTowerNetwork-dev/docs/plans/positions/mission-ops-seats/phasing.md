# Phasing

## Phase 1 - Concurrent positions runtime (foundation)

- Extend `controllerScopes` vocabulary (Component 1).
- Position registry migration to support `kind` (Component 2).
- Held-positions set + active TX key in Redis (Component 3).
- Updated claim / release / new activate-tx endpoint.
- `GET /v1/tower/positions/me` returns the union view.
- PositionBar concurrent variant (Component 5) — chips, switching, "+ Add position…" popover.
- Cap enforcement.
- Voice routing rebind on TX change (Component 4) — assumes per-frequency channels infra is in place.

Exit: a `controller` user with `controllerScopes: ["tower", "ground"]` claims both positions, sees two chips, can switch active TX with sub-second voice tune, both filters apply.

## Phase 2 - Range Safety seat

- Add `range-safety` scope + `rso-ksc` position.
- Range Safety Desk variant (Component 7a).
- HOLD / SCRUB / ABORT endpoints + LiveKit data messages.
- Downrange exclusion polygon storage + map overlay.
- Phase-of-flight chip detector.

Exit: a controller with `range-safety` scope claims `rso-ksc` (alongside Tower if they want), sees trajectory tape + ABORT button, fires ABORT during a test launch, every connected client sees a critical alert + the pilot's HUD shows the abort banner.

## Phase 3 - Recovery / SAR seat

- Add `recovery` scope + `recovery-ksc` position.
- Recovery Desk variant (Component 7b).
- Splashdown detection trigger.
- Drift estimate + probability ellipse on map.
- Recovery-state lifecycle + endpoint.
- SAR conversation pinned per recovery.

Exit: a vessel splashes; a controller with `recovery` scope claims `recovery-ksc`; the recovery desk shows splashdown coords + drift ellipse that grows over 5 minutes; "Mark recovered" closes the alert.

## Phase 4 - CapCom seat (per-mission dynamic positions)

- Add `capcom` scope + dynamic position creation.
- CapCom subroom auto-provision per crewed orbital vessel.
- CapCom Desk variant (Component 7c) without the life-support fields (still pre-Phase 4 of KERBALISM_TELEMETRY_PLAN).
- Annotation log + timeline integration.
- Auto-archive on landing + grace period.

Exit: pilot launches a crewed mission to orbit; a `capcom-mission-XXX` position auto-appears; controller claims it; voice subroom is private; MET clock + crew manifest visible.

## Phase 5 - Life support / health integration

Wire up the deferred Phase 4 of [kerbalism-telemetry](../../telemetry/kerbalism-telemetry/README.md):

- Flip `KERBALISM_LIFESUPPORT_ENABLED=true` in production.
- CapCom Desk renders life-support / habitat / crew health / storm panels.
- Recovery Desk reads life-support seconds-remaining as a soft urgency cue.

Exit: with Kerbalism installed, a CapCom seat shows live O2 / water / food countdowns + per-crew dose + storm window.

## Phase 6 - Polish + stretch

- Trajectory prediction (RSO ground-track projected forward 60 s).
- Sea state from a dedicated weather config (replaces "Calm" stub).
- Per-position keybindings for active-TX switching (e.g. F1-F4).
- Per-position notification routing (browser tab badge counts per held position).
- Scenario engine ([ROLEPLAY_FEATURES_CATALOG.md](../../ROLEPLAY_FEATURES_CATALOG.md) §5.5) for RSO drills (scripted abort scenarios).
