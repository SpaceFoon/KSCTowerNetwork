# KSP plugin (`KSCTowerNetwork-dev/PluginSrc/*.cs`)

Compiled by `build-plugin.ps1` into `GameData/KSCTowerNetwork/Plugins/KSCTowerNetwork.Client.cs`.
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
| `TowerRadioGui.cs` | The "tower radio" IMGUI panel (~37 KB): power, channel dial, RX/TX VU meters, hold-to-talk bar, settings popover. Owns PTT keyboard handling. |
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
| `TowerAcarsToolbar.cs` | Second app-launcher button for the chat panel. |
| `TowerAcarsGui.cs` | In-game ACARS chat panel (~39 KB): polls session + DM messages; sends drafts. Mirrors web `RoomPage`/`DmDesk`. |
| `TowerAcarsKosBridge.cs` | File-mailbox between backend ACARS and the kOS Archive (`Ships/Script/`). Auto-deploys `acars.ks` and `acars_lib.ks` from `GameData/KSCTowerNetwork/Scripts/`. |
| `KSCTowerRpmMic.cs` | RasterPropMonitor `JSIActionGroupSwitch` plugin: an IVA cockpit button that sends `MIC_ON`/`MIC_OFF` to the bridge. |
