# Plugin `settings.cfg`

Lives at `GameData/KSCTowerNetwork/PluginData/settings.cfg`. Template:
`settings.example.cfg`. **`settings.cfg` is gitignored** so player edits
survive mod updates. Pilots normally enter **Server address** in the in-game
Tower login window. That choice is persisted in `auth.cfg` and overrides the
backend/web defaults below without rewriting `settings.cfg`.

Top-level node: `KSCTOWERNETWORK { … }`. Keys:

## Backend connection

| Key | Default | Notes |
|---|---|---|
| `towerApiHost` | `127.0.0.1` | Hostname only. **Do not include scheme**; KSP's ConfigNode parser treats `//` as a comment. |
| `towerApiPort` | `48787` | `443` for TLS. |
| `towerApiPath` | `/v1` | |
| `towerApiTls` | `False` | `True` to use `https`/`wss`. |

## Live UDP transport (plugin)

These settings support local development only. Authenticated plugin traffic
uses HTTPS and does not require an inbound UDP firewall rule. See
[ARCHITECTURE.md → Ports, firewall, live transport](../../ARCHITECTURE.md#ports-firewall-and-live-transport).

| Key | Default | Notes |
|---|---|---|
| `useUdpLiveTransport` | `False` | Keep disabled for normal use. Authenticated UDP is disabled; use HTTPS. |
| `liveUdpHost` | `127.0.0.1` | Target for UDP datagrams (often same host as `towerApiHost`). |
| `liveUdpPort` | `48788` | Must match backend `LIVE_UDP_PORT`. |
| `liveUdpTimeoutMs` | `500` | Send timeout; clamped `100..30000` at load. |
| `liveUdpFallbackHttp` | `True` | When `True`, failed UDP attempts retry over normal HTTPS/HTTP routes. |

## Session

| Key | Default | Notes |
|---|---|---|
| `sessionId` | `dev-shared` | Backend room name suffix. |

## Local voice plumbing

| Key | Default | Notes |
|---|---|---|
| `voiceListenHost` | `127.0.0.1` | Bridge → KSP PCM. |
| `voiceListenPort` | `47372` | |
| `voiceListenVolume` | *(unset)* | Optional **0…1** helmet listen gain seed (`1` = full). Read when `settings.cfg` loads; then **Plugin `auth.cfg`** (below) is merged and **overrides** this key when `voiceListenVolume` exists there (typical after the player uses the in-game **VOL** button). If `settings.cfg` is missing or unreadable, in-memory defaults apply and **`auth.cfg` is still loaded** so volume and JWT persist. |
| `voiceCtlHost` | `127.0.0.1` | KSP → bridge control. |
| `voiceCtlPort` | `47373` | |

## UX

| Key | Default | Notes |
|---|---|---|
| `pushToTalkKey` | `R` | KeyCode name. |
| `skipTowerLogin` | `False` | If `True`, no login UI and no bearer is sent (dev backends with `DEV_OPEN_AUTH` only). |
| `rememberTowerEmail` | `True` | Pre-fills email field. |
| `persistTowerSessionToken` | `True` | Save `plugin_session` JWT to `auth.cfg` via `TowerSecureStore`. |
| `autoConnectDelaySeconds` | `2.5` | (code default; `settings.example.cfg` ships `3`) Delay before auto voice connect (seconds, clamped `0..60` at load). |
| `autoConnectVoiceListen` | `True` | Auto-open the PCM downlink at game start. |
| `autoBridgeMicAfterListen` | `False` | Auto-arm PTT path after listen connects (rare). |
| `blockChattererInFlight` | `True` | When `True`, Chatterer + ASET `ATC_*` clips stay muted for the entire Flight scene (`TowerChattererDuck`). When `False`, only PTT-based ducking applies. |

## Voice bridge auto-launch

| Key | Default | Notes |
|---|---|---|
| `autoStartVoiceBridge` | `False` | Code default is `False`; `settings.example.cfg` ships `True`. |
| `bridgeExecutable` | `GameData/KSCTowerNetwork/PluginData/bridge-runtime/start-bridge.cmd` | |
| `bridgeWorkingDirectory` | `GameData/KSCTowerNetwork/PluginData/bridge-runtime` | |
| `bridgeArguments` | empty | |
| `bridgeEnv_*` | none | Only `bridgeEnv_PCM_HOST`, `_PCM_PORT`, `_CTL_HOST`, `_CTL_PORT` and `_BRIDGE_IDENTITY` are forwarded to the spawned bridge; other keys are ignored. The runtime expects at least `bridgeEnv_BRIDGE_IDENTITY = ksp_bridge`. |

## HullCam relay

Bridges JRTI's local HTTP listener into the tower backend. See
[backend → HullCam pipeline](../../components/backend/hullcam-transport-and-limits.md#hullcam-pipeline) for the
server-side limits these knobs interact with.

| Key | Default | Notes |
|---|---|---|
| `enableHullCamRelay` | `False` | Master toggle. Off by default — opt-in because it touches an external mod and consumes uplink. Player-facing on/off is the **HULL** switch on the cockpit radio panel, persisted to `auth.cfg`. |
| `hullCamFps` | `1` | Snapshot cadence. Clamped to `1..2` at load. The backend rate-limits to `5 fps/user` server-side regardless. |
| `hullCamJrtiBaseUrl` | `http://127.0.0.1:8080` | JRTI's **local HTTP** listener (`StreamPort` in JRTI's settings). Must be a URL that passes `LooksLikeHttpUrl` — in practice that is **`http://` on loopback** because JRTI does not offer HTTPS. This is unrelated to whether your **tower `ApiBaseUrl`** is `https://` in production. Quote the value or use the `host`/`port`/`path` style — KSP's ConfigNode parser strips after `//`. |
| `hullCamMaxBytes` | `192000` | Plugin-side ceiling on per-frame upload; oversize frames are dropped client-side so we don't round-trip a payload the backend will 413 anyway. Valid range `8000..524288` (8 KB to 512 KB). The **server** caps incoming bodies at 192 KB regardless — leaving headroom above that here is harmless but pointless. |

## kOS bridge

| Key | Default | Notes |
|---|---|---|
| `kosBridgeEnabled` | `True` | Set `False` to fully disable kOS Archive reads/writes. |
| `kosBridgeArchivePath` | `Ships/Script` | Folder under the kOS Archive root. Used by the ACARS bridge. |
| `kosBridgeAutoInstallScript` | `True` | Drops `acars.ks` / `acars_lib.ks` once. |
| `kosBridgePollSeconds` | `3` | ACARS mailbox poll cadence. |

## kOS screen mirror

Hands-free auto-capture — `TowerKosScreenAutoCapture` reflectively walks every
active `kOS.Module.kOSProcessor` part each tick and forwards changed terminal
lines to the web Tower desk's `KosScreenPanel`. No script-side opt-in, no
mailbox file. See [plugin](../../components/plugin/kos.md#kos-screen-mirror) for the diff /
dedupe / reflection details.

There's no `settings.cfg` knob for this in the typical install — the player-facing
on/off is the **KOS** switch on the cockpit radio panel, persisted to `auth.cfg`
as `kosScreenStreamActive` (defaults true). For headless / scripted setups you
can pre-seed the value in `settings.cfg`:

| Key | Default | Notes |
|---|---|---|
| `kosScreenStreamActive` | `True` | Initial state of the cockpit KOS toggle. Set `False` to start with the kOS-screen mirror off. The legacy key `kosScreenEnabled` is still read as a fallback so older `settings.cfg` files keep working. |
