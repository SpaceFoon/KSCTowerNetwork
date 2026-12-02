# 1. Voice state model

Replace the thin `VoiceParticipantRow` in [web/src/voice/types.ts](../../../../web/src/voice/types.ts) with a richer normalized shape that every UI surface (and the alerts engine) consumes:

```ts
export type ConnectionState =
  | "disconnected"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "failed";

export type TrackPublishState =
  | "unpublished"
  | "publishing"
  | "published"
  | "muted"          // still published, but locally muted at source
  | "republishing"
  | "failed";

export type TrackSubscribeState =
  | "unsubscribed"
  | "subscribing"
  | "subscribed"
  | "muted-remote"   // remote pushed a mute
  | "muted-local"    // local user deafened/muted them
  | "stalled"        // subscribed but no audio frames > thresholdMs
  | "failed";

export type VoiceParticipantRow = {
  identity: string;             // LiveKit identity (= sessionId or userId)
  userId?: string;
  displayName?: string;
  callsign?: string;
  isLocal: boolean;
  isBot?: boolean;              // ATIS / system participants
  publish: TrackPublishState;
  subscribe: TrackSubscribeState;
  isSpeaking: boolean;
  speakingSinceMs?: number;
  inputLevelDbfs?: number;      // -60..0; updated at metering rate
  outputLevelDbfs?: number;
  // Per-(local user, remote) settings, persisted:
  localGainDb: number;          // -24..+12, default 0
  isMutedLocally: boolean;      // listener-side mute (deafen this person)
  // Diagnostics:
  lastFrameAtMs?: number;
  rtt?: number;                 // ms, from LiveKit conn quality if available
  packetLossPct?: number;       // 0..100, from LiveKit stats
  jitterMs?: number;
  connQuality?: "excellent" | "good" | "poor" | "lost";
};

export type RoomVoiceState = {
  roomName: string;
  worldFreq?: { worldId: string; airportId: string; freqId: string };
  conn: ConnectionState;
  reconnectAttempt: number;
  joinedAtMs?: number;
  selfPtt: { engaged: boolean; engagedSinceMs?: number };
  selfMicMuted: boolean;
  participants: VoiceParticipantRow[];
};
```

Reducer module `web/src/voice/voiceStateReducer.ts` consumes raw LiveKit events (`ConnectionStateChanged`, `ParticipantConnected/Disconnected`, `TrackPublished/Subscribed/Muted/Unmuted`, `ActiveSpeakersChanged`, `ConnectionQualityChanged`, `Reconnecting/Reconnected`) and produces a `RoomVoiceState`. UI subscribes via a `useVoiceState(roomName)` hook.

Plugin parallel: a small JSON status frame `VOICE_STATE` from the bridge to [TowerVoiceBridgeControl.cs](../../../../PluginSrc/TowerVoiceBridgeControl.cs) every 1 s with the same shape (subset of fields - no per-participant local gain since the plugin doesn't render that UI).

# 2. Metering

## Local mic metering

- Web: `MediaStreamAudioSourceNode` → `AnalyserNode` (or AudioWorklet for cleaner numbers). Sampled at 30 Hz, smoothed with a 3-frame attack / 6-frame release. Output dBFS.
- Plugin: capture-side ring buffer already exists in `TowerVoiceBridgeControl` (telemetry already touches this). Add an RMS computation per 33 ms window emitted to the GUI via `TowerRadioGui`.

## Incoming audio metering

- Per-participant: `AudioContext` analyser on each subscribed `RemoteAudioTrack`'s `MediaStream`. 30 Hz, dBFS, attached to `VoiceParticipantRow.outputLevelDbfs`.
- Aggregate "incoming" for plugin: bridge mixes pre-output and emits one RMS dBFS per 100 ms; plugin GUI shows one inbound bar.

## Why two meters

Tower needs to know: "Am I being heard? (input)" *and* "Is someone trying to talk to me? (output)" independently. Conflating them - common bug in our prototype - hides bad-cable / wrong-device problems.
