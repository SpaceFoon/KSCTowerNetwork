# Files touched (forward-looking inventory)

Plugin (new): `PluginSrc/TowerGhostFleet.cs`, `GameData/KSCTowerNetwork/PluginData/TOWER_CAM_README.txt` (tower marker how-to; optional `.craft` later).

Plugin (edits): [TowerModSettings.cs](../../../../PluginSrc/TowerModSettings.cs) (new keys + role field), [TowerLoginGui.cs](../../../../PluginSrc/TowerLoginGui.cs) (parse role from response), [TowerRadioGui.cs](../../../../PluginSrc/TowerRadioGui.cs) (Stream-as-Tower section), [TowerHullCamRelay.cs](../../../../PluginSrc/TowerHullCamRelay.cs) (sessionId override when in tower mode), [TowerTelemetryPublisher.cs](../../../../PluginSrc/TowerTelemetryPublisher.cs) (suppress when in tower mode).

Plugin (legacy / not in MVP): [TowerJumpToWindow.cs](../../../../PluginSrc/TowerJumpToWindow.cs) — Space Centre camera park; **disabled** ([DISABLED_FEATURES.md](../../../product/DISABLED_FEATURES.md)). Do not wire tower web video through it.

Backend (edits): [backend/src/routes/api.ts](../../../../backend/src/routes/api.ts) (two new GETs), [backend/src/services/repository.ts](../../../../backend/src/services/repository.ts) (active-aircraft query), [backend/src/services/hullcamStore.ts](../../../../backend/src/services/hullcamStore.ts) (KSC-TOWER prefix handling).

Web (edits): [web/src/pages/TowerDesk.tsx](../../../../web/src/pages/TowerDesk.tsx) (Tower View tile), reuses [web/src/components/HullCamPanel.tsx](../../../../web/src/components/HullCamPanel.tsx) unchanged.

Docs (edits): [TELEMETRY_AND_TOWER_TRACKING_PLAN.md](../TELEMETRY_AND_TOWER_TRACKING_PLAN.md) (mark section 1 as superseded by this doc), [REAL_TOWER_ROADMAP.md](../../REAL_TOWER_ROADMAP.md) (link from Phase 1/2), [HOSTING.md](../../../operations/HOSTING.md) (Phase 5 dedicated-PC checklist).
