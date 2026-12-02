# 7. Mic test wizard

`web/src/components/MicTestWizard.tsx`. 4-step modal:

```
Step 1 - Pick microphone
   [ Built-in Microphone ▾ ]  (lists enumerateDevices() audioinput)
   [ Test capture ]

Step 2 - Sensitivity (level + noise gate)
   [Live VU bar -60 ──[●]── 0 dBFS]
   "Speak normally; the bar should peak around -12 to -6 dBFS."
   Preamp gain: [ slider -12 .. +24 dB, default 0 ]
   Noise gate threshold: [ slider -60 .. -20 dBFS, default -50 ]
   Suggested values shown live based on detected ambient noise + speech peaks.

Step 3 - Echo / loopback test
   "Click below; you'll hear yourself with a 1 s delay. If you hear an echo loop or
   feedback whine, switch to a headset before proceeding."
   [ Loopback test (10s) ]

Step 4 - Save
   Saved settings: device, preamp, gate, suppression on/off
   [ Apply ]
```

Persisted as `voice.mic.{userId}` in localStorage. Re-runnable from the comms panel. First-run on the lobby page if no saved settings.

# 8. Comms health diagnostics panel

`web/src/components/CommsHealthPanel.tsx`, mounted on [TowerDesk.tsx](../../../../web/src/pages/TowerDesk.tsx) and [VoiceDesk.tsx](../../../../web/src/pages/VoiceDesk.tsx). Compact card per active room with:

```
KSC TWR  ●●●●○  (good)
  Conn:    connected (joined 12:43Z, no reconns)
  Self:    publishing · TX off · -18 dBFS
  RTT:     34 ms     Loss: 0.1%     Jitter: 8 ms
  Inbound: 3 active (BOBCAT 7 -18, KIRBY -23, MUNFLYER 4 -52)
  Diag:    [ Run mic test ]  [ Force rejoin ]  [ Copy diagnostic bundle ]
```

Quality dots derive from LiveKit `connectionQuality` per local + lowest-quality remote.

# 9. Diagnostic bundle

"Copy diagnostic bundle" emits a JSON blob (no PII): browser, OS, audio devices (names + ids), current `RoomVoiceState`, last 60 s of metering snapshots, last 50 LiveKit events, current settings. User can paste into a bug report. Plugin parallel writes to `KSP_ROOT/Logs/voice-bundle-{timestamp}.json`.

# 10. Backend voice status surface (lightweight)

Backend doesn't *own* the voice state (LiveKit does), but it does expose a thin endpoint for external observability and for the alerts engine:

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/v1/voice/rooms/:room/participants` | List participants + their server-known state (connection quality from LiveKit webhook, last seen). |
| `GET` | `/v1/voice/health` | Aggregated counts: active rooms, participants, recent disconnect rate, recent reconnect rate. For admin dashboard + Phase 0 sign-off automation. |

Subscribes to LiveKit webhooks (`participant_joined/left`, `track_published/unpublished`, `room_started/finished`) to populate these. Janitor uses webhook misses + heartbeat to detect dead peers.

# 11. Alerts integration

Voice events that warrant the alerts feed (from [COMMS_SAFETY_PLAN.md](../COMMS_SAFETY_PLAN.md) shape):

| Event | Severity | Source |
|-------|----------|--------|
| Local mic publish failed after 5 reconnect attempts | warning | `voice-publish-failed` |
| User has been disconnected from a primary frequency >30 s | warning | `voice-disconnected` |
| Anti-feedback warning (mic+speaker same device, no headphones) | info | `voice-feedback-risk` |
| Stuck-mic detected (>15 s) | warning | (handled by [COMMS_SAFETY_PLAN.md](../COMMS_SAFETY_PLAN.md)) |
| Master output limiter clipped >3 times in 10 s | info | `voice-output-clip` |
| Zombie peer in room >120 s | info | `voice-zombie-peer` |

All carry `roomName` + `worldFreq` (when applicable) so cross-world tower views can decide to ignore.
