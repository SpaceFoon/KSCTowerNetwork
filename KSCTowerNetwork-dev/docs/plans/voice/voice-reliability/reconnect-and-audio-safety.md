# 5. Reconnect and stale-participant handling

## Reconnect

- Listen for LiveKit `Reconnecting` / `Reconnected` / `Disconnected(reason)` events.
- `voiceStateReducer` flips `conn` accordingly; UI shows a non-modal banner during `reconnecting` and a toast on success.
- Reconnect attempts are bounded: 5 attempts with backoff (1s, 2s, 4s, 8s, 16s); after 5 failed, `conn` becomes `failed` and a "Rejoin" button appears.
- Reconnect path always re-publishes the local mic with the same constraints (selected device, sample rate, `noiseSuppression: false` if Kerbalizer is on - the OS's NS conflicts with our radio DSP), and re-subscribes per stored preferences.
- During `reconnecting`, local input metering keeps running so the user knows the mic itself isn't dead; output meters freeze at last value.

## Stale-participant detection

- A `stalled` subscribe-state fires when no audio frame for that subscribed track for >5 s. UI shows the row with a faint amber dot + tooltip; metering shows -∞ dBFS.
- Auto-resub at 10 s (`unsubscribe → subscribe`).
- If still stalled at 30 s, the participant is marked `failed` and slides to the bottom of the list (kept visible because they're still officially in the room, but de-emphasized).
- "Zombie" peers (LiveKit reports them as connected but they've been silent + zero metadata for >120 s) trigger an `info`-severity alert via [COMMS_SAFETY_PLAN.md](../COMMS_SAFETY_PLAN.md) so a tower can decide to ack & ignore.

## Server-side cleanup

- Backend `livekit.ts` already issues tokens. Add a periodic janitor (every 60 s) that lists room participants and forcibly disconnects any whose last-known activity (per LiveKit `ParticipantInfo.joined_at` + zero published-tracks update) exceeds 5 minutes. Logged.

# 6. Audio safety pipeline

One canonical chain on each side:

## Capture (publish) chain

1. `getUserMedia` with explicit constraints: `echoCancellation: true`, `noiseSuppression: !kerbalizerEnabled`, `autoGainControl: false`, `sampleRate: 48000`.
2. `AnalyserNode` (input meter, 30 Hz).
3. **Noise gate.** Threshold default -50 dBFS, attack 5 ms, release 150 ms. Hard mute below threshold to prevent open-mic noise floor flood. Configurable.
4. **Preamp gain.** -12..+24 dB, default 0; user-set via mic test wizard.
5. **Optional Kerbalizer chain** ([VOICE_IMPLEMENTATION_PLAN.md](../../../archive/VOICE_IMPLEMENTATION_PLAN.md) - radio filter + compander).
6. `MediaStreamDestination` → publish to LiveKit.

## Receive (playback) chain (per participant)

1. LiveKit `RemoteAudioTrack` → `MediaStreamSource`.
2. `AnalyserNode` (output meter, 30 Hz).
3. **Optional inbound Kerbalizer DSP** if user has "Kerbalize incoming" on (per-participant or master).
4. **Optional squelch tail** ([SQUELCH_TAIL_PLAN.md](../SQUELCH_TAIL_PLAN.md)) chained after Kerbalizer.
5. **Per-participant gain** (from settings).
6. → mixed bus.

## Master output chain (after mixing)

1. **Master gain** (one slider for the whole voice mix).
2. **Master limiter.** Brick-wall at -1 dBFS, 1 ms attack, 50 ms release. Prevents Mayday-shouts and DSP tail spikes from driving the output above 0 dBFS regardless of any per-participant slider.
3. **Anti-feedback rule.** If the device that captures the mic is also the device that plays output AND headphones aren't detected, on first detection emit a `warning` alert ("Speakers + mic on same device may feed back"). Continues to play - we don't silently disable - but the controller is told.
4. → `AudioContext.destination`.

## Plugin parallel

[TowerVoicePlayback.cs](../../../../PluginSrc/TowerVoicePlayback.cs) has the receive side; extend with the same noise gate / limiter on capture and the master limiter on playback. Use Unity's `AudioMixer` for the master with a `Limiter` effect.
