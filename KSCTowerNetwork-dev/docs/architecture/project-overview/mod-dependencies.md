# KSP mod dependencies

None of the mods below are *strictly* required for the DLL to load — the plugin
detects each one via reflection and silently no-ops if it isn't present. But if
you want every advertised feature to work, install them. CKAN identifiers match
`ckan/KSCTowerNetwork.netkan`.

| Mod | CKAN id | Tier | What it unlocks | What you lose without it |
|---|---|---|---|---|
| **ModuleManager** | `ModuleManager` | Required for patches | Applies `GameData/KSCTowerNetwork/Patches/*.cfg` (`MM_HookCommRadio.cfg`, `MM_AddTowerMicProp_DE_mk1Cockpit.cfg`). Listed as a hard `depends` in CKAN. | Patches are skipped: IVA PTT prop never spawns, comm-radio hook never attaches. The compiled C# (`KSCTowerNetwork.Client.dll`) still loads and the toolbar/HUD still work. |
| **RasterPropMonitor** (RPM) | `RasterPropMonitor` | Recommended | `KSCTowerRpmMic.cs` (`JSIActionGroupSwitch` IVA prop `pb_KSCTOWER_mic_PTT`) + the RPM half of `KSCTowerCommRadioPtt.cs` / `TowerCommRadioFreqSync.cs` that watch the ASET COMM Radio dial's persistents. | No in-cockpit IVA push-to-talk button, no IVA freq sync. Toolbar `R`-key PTT and the radio panel still work. |
| **HullcamVDSContinued** (JRTI HullCam) | `HullcamVDSContinued` | Recommended | `TowerHullCamRelay.cs` polls JRTI's local HTTP server at `127.0.0.1:8080` and POSTs JPEGs to `/v1/hullcam/{sessionId}/{camId}` for the Tower Desk `HullCamPanel`. | Tower-side hull-cam panel stays empty. Relay backs off silently with a long retry. |
| **kOS** | `kOS` | Recommended | Two independent integrations: (a) `TowerAcarsKosBridge.cs` writes ACARS messages into the kOS Archive (`Ships/Script/`) so KerboScript can read/send tower text via the auto-installed `acars.ks` / `acars_lib.ks`; (b) `TowerKosScreenAutoCapture.cs` mirrors **all** kOS terminal output to the web `KosScreenPanel` via reflection on `kOS.Module.kOSProcessor` (no compile-time dep on `kOS.dll`). | ACARS-from-kerboscript stops working; the web KosScreenPanel never fills. Web ACARS chat still flows normally. |
| **AvionicsSystems** (MAS / MOARdV) | `AvionicsSystems` | Recommended (alternate to RPM) | The MAS half of `KSCTowerCommRadioPtt.cs` / `TowerCommRadioFreqSync.cs` reads the same ASET COMM Radio persistents (`ASET_COMM_RADIO_PTT_PRESS`, `ASET_COMM_RADIO_ACTIVE_FREQ`) via MAS's `Get/SetPersistent` API instead of RPM's. | If your IVA is MAS-only (no RPM) you lose the in-cockpit PTT + freq sync from that pod. Other cockpits unaffected. |
| **Chatterer** | `Chatterer` | Optional — not recommended | `TowerChattererDuck.cs` mutes Chatterer (and ASET COMM fake `ATC_*` samples) while PTT is open so they do not bleed into your transmission. We do not use Chatterer for features — it is defensive only; live human ATC overlaps badly with simulated chatter, so most players leave it off. | Nothing required from Chatterer. CKAN lists it under `suggests` only so installs that already have it are handled; see `INTEGRATIONS.md`. |
| **ASET-Props** | `ASETProps` | Cosmetic / asset pack | Provides the visual model for `pb_KSCTOWER_mic_PTT` and the ASET COMM Radio prop whose persistents the comm-radio hooks watch. | The IVA PTT button shows as a missing prop in any cockpit that places it; the comm-radio integrations have nothing to listen to. |
| **ASET-Avionics** | `ASETAvionics` | Cosmetic / asset pack | The avionics-prop dependency of the ASET COMM Radio prop (lights, dial textures, etc.). | Same as above — broken visuals on the ASET radio prop. |
| **DE-IVAExtension** | `DE-IVAExtension` | Cosmetic / cockpit-specific | Required by `MM_AddTowerMicProp_DE_mk1Cockpit.cfg` (`:NEEDS[RasterPropMonitor&DE_IVAExtension]`) to splice the PTT prop into the Deadly Edition mk1 cockpit IVA at the position next to Chatterer's PTT. | That specific cockpit doesn't get the IVA PTT button. Other DE/RPM cockpits (which match different patches, or none yet) are unaffected. |

CKAN ships the catalog declaration roughly aligned to these tiers:

- `depends`: `ModuleManager`
- `recommends`: `ClickThroughBlocker`, `RasterPropMonitor`, `ASETProps`, `ASETAvionics`, `AvionicsSystems`, `kOS`, `HullcamVDSContinued`, `JustReadTheInstructions`
- `suggests`: `KSAIVAUpgrade`, `Reviva`, `FreeIva`, `kOSPropMonitor`, `VesselView`, `DE-IVAExtension`, `Kerbalism`, `Chatterer`

`Chatterer` is **not** recommended (same rationale as `INTEGRATIONS.md`); it appears in `suggests` so CKAN users who already run it get a known compatibility path, not as encouragement to install it.

`HullcamVDSContinued` and `kOS` are filed as `recommends` in CKAN (see
`ckan/KSCTowerNetwork.netkan`), not hard dependencies, because some
controllers/pilots prefer a leaner install.
