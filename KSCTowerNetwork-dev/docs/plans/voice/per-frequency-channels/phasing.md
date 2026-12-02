# Phasing

## Phase 1 - Backend foundation

- `frequencies.json` config + `frequencies.ts` service.
- `GET /voice/frequencies` returns the role-filtered list.
- Redis-backed tuning state.
- `issueLiveKitToken` accepts multi-room grants.
- `GET /voice/tuning`, `POST /voice/tune`, `GET /voice/token` shipped.

Exit: curl flow works end-to-end, tokens contain the right grants for the right rooms, role gating verified.

## Phase 2 - Web tuner

- `FrequencyTuner` component.
- Wire into [SessionVoicePanel.tsx](../../../../web/src/session/SessionVoicePanel.tsx).
- LiveKit client connects to multiple rooms based on tuning state.
- Per-room mute/unmute + per-participant volume preserved across re-tunes.

Exit: a controller can tune Tower as primary, monitor Ground + Guard, and switch primary to Ground in <2 s without losing call history.

## Phase 3 - Plugin tuner + bridge protocol

- Frequency section on [TowerRadioGui.cs](../../../../PluginSrc/TowerRadioGui.cs).
- `TUNE` message in the voice bridge protocol.
- Bridge reconnects on tune.

Exit: a pilot in KSP can switch primary frequency from the in-game radio panel and the call lands on the right room within 2 s.

## Phase 4 - ATIS frequency move

- ATIS bot moves from per-session rooms to `freq-atis-ksc` only.
- Per-user ATIS mute/volume from [ATIS_PLAN.md](../ATIS_PLAN.md) Phase 3 retired in favour of "untune ATIS to mute it."
- ATIS card on Tower Desk surfaces "you are not currently monitoring ATIS - tune it?" if the controller hasn't.

Exit: ATIS no longer audible on Tower freq unless explicitly tuned. ATIS plan Phase 5 marked complete.

## Phase 5 - Tower handoff

- Implements [REAL_TOWER_ROADMAP.md](../../REAL_TOWER_ROADMAP.md) section 6 handoff workflow on top of the tune API: "transferring control" = controller A re-tunes off Tower as primary, controller B re-tunes onto it.
- Handoff briefing endpoint (catalog 3.6) writes a brief at the moment of re-tune.

Exit: shift change between two controllers is a single button press that re-tunes both.

## Phase 6 - Multi-role seats

- Catalog section 4 seats (Ground, Approach, CapCom, Range Safety) each get default tuning presets.
- Admin Desk shows current tuning across all online controllers.

Exit: a controller can pick "Take Ground seat" and have their tuner pre-configured (primary = Ground, monitors = Tower + Guard + ATIS).
