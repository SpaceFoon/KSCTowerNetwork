# Dev workflow

From `KSCTowerNetwork-dev/`:

```powershell
npm run install             # or plain npm install — same bootstrap
npm run dev                 # starts backend + web + bridge concurrently
                            # backend  127.0.0.1:48787
                            # web      127.0.0.1:45173 (proxies /v1 → 48787)
                            # bridge   127.0.0.1:47372 (PCM) + 47373 (CTL)
```

`npm run dev` uses `scripts/run-dev.mjs` to clear listeners on the selected
Windows dev ports and launch the three services. `scripts/dev-ports.mjs` reads
ignored `dev-ports.local.json`; without it, the stock ports above apply.
`dev:clean-ports` and individual `dev:*` commands use the same selection.
For WSL reservations and matching local plugin settings, see
[DEVELOPMENT.md](../../development/DEVELOPMENT.md#persistent-local-development-ports).

Plugin build (KSP must be **closed**, it locks the DLL):

```powershell
cd KSCTowerNetwork-dev
.\build-plugin.ps1
```

This compiles every file in `PluginSrc/` listed in the script's `$src` array
into `GameData/KSCTowerNetwork/Plugins/KSCTowerNetwork.Client.dll`, then runs
the GameData hygiene check (see [repo-layout.md](repo-layout.md)).

Voice bridge runtime build (regenerates `PluginData/bridge-runtime/`):

```powershell
cd KSCTowerNetwork-voice-bridge\voice-bridge
.\scripts\build-bridge-runtime.ps1 -NodeExePath "<path to node.exe>"
```

End-user release ZIP:

```powershell
cd KSCTowerNetwork-voice-bridge\voice-bridge
.\scripts\package-release.ps1 -KspManagedPath "<KSP>/KSP_x64_Data/Managed" # client + server
```

## Test login presets (dev)

Local `backend/.env.development` (from `.env.example`) has three accounts:

| Email | Password | Role |
|---|---|---|
| `admin@ksc.local` | `admin12345` | owner |
| `controller@ksc.local` | `controller12345` | controller |
| `pilot@ksc.local` | `pilot12345` | pilot |

The web LoginPage exposes them in a dropdown (see `VITE_DEV_LOGIN_PRESETS`).

## Two-tab voice testing

With `DEV_OPEN_AUTH=1` and `DEV_VOICE_IDENTITY_HEADER=x-ksc-voice-identity`,
each browser tab can introduce itself as a different identity by filling the
"Dev voice id" box on the Voice panel (e.g. `pilot1` and `tower1`). Align
`pilotUserId` / `assignedTowerUserId` on the session record so both can
publish.
