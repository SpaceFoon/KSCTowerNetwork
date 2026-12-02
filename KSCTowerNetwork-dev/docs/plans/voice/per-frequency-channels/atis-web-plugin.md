# 7. ATIS bot tuning

The ATIS injector from [ATIS_PLAN.md](../ATIS_PLAN.md) currently joins the per-session room. After this lands, it joins **only `freq-atis-ksc`** instead. Pilots/controllers tune `atis-ksc` as a monitor frequency to hear it. This is Phase 5 of the ATIS plan, unblocked by this work.

## Web UI

### `FrequencyTuner` (new)

Compact strip component, fits at the top of [SessionVoicePanel.tsx](../../../../web/src/session/SessionVoicePanel.tsx):

```
┌─ Voice ──────────────────────────────────────────────────┐
│ Primary: [KSC Tower ▾]  PTT: SPACE   ◉ Mic: -12 dB       │
│ Monitor: [✓] Ground  [✓] Guard  [✓] ATIS  [ ] Approach   │
│                                                          │
│ ─ Currently in room ─                                    │
│  Speaking: Bobcat 7 (ksc-tower)                          │
│  Idle:     Jeb (ksc-ground), Val (atis bot)              │
└──────────────────────────────────────────────────────────┘
```

- Primary is a dropdown of all frequencies this user `canTalk` on.
- Monitor checkboxes for everything the user `canMonitor` (greyed for those they can't).
- "Idle / speaking" list groups participants by frequency, not just one big list.
- Each speaker line shows which freq they're transmitting on, in a small chip.

### Tower Desk integration

[TowerDesk.tsx](../../../../web/src/pages/TowerDesk.tsx) gets a top-bar variant of the tuner that's always visible (controllers want to see frequency state at a glance, not buried in the voice panel).

## KSP plugin

[TowerRadioGui.cs](../../../../PluginSrc/TowerRadioGui.cs) gets a frequency section:

- Dropdown for primary frequency.
- Checkboxes for monitors.
- Calls the new `/voice/tune` endpoint and updates the local voice bridge subscription.

[TowerModSettings.cs](../../../../PluginSrc/TowerModSettings.cs) caches `LastPrimaryFreqId` and `LastMonitorFreqIds` so the radio comes up tuned the same way after a restart.

The voice bridge process ([KSCTowerNetwork-voice-bridge/voice-bridge/src/bridge.ts](../../../../../KSCTowerNetwork-voice-bridge/voice-bridge/src/bridge.ts)) gets a small protocol extension on the local TCP socket: a new `TUNE` message from the plugin tells the bridge which rooms to join with which permissions. The bridge then re-runs its LiveKit connect with the new token.
