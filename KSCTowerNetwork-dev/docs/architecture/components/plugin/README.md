# KSP plugin

C# DLL loaded by KSP at startup. Built from `KSCTowerNetwork-dev/PluginSrc/`.
Compiled into `GameData/KSCTowerNetwork/Plugins/KSCTowerNetwork.Client.dll` by
`build-plugin.ps1`.

> ⚠️ **KSP must be closed when running `build-plugin.ps1`.** Unity holds an
> open file handle on the loaded DLL.

- [server-login-and-mods.md](server-login-and-mods.md): Server selection, in-game login flow, required mods
- [source-rules-and-build.md](source-rules-and-build.md): What loads, source files, hard rules, settings, building
- [listen-ui-and-tests.md](listen-ui-and-tests.md): ON AIR/BRIDGE/AUDIO UI and its automated tests
- [telemetry-hullcam-and-photos.md](telemetry-hullcam-and-photos.md): Telemetry publisher, HullCam relay, craft photo relay
- [kos.md](kos.md): kOS bridge, screen mirror, interactive terminal future work
