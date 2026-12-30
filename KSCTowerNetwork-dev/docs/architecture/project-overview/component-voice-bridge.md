# Voice bridge (`KSCTowerNetwork-voice-bridge/voice-bridge/`)

`src/roomLifecycle.ts` preserves the bridge's subscription and disconnect handlers
when the SDK clears listeners on explicit disconnect, allowing channel retuning
and subsequent reconnects to reuse the same room. `test/roomLifecycle.test.ts`
covers successful, no-op, and failed disconnects. The dependency compatibility
review is recorded in [VOICE_BRIDGE.md](../components/VOICE_BRIDGE.md#upgrade-compatibility-review-2026-10-10).

- Node app (~1,000 LOC across `src/`) that joins LiveKit as a fixed identity (default
  `ksp_bridge`) and bridges audio in two halves:
  - **Downlink** (room → KSP): mixes all subscribed remote audio tracks
    (`AudioMixer` from `@livekit/rtc-node`) into one s16le mono 48 kHz stream
    and broadcasts to any TCP client connected on `127.0.0.1:47372`. Header
    line: `TOWER_PCM s16le 48000 mono\n`.
  - **Uplink (PTT only)**: TCP control commands `MIC_ON` / `MIC_OFF` on
    `127.0.0.1:47373` are forwarded as a LiveKit data-channel JSON packet
    `{type:"ksp_ptt", on:bool, from:"ksp_bridge"}`. The web tab listens for
    that packet and toggles its own browser mic. This deliberately avoids
    bundling a native mic-capture lib (PortAudio's segfault handler used to
    crash @livekit/rtc-node).
- Watchdog: `KSP_WATCHDOG=1` polls `tasklist` for `KSP_x64.exe` every 5 s; if
  KSP has been gone for 3 polls (~15 s) the bridge cleanly disconnects and
  exits. The plugin also `taskkill`s the child process on KSP quit.
- Reconnect: handles `RoomEvent.Disconnected` with token refresh + exponential
  backoff (capped at 30 s).
- Token fetch: `POST {TOWER_API_BASE}/session/{SESSION_ID}/livekit-token`
  with `Authorization: Bearer $KSC_VOICE_BRIDGE_TOKEN` (HTTPS; without a token, a dev-only `x-ksc-voice-identity` header that production refuses), retried up to 40× at 1 s
  interval (covers the case where the bridge starts before the backend is up).

The shipped runtime in `GameData/KSCTowerNetwork/PluginData/bridge-runtime/`
includes a portable Windows x64 `node.exe` so end users do not need to install
Node.
