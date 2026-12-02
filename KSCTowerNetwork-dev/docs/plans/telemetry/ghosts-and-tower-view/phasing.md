# Phasing

## Phase 1 - Backend foundation (small)

- Add `GET /v1/tower/active-aircraft` in [backend/src/routes/api.ts](../../../../backend/src/routes/api.ts), backed by a new repo method in [backend/src/services/repository.ts](../../../../backend/src/services/repository.ts).
- Whitelist `KSC-TOWER-*` session ids in [backend/src/services/hullcamStore.ts](../../../../backend/src/services/hullcamStore.ts).
- Add `GET /v1/tower/view-streams`.
- Exit: a curl against `/active-aircraft` with a pilot token returns the right shape and excludes the caller; a tower account can POST a JPEG to `/hullcam/KSC-TOWER-foo/0` and `GET /tower/view-streams` lists it.

## Phase 2 - Ghost fleet plugin

- New `TowerGhostFleet.cs` MonoBehaviour, plane template only, Kerbin only, 5 km range.
- Settings additions in [TowerModSettings.cs](../../../../PluginSrc/TowerModSettings.cs).
- Manual two-instance test (two KSP installs side-by-side, separate accounts).
- Exit: from inside one client, you can see the other client's craft as a moving silhouette within 5 km.

## Phase 3 - Tower view stream toggle (B1)

- Login response role parsing in [TowerLoginGui.cs](../../../../PluginSrc/TowerLoginGui.cs).
- "Stream as Tower" section on [TowerRadioGui.cs](../../../../PluginSrc/TowerRadioGui.cs), gated on `IsTowerEligible`.
- Hull-cam POST routing override when toggle is on.
- Telemetry / beacon suppression when toggle is on.
- `GameData/KSCTowerNetwork/PluginData/TOWER_CAM_README.txt` for flight-scene tower placement + optional future bundled `.craft` (SC camera park **out of scope**; see [DISABLED_FEATURES.md](../../../product/DISABLED_FEATURES.md)).
- Web: new Tower View tile on [TowerDesk.tsx](../../../../web/src/pages/TowerDesk.tsx) wired to `/tower/view-streams` + [HullCamPanel.tsx](../../../../web/src/components/HullCamPanel.tsx).
- Exit: log in with a controller account, flip the toggle, and see the tower POV appear on the web Tower Desk.

## Phase 4 - Polish

- Rover and rocket ghost templates.
- Pitch/roll on ghosts.
- Nameplate billboard above each ghost (callsign + altitude), opt-in.
- Spline interpolation between samples instead of linear.
- Optional: tower-side wide-angle cam preset and a runway-centerline cam preset on the marker craft.

## Phase 5 - Dedicated tower PC (B2)

- Operational doc in [HOSTING.md](../../../operations/HOSTING.md) covering the unattended-second-PC setup.
- systemd-equivalent / Windows scheduled task to relaunch KSP if it crashes.
- Health check: `/tower/view-streams` showing a fresh frame timestamp every <5 s.
