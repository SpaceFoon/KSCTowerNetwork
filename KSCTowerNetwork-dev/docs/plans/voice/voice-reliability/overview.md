# Voice Reliability and Tower Audio UX - Plan

> **World scoping:** Voice transport (LiveKit rooms, mic capture, mixing, metering, PTT) is world-agnostic per [WORLD_AND_TIME_MODEL.md](../../../architecture/WORLD_AND_TIME_MODEL.md). The *frequency identity* a user is tuned to is `(worldId, airportId)`-scoped via [per-frequency-channels](../per-frequency-channels/README.md), but the audio-stack guarantees in this plan apply uniformly to every room a user joins.

## Purpose

[REAL_TOWER_ROADMAP.md](../../REAL_TOWER_ROADMAP.md) section 1 - the Phase 0 stabilization gate. Tower operations *fail immediately* if comms are unreliable, ambiguous, or dangerously loud; this plan turns the existing prototype's "voice mostly works" into a deterministic, observable, recoverable audio stack that the rest of the feature plans (ATIS, per-frequency channels, comms safety, ground seat, handoff) can safely build on.

Six concrete capabilities to land:

1. **Deterministic voice state model.** One state machine, one shape, every surface (web + plugin + bridge) reads from it.
2. **Reliable metering.** Independent local-mic and incoming-audio level meters, sampled at the right rate to be useful, not vanity bars.
3. **PTT and press-to-mute.** First-class transmit semantics with hardware key + UI button + plugin keybind, all converging on the same publish state.
4. **Per-participant gain + mute/deafen.** Per-row volume and instant cut-off, persisted across reconnects.
5. **Reconnect and stale-participant handling.** Silent recovery under transient drops; cleanup of zombie peers; visible status when degraded.
6. **Audio safety.** Noise gate / output limiter / anti-feedback rules so a single bad mic or a Mayday shout cannot ear-blast an entire tower or feed back into a hot mic.

Plus the supporting deliverables:

- Voice status model in backend + frontend.
- Participant audio controls panel.
- Mic test wizard (device select, sensitivity, level check).
- Comms health diagnostics panel (latency, packet loss proxy, track state).

---

## Design intent

- **One state machine, one shape.** Every consumer (web `SessionVoicePanel`, plugin `TowerVoiceBridgeControl`, voice bridge process, tower diagnostics, alerts engine) reads a normalized `VoiceState` derived from the LiveKit `Room`/`Participant`/`Track` events. No surface invents its own definition of "speaking" or "connected."
- **Bridge is dumb, surfaces are smart.** The voice bridge process keeps its job small (RTC plumbing, PCM in/out, force-mute relay). Display-state derivation lives in the consumers, sourced from authoritative LiveKit events.
- **Diagnostics are first-class.** "Voice degraded" is a state, not a vibe. Latency / packet-loss-proxy / jitter / track-publish-state are visible to controllers in a compact panel and emit `info`/`warning` alerts via [COMMS_SAFETY_PLAN.md](../COMMS_SAFETY_PLAN.md)'s feed when thresholds breach.
- **Safety pipeline runs in series, identically on web and plugin.** Mic capture → noise gate → preamp gain → optional Kerbalizer DSP → publish. Receive → optional Kerbalizer → squelch tail ([SQUELCH_TAIL_PLAN.md](../SQUELCH_TAIL_PLAN.md)) → per-participant gain → master limiter → output. Same order, same parameters, same defaults; the plugin is allowed to be a leaner subset but never reorders.
- **Settings persist sensibly.** Per-participant gain and mute persist per `(localUserId, remoteUserId)` in localStorage (web) / `TowerModSettings` (plugin) so reconnecting doesn't reset what the user dialed in.
- **Hot path is bounded and instrumented.** Capture buffer, jitter buffer, encoder queue, decoder queue, output ring - all bounded with explicit drop policy + a metric counter the diagnostics panel reads. No unbounded-queue audio freeze regressions.
- **Build on what exists.** [TowerVoicePlayback.cs](../../../../PluginSrc/TowerVoicePlayback.cs), [TowerVoiceBridgeControl.cs](../../../../PluginSrc/TowerVoiceBridgeControl.cs), [TowerVoiceAutoConnect.cs](../../../../PluginSrc/TowerVoiceAutoConnect.cs), [TowerVoiceBridgeRespawnQueue.cs](../../../../PluginSrc/TowerVoiceBridgeRespawnQueue.cs) already cover much of the plugin-side scaffolding; this plan formalizes the contracts and fills the gaps.

Cross-references: [REAL_TOWER_ROADMAP.md](../../REAL_TOWER_ROADMAP.md) sections 1 + 8, [WORLD_AND_TIME_MODEL.md](../../../architecture/WORLD_AND_TIME_MODEL.md), [VOICE_IMPLEMENTATION_PLAN.md](../../../archive/VOICE_IMPLEMENTATION_PLAN.md), [per-frequency-channels](../per-frequency-channels/README.md), [COMMS_SAFETY_PLAN.md](../COMMS_SAFETY_PLAN.md), [SQUELCH_TAIL_PLAN.md](../SQUELCH_TAIL_PLAN.md), [ATIS_PLAN.md](../ATIS_PLAN.md).

---

## Non-goals

- No new RTC backend. LiveKit stays. No SFU/MCU change, no WebRTC alternative.
- No real-time speech recognition / captions. Different feature; future plan.
- No multi-channel spatial audio in v1. Mono in, mono out, per-room mixing.
- No echo cancellation tuning beyond what the OS / browser provides. We expose the platform's AEC, we don't ship one.
- No platform-side recording UI in v1. Recording is the Mayday capture path in [COMMS_SAFETY_PLAN.md](../COMMS_SAFETY_PLAN.md).
- No bandwidth shaping / adaptive codec switching - LiveKit's defaults are good enough for v1.
- No music / audio playback unrelated to voice (sirens, announcements). ATIS owns its own bot path.
