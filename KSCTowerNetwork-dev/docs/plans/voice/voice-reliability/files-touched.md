# Files touched

**Backend (new)**

- `backend/src/services/livekitWebhook.ts` - subscribe to LiveKit room/participant/track webhooks; populate cache + emit alert hooks.
- `backend/src/services/voiceJanitor.ts` - 60 s sweep for stale peers.
- `backend/src/services/voiceHealth.ts` - aggregate counts for `/v1/voice/health`.

**Backend (edits)**

- [backend/src/services/livekit.ts](../../../../backend/src/services/livekit.ts) - export `forceDisconnect(participantId)`; existing token issuer unchanged.
- [backend/src/routes/api.ts](../../../../backend/src/routes/api.ts) - `/v1/voice/rooms/:room/participants`, `/v1/voice/health`, webhook receiver.
- `backend/src/config/env.ts` - `VOICE_JANITOR_INTERVAL_MS`, `VOICE_JANITOR_STALE_MS`, webhook signing secret.

**Web (new)**

- `web/src/voice/voiceStateReducer.ts`.
- `web/src/voice/useVoiceState.ts`.
- `web/src/voice/PttController.ts`.
- `web/src/voice/audioGraph.ts` - canonical capture + receive + master chain.
- `web/src/voice/noiseGate.ts` - AudioWorklet processor + AnalyserNode fallback.
- `web/src/voice/limiter.ts` - master limiter.
- `web/src/voice/antiFeedback.ts` - device-pair detection.
- `web/src/components/MicTestWizard.tsx`.
- `web/src/components/CommsHealthPanel.tsx`.
- `web/src/components/ParticipantRow.tsx` - canonical row, replaces inline rendering.
- `web/src/components/TxIndicator.tsx`.
- `web/src/components/VuMeter.tsx`.

**Web (edits)**

- [web/src/voice/types.ts](../../../../web/src/voice/types.ts) - new state shape.
- [web/src/voice/livekit.ts](../../../../web/src/voice/livekit.ts) - hook reducer to all relevant events.
- [web/src/session/SessionVoicePanel.tsx](../../../../web/src/session/SessionVoicePanel.tsx) - swap to `ParticipantRow`, mount VU + gain + mute, mount TxIndicator.
- [web/src/pages/VoiceDesk.tsx](../../../../web/src/pages/VoiceDesk.tsx) - mount `CommsHealthPanel`, expanded participant view.
- [web/src/pages/TowerDesk.tsx](../../../../web/src/pages/TowerDesk.tsx) - mount compact `CommsHealthPanel`.
- web/src/pages/RoomPage.tsx - first-run wizard banner.

**Plugin (edits)**

- [PluginSrc/TowerVoiceBridgeControl.cs](../../../../PluginSrc/TowerVoiceBridgeControl.cs) - emit `VOICE_STATE` JSON every 1 s; honor `force-mute`; align PTT hangover.
- [PluginSrc/TowerVoicePlayback.cs](../../../../PluginSrc/TowerVoicePlayback.cs) - master limiter via Unity AudioMixer; per-remote gain dictionary read.
- [PluginSrc/TowerVoiceAutoConnect.cs](../../../../PluginSrc/TowerVoiceAutoConnect.cs) - bounded reconnect with backoff; align attempt counts.
- [PluginSrc/TowerRadioGui.cs](../../../../PluginSrc/TowerRadioGui.cs) - input + inbound VU bars; TX indicator visuals; quick mute/deafen rows.
- [PluginSrc/TowerModSettings.cs](../../../../PluginSrc/TowerModSettings.cs) - mic preamp, gate threshold, transmit mode, PTT key, per-remote gain map, mute map.

**Voice bridge (edits)**

- [KSCTowerNetwork-voice-bridge/voice-bridge/src/bridge.ts](../../../../../KSCTowerNetwork-voice-bridge/voice-bridge/src/bridge.ts) - capture/receive RMS emit; subscribe LiveKit data messages for `force-mute` already covered in [COMMS_SAFETY_PLAN.md](../COMMS_SAFETY_PLAN.md); add bounded queue on PCM in/out with explicit drop-counter; expose drop counters in heartbeat.

**Cross-link**

- Update [REAL_TOWER_ROADMAP.md](../../REAL_TOWER_ROADMAP.md) section 1 to point at this doc and note the Phase 0 stabilization gate is owned by it.
- Update [VOICE_IMPLEMENTATION_PLAN.md](../../../archive/VOICE_IMPLEMENTATION_PLAN.md) to point at this doc as the authoritative source for state model + safety pipeline.
- Update [per-frequency-channels](../per-frequency-channels/README.md) to note that multi-room voice state inherits the per-room shape defined here.
- Update [COMMS_SAFETY_PLAN.md](../COMMS_SAFETY_PLAN.md) to note that `force-mute` is implemented inside the canonical PTT/transmit-state owner from here.
- Update [SQUELCH_TAIL_PLAN.md](../SQUELCH_TAIL_PLAN.md) to note placement after Kerbalizer in the canonical receive chain defined here.
