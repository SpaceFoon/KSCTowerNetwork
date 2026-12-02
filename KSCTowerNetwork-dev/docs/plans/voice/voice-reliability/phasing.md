# Phasing

## Phase 0 - Foundation: state model + reducer

- New `voiceStateReducer.ts` + `useVoiceState()` hook.
- Replace existing `VoiceParticipantRow` consumers with the new shape.
- No new UI yet; existing surfaces just consume the richer state.

Exit: `useVoiceState("test-room")` returns a `RoomVoiceState` that updates on every LiveKit event in <100 ms.

## Phase 1 - Metering

- AnalyserNode per local mic + per remote track, 30 Hz, dBFS.
- `inputLevelDbfs` / `outputLevelDbfs` populated on rows.
- VU bars on every participant row (compact mode = thin colored bar; expanded = 12-segment LED-style).
- Plugin parallel: input + aggregate inbound dBFS in [TowerRadioGui.cs](../../../../PluginSrc/TowerRadioGui.cs).

Exit: speaking visibly moves the bar at 30 Hz with no audible glitch.

## Phase 2 - PTT + transmit semantics

- `PttController` singleton + key handler with debounce/hangover.
- Three modes (open / ptt / latch) selectable from preferences.
- TX indicator with the three-state semantic (off / TX / TX-but-blocked).
- Plugin keybind already exists; align hangover + indicator visuals.

Exit: PTT in a room with two browsers + plugin works correctly; release-trim avoids cut syllables; held-but-blocked state fires when muted by tower.

## Phase 3 - Per-participant gain + mute/deafen + persistence

- `GainNode` per remote track + persisted settings.
- Mute (deafen) toggle, keep subscription alive.
- Hotkeys `M` / `Shift+M` / `Alt+M`.
- Settings UI in expanded participant row.
- Plugin: per-remote-identity gain dictionary in [TowerModSettings.cs](../../../../PluginSrc/TowerModSettings.cs).

Exit: muting a participant + reconnecting + rejoining preserves the mute.

## Phase 4 - Reconnect + stale-participant handling

- Bounded reconnect with backoff, banner during, toast on success, "Rejoin" button on failed.
- `stalled` detection at 5 s, auto-resub at 10 s, mark failed at 30 s.
- Server-side janitor (60 s sweep, 5 min stale threshold).
- Webhook subscription on backend.

Exit: mid-call WiFi drop recovers transparently within 10 s; pulled USB mic shows "publish failed" with a Rejoin button.

## Phase 5 - Audio safety + master chain

- Capture-side noise gate with sane defaults.
- Master limiter (brick-wall -1 dBFS).
- Anti-feedback detection on first device pair.
- All three on plugin via Unity AudioMixer.

Exit: shouting "MAYDAY" doesn't peg output; quiet tower room doesn't bleed mic noise.

## Phase 6 - Mic test wizard + comms health panel

- 4-step wizard mounted on lobby first-run + accessible from comms panel anytime.
- `CommsHealthPanel` on TowerDesk + VoiceDesk.
- Diagnostic bundle export.

Exit: a new user can go from "no idea if my mic works" to "verified at -12 dBFS peaks, gate at -50, no echo" in under 60 s.

## Phase 7 - Backend status surface + alerts integration

- `/v1/voice/rooms/:room/participants` and `/v1/voice/health`.
- LiveKit webhook handler.
- Alert emit hooks for the six listed events.

Exit: roadmap §1 deliverables complete; Phase 0 stabilization gate clears.
