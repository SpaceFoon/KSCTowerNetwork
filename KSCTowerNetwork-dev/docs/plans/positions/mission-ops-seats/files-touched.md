# File touchlist

**Plans (cross-link)**

- [HANDOFF_PLAN.md](../HANDOFF_PLAN.md) — note the concurrent-positions extension; defer to this plan for runtime semantics.
- [per-frequency-channels](../../voice/per-frequency-channels/README.md) — note the multi-room grant model is the foundation; defer here for active-TX semantics.
- [GROUND_SEAT_PLAN.md](../GROUND_SEAT_PLAN.md) — note the `controllerScopes` array now spans more scopes; the `all` mapping changes.

**Backend (new)**

- `backend/src/services/positions.ts` — held-positions Redis set, active TX key, fanout view (extends the file from HANDOFF_PLAN; created here if HANDOFF_PLAN hasn't shipped first).
- `backend/src/services/recovery.ts` — splashdown detection, drift state, lifecycle.
- `backend/src/services/capcom.ts` — dynamic position auto-provision + auto-archive.
- `backend/src/services/rso.ts` — abort/hold/scrub command dispatch + downrange polygon CRUD.

**Backend (edits)**

- [backend/src/services/webAuth.ts](../../../../backend/src/services/webAuth.ts) — extend `ControllerScope` union; helper `userHasScope`.
- backend/data/positions.json — add rso-ksc, recovery-ksc.
- [backend/src/routes/api.ts](../../../../backend/src/routes/api.ts) — mount activate-tx, abort/hold/scrub, recovery, capcom routes.
- backend/src/services/alerts.ts (from KERBALISM_TELEMETRY_PLAN or COMMS_SAFETY_PLAN) — add `rso-abort`, `splashdown`, `lost-craft` source types.

**Web (new)**

- `web/src/pages/RangeSafetyDesk.tsx` (or scope-variant of TowerDesk per Component 7).
- `web/src/pages/RecoveryDesk.tsx` (likewise).
- `web/src/pages/CapcomDesk.tsx` (likewise).
- `web/src/components/PositionBar.tsx` — concurrent variant (extends or replaces the HANDOFF_PLAN PositionBar).
- `web/src/hooks/useHeldPositions.ts` — wraps `GET /v1/tower/positions/me`.

**Web (edits)**

- [web/src/pages/TowerDesk.tsx](../../../../web/src/pages/TowerDesk.tsx) — accept `scope` prop; render the scope-appropriate workflow column.
- [web/src/pages/AdminDesk.tsx](../../../../web/src/pages/AdminDesk.tsx) — multi-select chips for new scopes; `all`-upgrade prompt for legacy users.

**Plugin (edits)**

- [PluginSrc/TowerVoiceBridgeControl.cs](../../../../PluginSrc/TowerVoiceBridgeControl.cs) — handle TX-position-changed metadata to flip publish room.
- [PluginSrc/TowerCountdownState.cs](../../../../PluginSrc/TowerCountdownState.cs) — accept HOLD / SCRUB commands from RSO.
- [PluginSrc/TowerRadioGui.cs](../../../../PluginSrc/TowerRadioGui.cs) — render RSO ABORT banner on the radio panel when received.

**Docs (edits)**

- [ROLEPLAY_FEATURES_CATALOG.md](../../ROLEPLAY_FEATURES_CATALOG.md) — sections 4.4 / 4.5 / 4.6 cross-link this plan.
- [REAL_TOWER_ROADMAP.md](../../REAL_TOWER_ROADMAP.md) — §6 (handoff) notes the concurrent-positions extension; §10 (frontend IA) notes the seat-variant pattern.
