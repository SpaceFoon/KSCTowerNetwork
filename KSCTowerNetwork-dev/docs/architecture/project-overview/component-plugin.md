# KSP plugin (`KSCTowerNetwork-dev/PluginSrc/*.cs`)

Compiled by `build-plugin.ps1` into `GameData/KSCTowerNetwork/Plugins/KSCTowerNetwork.Client.dll`.
Built against KSP's bundled `Assembly-CSharp.dll` + `UnityEngine.*` modules
under `KSP_x64_Data/Managed`.

| File | Role |
|---|---|
| `TowerModSettings.cs` | Loads `PluginData/settings.cfg` and `auth.cfg`; spawns and reaps the voice bridge child process; central read-only-ish config holder. |
| `TowerSecureStore.cs` | DPAPI-ish wrapper for storing the bearer token under Windows. |
| `TowerApiAuth.cs` | Adds `Authorization: Bearer <jwt>` to outgoing `UnityWebRequest`s. |
| `TowerLoginGui.cs` | Server address and email/password popup; exchanges the login JWT for a plugin session and saves the server/login preferences. |
| `TowerServerAddress.cs` | HTTP(S) address validation, HTTPS default for bare hosts/IPs, root API `/v1`, and same-site web URL derivation; pure .NET logic. |
| `TowerToolbar.cs` | KSP `ApplicationLauncher` button → shows `TowerRadioGui`. Gates on login. |
| `TowerRadioGui.cs` | The "tower radio" IMGUI panel (~200 KB): power, channel dial, RX/TX VU meters, hold-to-talk bar, settings popover. Owns PTT keyboard handling. |
| `TowerMicMeter.cs` | Sample local mic level so the radio can show a TX VU meter without occupying the mic for capture. |
| `TowerVoicePlayback.cs` | TCP client that pulls PCM s16le mono from the bridge (port 47372) and plays it as a streaming `AudioClip` in KSP. |
| `TowerVoiceBridgeControl.cs` | Background TCP queue that sends `MIC_ON` / `MIC_OFF` / `PING` to the bridge control port (47373). Never blocks the main thread. |
| `TowerVoiceBridgeRespawnQueue.cs` | If the playback TCP keeps failing, re-spawn the bridge. |
| `TowerVoiceBridgeLauncher.cs` | `[KSPAddon(FlightAndKSC, true)]` — spawns `start-bridge.cmd` once at game start. |
| `TowerVoiceBridgeMenuQuit.cs` | Ensures the child process is killed when KSP quits from the main menu. |
| `TowerVoiceAutoConnect.cs` | After login, opens the listen socket and (optionally) toggles the mic bridge so the player doesn't have to click Connect. |
| `TowerMainThreadDispatcher.cs` | `Run(action)` for callbacks that must hit the Unity main thread. |
| `TowerTelemetryPublisher.cs` | `[KSPAddon(Flight)]` coroutine: every 5 s (or 1 s under 15 km AGL), sends telemetry of the active vessel over HTTPS; optional loopback UDP is reserved for local development. Honors the player-toggled "beacon" master switch. |
| `TowerHullCamRelay.cs` | Polls JRTI HullCam local HTTP at `127.0.0.1:8080`, POSTs JPEGs to backend `/hullcam/{sessionId}/{camId}`. Long back-off if JRTI not installed. |
| `TowerCraftThumbnailPublisher.cs` + `TowerCraftThumbnailPaths.cs` | Beacon-gated relay of exact local saved-craft PNGs to `/v1/craft-thumbnail/:sessionId`; no craft-file upload. |
| `TowerCountdownState.cs` | In-memory snapshot of the synced launch countdown. Server epoch translated to local `Time.realtimeSinceStartup`. |
| `TowerCountdownHud.cs` | IMGUI countdown overlay during flight. |
| `TowerWorldInventory.cs` | One-shot scan at SpaceCenter entry: reports planet pack, navaids, launch sites, KK/MAS presence to the backend so the web map adjusts. |
| `TowerAcarsGui.cs` | In-game ACARS chat panel (~71 KB): polls session + DM messages; sends drafts. Mirrors web `TowerDesk`/`DmDesk`. |
| `TowerAcarsKosBridge.cs` | File-mailbox between backend ACARS and the kOS Archive (`Ships/Script/`). Auto-deploys `acars.ks` and `acars_lib.ks` from `GameData/KSCTowerNetwork/Scripts/`. |
| `KSCTowerRpmMic.cs` | RasterPropMonitor `JSIActionGroupSwitch` plugin: an IVA cockpit button that sends `MIC_ON`/`MIC_OFF` to the bridge. |
| `KSCTowerCommRadioPttBridge.cs` | Translates ASET COMM radio prop PTT events into bridge MIC_ON / MIC_OFF sends. |
| `KSCTowerCommRadioPtt.cs` | IVA-side hook for the ASET COMM Radio prop; polls its per-pod PTT persistent. |
| `TowerAcarsActiveRoomSync.cs` | Aligns ACARS with `GET /v1/me/active-room` once per game launch. |
| `TowerAcarsContracts.cs` | ACARS line (session / lobby / DM) contract types for JSON deserialization. |
| `TowerBasemapBaker.cs` | Extracts the home body's color and biome textures as PNG layers and POSTs them to `/v1/world-maps/{sessionId}`. |
| `TowerChattererDuck.cs` | Mutes Chatterer and ASET COMM simulated ATC clips while PTT is open, or for the whole Flight scene (`blockChattererInFlight`). |
| `TowerChecklistDefaults.cs` | Hardcoded fallback checklists used before the first backend checklist response. |
| `TowerChecklistGui.cs` | In-game checklist panel mirroring the web ChecklistModal and the `/v1/session/{id}/checklist` routes. |
| `TowerClearanceState.cs` | Tower clearance strip mirrored from the telemetry reply (`clearances`). |
| `TowerClickBlock.cs` | Soft-bind wrapper around ClickThroughBlocker for our IMGUI windows. |
| `TowerCommRadioFreqSync.cs` | Bidirectional sync between the IVA ASET COMM radio dial and the tower channel. |
| `TowerCommRadioIvaPure.cs` | Pure (no Unity) helpers for IVA COMM radio integration; covered by `plugin-tests`. |
| `TowerCommRadioPersistents.cs` | Shared RPM/MAS per-part persistent access for ASET COMM radio hooks. |
| `TowerCommRadioRxSync.cs` | Drives ASET COMM radio persistents from live tower downlink (RX annunciator). |
| `TowerCraftMode.cs` | Craft category (rocket / plane / rover) used to pick checklists. |
| `TowerCraftThumbnailPaths.cs` | Path helpers for craft thumbnail files; covered by `plugin-tests`. |
| `TowerDragonRadarGui.cs` | In-game Dragon Radar window (shared room game state and blips). |
| `TowerGhostFleet.cs` | Roster of stock-craft silhouettes a player can pick to represent themselves in tower views. |
| `TowerImguiClickSink.cs` | Extra IMGUI mouse consumption on top of ClickThroughBlocker. |
| `TowerJumpToWindow.cs` | "Park at KSC tower" camera vantage for viewing the ghost fleet and KSC-TOWER hullcam streams. |
| `TowerKosScreenAutoCapture.cs` | Opt-out kOS screen mirror: forwards changed terminal lines to the web tower. |
| `TowerNotesGui.cs` | Local pilot scratch-pad persisted to `PluginData/notes.txt`. |
| `TowerPttBus.cs` | Single broadcast point every PTT source publishes to. |
| `TowerRadioState.cs` | Shared radio panel state. |
| `TowerSfx.cs` | UI sound-effect service for the radio panel. |
| `TowerSkin.cs` | Shared dark-amber IMGUI skin for ACARS and Checklist windows. |
| `TowerTakeoffClearanceState.cs` | Takeoff-clearance window driven by `takeoffClearanceAtMs` + `serverNowMs` in telemetry replies. |
| `TowerTrafficRadarGui.cs` | In-game PPI traffic scope for other room pilots within range. |
| `TowerUdpClient.cs` | UDP request client polled from a coroutine. |
| `TowerVesselCallsignGui.cs` | First-time per-vessel callsign prompt. |
| `TowerVesselCallsignStore.cs` | Per-vessel pilot callsign store (account-level fallback). |
| `TowerVesselCallsignWatcher.cs` | Opens the callsign prompt when the beacon is on and the active vessel has none. |
| `TowerVesselManifestPublisher.cs` | Uploads a parts-tree manifest for the web VesselSchematicPanel. |
| `TowerVoiceListenUiLogic.cs` | Pure rules for helmet listen / BRIDGE annunciators; shared with `plugin-tests`. |
| `TowerSessionAutoCall.cs` | Pilot-side auto-call that joins the tower frequency session once a token exists. |
