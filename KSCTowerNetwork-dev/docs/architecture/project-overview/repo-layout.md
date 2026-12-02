# Repo layout — three trees on one disk

This source snapshot has fresh Git history. Root README, LICENSE, NOTICE.md, and
REPOSITORY_SETUP.md document its scope and publication status. DLLs, compiled
bridge runtime files, portable Node, user settings, and auth/invite stores are
local build/runtime outputs rather than tracked source. Optional chart bundles, font binaries and cached game maps are excluded. Server owners can install charts separately; see AEROCHART_REFERENCE.md. Earth topo adaptations retain CC BY-SA 4.0.
The runtime layout below describes a built installation, not a fresh clone.

The KSP install root contains **three separate trees** that work together:

```
<KSP root>/
├── GameData/KSCTowerNetwork/                  ← (1) RUNTIME install  (what KSP loads)
│   ├── Plugins/KSCTowerNetwork.Client.dll       compiled C# plugin
│   ├── Patches/*.cfg                            ModuleManager patches
│   ├── Props/                                   IVA props (RPM mic PTT)
│   ├── Scripts/{acars.ks, acars_lib.ks}         kOS scripts auto-deployed
│   └── PluginData/
│       ├── settings.cfg                         user-edited config
│       ├── settings.example.cfg                 template, never overwritten
│       ├── auth.cfg                             persisted login token + beacon
│       └── bridge-runtime/
│           ├── start-bridge.cmd                 launcher
│           ├── node/node.exe                    bundled portable Node x64
│           └── app/dist/bridge.js               compiled voice-bridge
│
├── KSCTowerNetwork-dev/                       ← (2) DEV WORKSPACE  (sources, NOT loaded by KSP)
│   ├── PluginSrc/*.cs                           C# plugin sources
│   ├── backend/                                 Express + TS API (Node)
│   ├── web/                                     Vite + React SPA
│   ├── build-plugin.ps1                         compiles PluginSrc → Plugins/*.dll
│   ├── package.json                             `npm run dev` runs all three
│   ├── *_PLAN.md / *_CATALOG.md / AUDIT.md      design docs (this file's siblings)
│   └── project-overview/                        ← this folder
│
└── KSCTowerNetwork-voice-bridge/              ← (3) VOICE BRIDGE source
    └── voice-bridge/
        ├── src/bridge.ts                        Node app: LiveKit ↔ TCP PCM/PTT
        └── scripts/
            ├── build-bridge-runtime.ps1         compiles + stages into (1)
            └── package-release.ps1              delegates to the two-package release builder
```

The dev workspace `KSCTowerNetwork-dev/` and `KSCTowerNetwork-voice-bridge/`
are deliberately **outside** `GameData/`. KSP scans every file in `GameData/`
on boot — node_modules, source, READMEs, and large loose assets would each add seconds to
load and break the localizer. `build-plugin.ps1` enforces this with a hygiene
check that fails the build if anything other than `Plugins/`, `Patches/`,
`Props/`, `PluginData/`, `Localization/`, or `Scripts/` appears under
`GameData/KSCTowerNetwork/`.

> Naming nit: `KSCTowerNetwork-voice-bridge/` contains *another* folder
> `voice-bridge/` inside it. The inner one is what's actually used. The outer
> level has its own `package.json` for legacy reasons (single-file `src/bridge.ts`
> kept around). Always operate on the inner `voice-bridge/voice-bridge/`.
