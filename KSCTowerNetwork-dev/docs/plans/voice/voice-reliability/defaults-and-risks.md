# Defaults

Carefully chosen because each one moves the median user from "broken" to "fine" without making the advanced user fight us:

| Setting | Default |
|---------|---------|
| Transmit mode | `open` for controller seats, `ptt` for pilots |
| PTT key (web) | Space |
| PTT release hangover | 200 ms |
| Noise gate threshold | -50 dBFS |
| Noise gate attack / release | 5 ms / 150 ms |
| Mic preamp | 0 dB |
| `echoCancellation` | true (browser/OS path) |
| `noiseSuppression` | true unless Kerbalizer is on |
| `autoGainControl` | false (we want predictable levels) |
| Per-participant gain | 0 dB |
| Master gain | 0 dB |
| Master limiter | -1 dBFS, 1 ms / 50 ms |
| Reconnect attempts | 5, backoff 1/2/4/8/16 s |
| Stalled track threshold | 5 s |
| Auto-resub | 10 s |
| Mark failed | 30 s |
| Server janitor sweep | 60 s |
| Server stale threshold | 5 min |

All overridable per user; tower preferences page (new) gathers them.

---

# Risks and mitigations

| Risk | Mitigation |
|------|------------|
| AudioWorklet not available in some browsers | AnalyserNode fallback; degrade smoothness, not function. |
| `getUserMedia` constraint mismatch silently drops to lower sample rate | After acquisition, log actual track settings; surface mismatch in diagnostic bundle. |
| OS-level NS fights the Kerbalizer | Disable NS when Kerbalizer is enabled; document this in the wizard. |
| LiveKit webhook delivery flaky | Janitor + client heartbeat are the source of truth; webhook is an optimization. |
| Master limiter audibly pumps under sustained loud audio | 50 ms release is fast enough to be transparent for voice; tunable in advanced prefs if a controller dislikes it. |
| Anti-feedback false positive on headphone-with-mic combo devices | Detection is `microphone.deviceId.groupId === audiooutput.deviceId.groupId` AND no "headphones"/"headset" hint in the device label - a heuristic; the warning is non-blocking and dismissible. |
| Per-participant gain stack overruns master limiter (lots of high-gain rows) | Limiter is the last stage; can't overrun. UI clips slider to +12 dB to prevent extreme local gains that just get squashed. |
| Plugin AudioMixer doesn't perfectly match web DSP | Goal is parity of *rules*, not bit-exact audio; tower mostly uses web. Plugin matches gate threshold and limiter ceiling at minimum. |
| Reconnect storm if the LiveKit server has a global hiccup | Backoff is exponential, capped at 16 s; after 5 attempts user is asked to manually rejoin so a failed cluster doesn't get DDoSed by clients. |
| Mic test wizard hijacks first-run for users who already have a working setup | Wizard is *suggested* on first run via dismissible banner, not modal; advanced user can ignore. |
| Per-participant settings grow unboundedly | Keyed per remote identity which is stable and small (max a few hundred per user); periodic GC removes entries for participants the user hasn't seen in 90 days. |
| Comms health panel CPU on map-heavy desktops | 30 Hz metering only when panel is mounted; 5 Hz when collapsed. Profiled at 50 participants before shipping. |
| `force-mute` from tower (COMMS_SAFETY_PLAN) races with user manual unmute | Server-side flag wins for 30 s, then user unmute is allowed; documented + tested. |
| Multi-room voice (per-frequency channels) makes "self mute" ambiguous | `selfMicMuted` is per-room; UI shows mute button per primary frequency; monitored frequencies don't have a publish state. |
| Voice safety pipeline overhead on weak laptops | Each stage measured in microseconds at 48 kHz mono. Bench at first run; degrade by disabling Kerbalizer (the only non-trivial stage) if frame drops detected. |
