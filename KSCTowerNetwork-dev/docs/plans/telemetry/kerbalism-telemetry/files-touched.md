# File touchlist

**Plugin (edits)**

- [TowerTelemetryPublisher.cs](../../../../PluginSrc/TowerTelemetryPublisher.cs) — Phase 2 stock burn-down, Phase 3 Kerbalism failure subscribe + namespace migration, **Phase 4 (shipped)** life-support / per-crew dose / storm-window reflection probes + stock `crewStats[]` emit.
- [TowerRadioGui.cs](../../../../PluginSrc/TowerRadioGui.cs) — Phase 3 STAND DOWN button.
- [TowerModSettings.cs](../../../../PluginSrc/TowerModSettings.cs) — Phase 3 `KerbalismFailureAutoMayday`. (Phase 4 `KerbalismLifeSupportPublish` was dropped — see Settings + tunables.)
- [TowerWorldInventory.cs](../../../../PluginSrc/TowerWorldInventory.cs) — Phase 3 surface `kerbalismAvailable` from inventory probe so first frame already has it.

**Backend (new)**

- `backend/src/services/alerts.ts` — Phase 1 (if not built by COMMS_SAFETY first). Shape per [COMMS_SAFETY_PLAN.md](../../voice/COMMS_SAFETY_PLAN.md) §1.
- `backend/src/routes/kerbalism-failure.ts` — Phase 3 endpoint + zod schema.

**Backend (edits)**

- [backend/src/services/repository.ts](../../../../backend/src/services/repository.ts) — Phase 2 add `fuelSecondsRemaining` / `ecSecondsRemaining`. Phase 3 add `kerbalismAvailable` + `kerbalism` namespace. **Phase 4 (shipped)** add nested `kerbalism.lifeSupport` (Record<string, TelemetryLifeSupportResource>) + `kerbalism.crew[]` (per-kerbal dose) + `kerbalism.storm` + top-level `crewStats[]`.
- [backend/src/services/repository.ts](../../../../backend/src/services/repository.ts) — Mirror the type changes.
- [backend/src/routes/api.ts](../../../../backend/src/routes/api.ts) — Mirror the zod changes; mount the kerbalism-failure route. **Phase 4 (shipped)** extend `telemetrySchema` with the `kerbalism` block + `crewStats[]`.

**Web (edits)**

- [web/src/pages/TowerDesk.tsx](../../../../web/src/pages/TowerDesk.tsx) — Phase 2 fuel + EC rows on Pilot telemetry card and marker modal. Phase 3 wrench badge on the strip card (when strips land). **Phase 4 (shipped)** per-resource life-support rows, per-kerbal dose / trait / level expansion under Crew, storm-incoming row.
- [web/src/components/KerbinTowerMap.tsx](../../../../web/src/components/KerbinTowerMap.tsx) — **Phase 4 (shipped)** matching life-support / per-crew / storm rows in the marker modal; new `formatDuration` + `formatKerbinDays` helpers shared with TowerDesk.
- web/src/components/AlertsBanner.tsx (created in Phase 1) — Phase 3 wrench-icon variant for `kerbalism-failure` source.

**Docs (edits)**

- [ROLEPLAY_FEATURES_CATALOG.md](../../ROLEPLAY_FEATURES_CATALOG.md) — section 2.4 cross-link, top-of-§4 Kerbalism note.
- [REAL_TOWER_ROADMAP.md](../../REAL_TOWER_ROADMAP.md) — §8 alert engine notes that `kerbalism-failure` is one of the canonical sources.
