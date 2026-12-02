# 5. PositionBar UI (concurrent variant)

[HANDOFF_PLAN.md](../HANDOFF_PLAN.md)'s PositionBar shows the user's held position. Concurrent variant shows N chips:

```
[ TOWER (ACTIVE) ]  [ RSO ]  [ CAPCOM: ARROW-1 ]   + Add position…
```

- Chip styling: filled accent for active TX, outlined for monitored, red border + chime for held positions with an unresolved alert.
- Click a non-active chip → switches active TX.
- Right-click / "..." menu → release just that position.
- "+ Add position…" opens a popover listing claimable positions filtered by `controllerScopes`.
- Hard cap at `MAX_CONCURRENT_POSITIONS_PER_USER` chips before "+ Add" disables.

## 8. Alert routing for concurrent positions

The `useAlertsStream()` hook from [COMMS_SAFETY_PLAN.md](../../voice/COMMS_SAFETY_PLAN.md) currently fans out all alerts to all controllers. With concurrent positions, alert filtering becomes per-position:

- Each position has an alert filter (e.g. RSO listens for `rso-*` and `kerbalism-failure`; CapCom listens for `kerbalism-failure` + `crew-health-*`; Recovery listens for `splashdown` + `lost-craft`; Tower keeps the existing broad filter).
- A user holding multiple positions gets the union of filters.
- AlertsBanner groups by source-of-relevance: critical from any held position pins to the top; same-source alerts collapse to a single banner with a per-position chip.
- Acknowledging an alert is per-(user, alert), not per-position.

## 9. Strip filters for concurrent positions

Same union pattern as alerts. [GROUND_SEAT_PLAN.md](../GROUND_SEAT_PLAN.md)'s `stripFilters.ts` already returns a filtered strip set per position; concurrent positions returns the union, with a position chip on each strip card showing which seat owns the strip's current phase.

---

# Settings + tunables

Backend env:

- `MAX_CONCURRENT_POSITIONS_PER_USER` (default 4) - hard cap per user.
- `RECOVERY_DRIFT_DECAY_PER_MIN` (default 0.5) - velocity decay for the drift estimate ellipse.
- `RSO_ABORT_REQUIRES_REASON` (default true) - require a free-text reason on the ABORT button.
- `CAPCOM_AUTO_ARCHIVE_GRACE_MIN` (default 5) - minutes after landing before an unclaimed CapCom position is archived.

Per-user (stored in `users.preferences_json`):

- `defaultActiveTxPosition` - which position auto-becomes active TX on first claim of the session.
- `crossFreqOverhearGainDb` (default +6) - gain bump for emergencies overheard on monitored frequencies.
