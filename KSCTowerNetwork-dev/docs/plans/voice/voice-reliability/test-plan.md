# Test plan

- 20+ minutes of active comms, no audio freeze in plugin or web (Phase 0 exit criterion from roadmap).
- Voice connect/disconnect recovery in <5 s under transient WiFi drop (roadmap exit criterion).
- VU bars update visually within 100 ms of speech onset.
- PTT release does not cut syllables ≤ 200 ms after key release (verified by record + waveform inspect).
- Held PTT while tower force-mutes → indicator turns amber + tooltip shows reason.
- Per-participant mute persists across reconnect.
- Disconnect a participant's network for 8 s → row goes `stalled`; reconnects within 12 s; row recovers without local user action.
- Pull mic mid-call → publish-failed banner + Rejoin button; rejoining re-publishes with the same constraints.
- Speak at 0 dBFS into mic → published audio does not exceed -1 dBFS at any subscriber.
- Open mic in noisy room with gate at -50 → background noise audibly suppressed, voice intact.
- Mic + speaker on same device, no headphones → anti-feedback `info` alert lands once per session.
- Mic test wizard end-to-end <60 s.
- Diagnostic bundle parseable, contains the documented fields, no PII (no transcripts, no cookies, no audio).
- Backend `/v1/voice/health` reflects 5+ active rooms within 5 s of changes.
- Two browsers + plugin in one room: state, mute, gain, PTT consistent across all three.
- Multi-room (Phase 5 of [per-frequency-channels](../per-frequency-channels/README.md)): mute on Tower freq does not affect Ground freq.
