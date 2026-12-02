# What gets loaded

When KSP starts and the player loads a save, KSP scans `GameData/`. The
plugin's runtime tree is:

```
GameData/KSCTowerNetwork/
├── Plugins/
│   ├── KSCTowerNetwork.Client.dll ← compiled output of PluginSrc/
│   └── KSCTowerNetwork.version    ← JSON: mod VERSION + KSP range; CKAN + AVC (see ../ckan/README.md)
├── Patches/
│   └── *.cfg                      ← ModuleManager patches (RPM mic prop, etc.)
├── Props/                         ← IVA props (RPM PTT switch)
├── PluginData/
│   ├── settings.cfg               ← user-edited config (gitignore'd)
│   ├── settings.example.cfg       ← shipped template
│   ├── auth.cfg                   ← persisted plugin_session JWT (chmod 600 in spirit)
│   └── bridge-runtime/            ← bundled portable Node + bridge.js
│       ├── start-bridge.cmd
│       ├── node/
│       └── app/
├── Scripts/
│   ├── acars.ks                   ← installed into kOS Archive on first run
│   └── acars_lib.ks
└── Localization/
```

Nothing else may live at the mod root — `build-plugin.ps1` enforces that.

# Source files

| File | Role |
|---|---|
| `TowerModSettings.cs` | Loads `settings.cfg`/`auth.cfg`. Owns shared static config. Spawns and tracks the voice bridge subprocess. |
| `TowerLoginGui.cs` | In-game server selection and email/password login + exchange-code redemption. |
| `TowerServerAddress.cs` | Pure HTTP(S) address validation and default API/web path handling. |
| `TowerSecureStore.cs` | DPAPI-style per-user encrypted blob for storing the `plugin_session` JWT. |
| `TowerApiAuth.cs` | Tiny helper: builds the `Authorization: Bearer …` header from the cached JWT. |
| `TowerToolbar.cs` | Stock-toolbar buttons (radio, ACARS) + clamping/positioning. |
| `TowerRadioGui.cs` | Main radio panel: power, freq tune, VU meters, PTT, utility row. Quick-tune ◀/▶ presets match `backend/src/config/radioPresets.ts`. **MHz LCD** is procedural segment rendering (no runtime font); **COM** snaps to **25 kHz**; **VOL** adjusts helmet listen gain (persisted in `auth.cfg`). See [`TOWER_RADIO_UI.md`](../../TOWER_RADIO_UI.md). **Live internet radio / stream stations are not shipped** — see [`RADIO_LIVE_STREAMS.md`](../../../plans/RADIO_LIVE_STREAMS.md). |
| `TowerAcarsGui.cs` | ACARS message panel (incoming + outgoing, chat-like). Three channel tabs: **Session** (per-room ops chat, `/v1/session/{id}/messages`), **Lobby** (global text chat shared with the web portal's lobby, `/v1/lobby/messages`), and **DM** (1:1 with another logged-in user, `/v1/dm/{peer}/messages`). |
| `TowerAcarsToolbar.cs` | Toolbar entry just for ACARS. |
| `TowerAcarsKosBridge.cs` | File-based mailbox so kOS scripts can read/write ACARS via the kOS Archive volume. |
| `TowerKosScreenAutoCapture.cs` | Reflection-based auto-capture: walks every active `kOS.Module.kOSProcessor`, diffs each `IScreenBufferLine` by `LastChangeTick`, and POSTs changed lines to `/v1/session/:id/kos-screen` so kOS terminal output mirrors to the web with no script-side opt-in. |
| `TowerTelemetryPublisher.cs` | Posts vessel state to the backend. Handles the adaptive next-interval response. |
| `TowerCraftThumbnailPublisher.cs` | Beacon/auth-gated relay of the active craft's saved PNG to Flightwall; 60 s refresh, 30 s backoff. |
| `TowerCraftThumbnailPaths.cs` | Exact thumbnail lookup under KSP `thumbs/`; rejects path separators and invalid filenames. |
| `TowerHullCamRelay.cs` | Polls JRTI HullCam JPEGs and POSTs them to the backend. |
| `TowerWorldInventory.cs` | Walks the active save to publish vessel/runway/airfield catalog. |
| `TowerBasemapBaker.cs` | Generates a static map tile from KSP's planet textures + heightmaps so the web tower has a real basemap. |
| `TowerVoicePlayback.cs` | Connects to `127.0.0.1:47372`, drains s16le PCM into a Unity `AudioSource`. Output level follows `TowerModSettings.VoiceListenVolume` (`RefreshListenVolumeFromSettings`). |
| `TowerVoiceListenUiLogic.cs` | Pure rules for helmet **ON AIR** and **BRIDGE** annunciators (no Unity); shared with `plugin-tests/` so behavior is unit-tested without loading KSP. |
| `TowerCommRadioIvaPure.cs` | Pure RMS smoothing, write coalescing rules, and persistent→bool parsing for IVA COMM radio; shared with `plugin-tests/` (no Unity). |
| `TowerVoiceAutoConnect.cs` | Triggers playback connect after a configurable delay. |
| `TowerVoiceBridgeControl.cs` | Background-thread queue for sending control lines to `127.0.0.1:47373`. |
| `TowerVoiceBridgeLauncher.cs` | Spawns `start-bridge.cmd` if `autoStartVoiceBridge=True`. |
| `TowerVoiceBridgeMenuQuit.cs` | Sends a clean shutdown signal on KSP main-menu quit. |
| `TowerVoiceBridgeRespawnQueue.cs` | Re-spawn the bridge if the watchdog stopped it but KSP is still running. |
| `TowerMicMeter.cs` | VU meter feed for the radio GUI. |
| `KSCTowerRpmMic.cs` | RasterPropMonitor IVA PTT switch — translates an IVA prop press into `MIC_ON`/`MIC_OFF`. |
| `TowerCountdownState.cs` | Static state for backend-driven countdowns (T-minus). |
| `TowerCountdownHud.cs` | On-screen HUD for the active countdown. |
| `TowerMainThreadDispatcher.cs` | `Run(Action)` to bounce work back to the Unity main thread from background threads. |

## Hard rules for plugin code

1. **Never call synchronous TCP from the Unity main thread.** Use
   `TowerVoiceBridgeControl.EnqueueSend(host, port, line, callback)`. KSP
   freezing for 1-3 seconds because a TCP socket is blocking is a real
   shipped regression — see `AUDIT.md`.
2. **All `Debug.Log`/`ScreenMessages` must run on the main thread.** From a
   background thread, use `TowerMainThreadDispatcher.Run(() => Debug.Log(…))`.
3. **Don't do blocking HTTP in `Update()`.** Use `UnityWebRequest` with
   `SendWebRequest()` + a coroutine. Telemetry publisher is already structured
   this way; copy that pattern.
4. **Persist secrets via `TowerSecureStore`, not plain text.** The
   `plugin_session` JWT lives in `auth.cfg` encrypted; never write it to
   `settings.cfg`.
5. **Don't add files outside the allowed mod-root subfolders** (`Plugins/`,
   `Patches/`, `Props/`, `PluginData/`, `Localization/`, `Scripts/`).
   `build-plugin.ps1` will fail the build.

## How `TowerModSettings` works

- Singleton `KSPAddon`. `Awake` reads `settings.cfg`, falling back to
  defaults from `settings.example.cfg`'s shape.
- Properties expose every setting (`TowerApiBaseUrl` is constructed from
  `towerApiHost`/`Port`/`Path`/`Tls`).
- The `IsBridgeAutoStart` getter and `StartBridgeIfConfigured()` method are
  what `TowerVoiceBridgeLauncher` uses on startup.
- `OnDestroy` (KSP shutdown) sends a SIGTERM-equivalent to the bridge
  subprocess and waits up to ~1 s before continuing.

## Building

From `KSCTowerNetwork-dev/`:

```powershell
.\build-plugin.ps1
```

The script:

1. Verifies KSP isn't running (warns if it is).
2. Verifies `GameData/KSCTowerNetwork/` only contains allowed subfolders.
3. Invokes `csc.exe` (or `dotnet build`) against the KSP managed assemblies
   in `<KSP>/KSP_x64_Data/Managed/`.
4. Drops the resulting `KSCTowerNetwork.Client.dll` into `Plugins/`.
5. Copies any updated patches/scripts.

If you see `MetadataException` on launch, the DLL was built against a
different KSP version's `Assembly-CSharp.dll`. Rebuild with the correct
managed-assemblies path.
