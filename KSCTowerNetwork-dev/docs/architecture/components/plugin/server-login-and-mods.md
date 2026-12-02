# Server selection and login

The Tower toolbar button opens **Tower login** when signed out, including from
the main menu. Pilots enter **Server address** and their account credentials.
Bare hosts/IPs use HTTPS; explicit URLs support HTTP and custom ports. Root URLs
gain `/v1`, while supplied API paths are preserved. The optional advanced web
desk address supports separate website/API deployments.

The chosen API and web address are saved in `auth.cfg` and override config-file
defaults on later launches. Log out and reopen Tower login to change servers.
Changing the API clears the previous login/role and room, stops its voice bridge,
and uses the new host for UDP with HTTP fallback. Successful login restarts the
bundled bridge/listen path and room adoption; `TowerSessionAutoCall` persists
across scenes and cancels its previous requests when the login changes.

`plugin-tests/run-server-address-tests.ps1` covers the pure URL normalization
under .NET Framework, including IPv4/IPv6, proxy paths, custom ports, separate
web origins and invalid addresses. Add `-KspManagedPath "<KSP>/KSP_x64_Data/Managed"`
after building the plugin to also check the real KSP ConfigNode save/load round
trip and malformed stored addresses. Release packaging runs both suites.
Live KSP acceptance is still needed for the window and server switch flow.

## Login flow (in-game)

`TowerLoginGui` walks the user through:

1. Open a browser to the configured backend's web URL.
2. Log in to the web UI as the role-bearing account.
3. Click "Pair plugin" → web mints a one-time exchange code (8+ chars).
4. Type that code into the in-game GUI.
5. Plugin POSTs `/v1/auth/plugin/exchange { code }` → backend returns a
   long-lived `plugin_session` JWT.
6. Plugin stores it via `TowerSecureStore`.

Subsequent KSP launches reuse the stored JWT — no login UI on second run.
`/v1/auth/me` is called on connect to sanity-check the token; if 401, the
plugin clears the cache and reopens the login GUI.

## KSP mod dependencies

The plugin DLL detects every external mod by reflection — none of them are a
hard load-time dependency, so a player with only `KSCTowerNetwork` + the bridge
runtime gets a working tower client, just with fewer integrations. The CKAN
listing (`ckan/KSCTowerNetwork.netkan`) is the source of truth; [mod-dependencies.md](../../project-overview/mod-dependencies.md)
has the full per-mod table. Quick map of which source files care:

| Mod (CKAN id) | Tier | Source files that touch it | Behavior with mod absent |
|---|---|---|---|
| `ModuleManager` | Required for `Patches/` | `GameData/KSCTowerNetwork/Patches/*.cfg` (`MM_HookCommRadio`, `MM_AddTowerMicProp_DE_mk1Cockpit`) | Patches silently skipped; DLL loads, toolbar/HUD/voice all work, but the IVA PTT prop never spawns. |
| `RasterPropMonitor` | Recommended | `KSCTowerRpmMic.cs` (RPM `JSIActionGroupSwitch` IVA prop), RPM half of `KSCTowerCommRadioPtt.cs` + `TowerCommRadioFreqSync.cs` (`{Get,Set}PersistentVariable`) | No IVA PTT button, no IVA frequency dial sync. Toolbar `R`-key PTT still works. |
| `HullcamVDSContinued` | Recommended | `TowerHullCamRelay.cs` (HTTP poll of `127.0.0.1:8080`, JPEG POST to `/v1/hullcam/{sid}/{camId}`) | Tower Desk `HullCamPanel` stays empty; relay backs off silently with long retry. |
| `kOS` | Recommended | `TowerAcarsKosBridge.cs` (file mailbox in `Ships/Script/`, auto-installs `acars.ks` + `acars_lib.ks`); `TowerKosScreenAutoCapture.cs` (reflection on `kOS.Module.kOSProcessor` → `IScreenBufferLine.LastChangeTick` diff → `/v1/session/{sid}/kos-screen`) | ACARS-from-kerboscript inert; web `KosScreenPanel` never fills. Plain web ACARS unaffected. |
| `AvionicsSystems` (MAS) | Recommended (RPM alternate) | MAS half of `KSCTowerCommRadioPtt.cs` + `TowerCommRadioFreqSync.cs` (`{Get,Set}Persistent`) | If your IVA is MAS-only, that pod loses in-cockpit PTT + freq sync. Other pods unaffected. |
| `Chatterer` | Optional — not recommended | `TowerChattererDuck.cs` (PTT ducking; optional full-flight mute via `blockChattererInFlight` in `settings.cfg`) | Not required. If absent, tower voice works the same. If present, ducking avoids bleed-through; live ATC is usually clearer with Chatterer off — see `INTEGRATIONS.md`. |
| `ASET-Props` | Cosmetic asset pack | Ships the visual model for `pb_KSCTOWER_mic_PTT` and the ASET COMM Radio prop whose persistents the comm-radio hooks watch. | IVA PTT button shows as a missing prop in any cockpit that places it. |
| `ASET-Avionics` | Cosmetic asset pack | Avionics-prop dependency of the ASET COMM Radio prop (lights, dial textures). | Broken visuals on the ASET radio prop. |
| `DE-IVAExtension` | Cosmetic / cockpit-specific | `MM_AddTowerMicProp_DE_mk1Cockpit.cfg` is gated `:NEEDS[RasterPropMonitor&DE_IVAExtension]`. | DE mk1 cockpit doesn't get the IVA PTT button. |

Hard rule when adding a new mod integration: keep the dependency optional. Use
`Type.GetType` / `Assembly.GetTypes` to look the API up at runtime, cache the
`MethodInfo`, and bail out cleanly if it's missing. **Do not** add a hard
project reference to a third-party mod's DLL — the build-plugin script doesn't
ship those, and players who don't run that mod would crash on load.
