# 3. PTT / press-to-mute / latch

Three transmit modes, user-selectable:

| Mode | Behavior |
|------|----------|
| `open` | Mic always live (default for tower seats during a session) |
| `ptt` | Hold a key (web `Space` default; plugin configurable) → publish unmute; release → mute |
| `latch` | Tap key to toggle; useful for long calls, bound to `Caps Lock` style |

Single transmit-state owner: `voiceStateReducer.selfMicMuted`. Sources of truth that flip it:

- UI mute button.
- PTT key (web global keyhandler when `selfPttHotkeyEnabled`; plugin via [TowerModSettings.cs](../../../../PluginSrc/TowerModSettings.cs) keybind).
- `force-mute` data message from [COMMS_SAFETY_PLAN.md](../COMMS_SAFETY_PLAN.md) (write-only override - clears on user manual unmute).
- Mode change.

PTT key implementation:

- Web: a singleton `PttController` with `engage()` / `release()`; debounce 50 ms on engage, 200 ms hangover on release (avoids choppy ends mid-syllable). On engage, also fires `kerchunk` if [SQUELCH_TAIL_PLAN.md](../SQUELCH_TAIL_PLAN.md) is shipped.
- Plugin: existing key-poll loop in `TowerVoiceBridgeControl` already supports keybind; add hangover + kerchunk hook.

Visible PTT indicator: every voice surface shows a clear TX indicator (red dot + "TX" badge) when `selfPtt.engaged && !selfMicMuted && publish === "published"`. If any of those three is false while user is holding key, indicator is amber with tooltip "PTT held but not transmitting (muted/disconnected)" - prevents the "I was talking and nobody heard me" failure mode.

Push-to-mute is just the inverse mode (`open` mode + temporary mute key). Same controller, mirrored.

# 4. Per-participant audio controls

Per remote participant, the local user controls:

- **Local gain slider** -24..+12 dB, default 0. Applied via `GainNode` chained on the participant's `MediaStream`.
- **Mute (deafen this person) toggle.** Disconnects the gain output; participant remains subscribed (don't churn LiveKit subscription state); meter still runs so the row shows "speaking" without you hearing.
- **Solo toggle** (advanced, optional, Phase 5) - mutes everyone else.

UI: row in [SessionVoicePanel.tsx](../../../../web/src/session/SessionVoicePanel.tsx) and [VoiceDesk.tsx](../../../../web/src/pages/VoiceDesk.tsx) gets a compact slider + mute. Long-press the meter bar to expand a popover with: gain numeric, mute, solo, "reset to default", "report stuck mic" (hooks the [COMMS_SAFETY_PLAN.md](../COMMS_SAFETY_PLAN.md) banner).

Persistence: keyed `voice.gain.{localUserId}.{remoteIdentity}` in localStorage. Plugin parallel: keyed map in [TowerModSettings.cs](../../../../PluginSrc/TowerModSettings.cs).

Quick actions: `M` = toggle mute participant under cursor; `Shift+M` = mute all; `Alt+M` = unmute all. Hotkey scope: only when [VoiceDesk.tsx](../../../../web/src/pages/VoiceDesk.tsx) or the voice panel is the focused region (avoids hijacking text-input keys).
