# Chat-number-as-tune (the "just type the number" path)

The dual-name model from "Frequency model" above means every room has a 3- or 4-digit `navCode`. That code is the lingua franca between the controller's chat box, the in-game radio keypad, and the tune-push API. The wiring is intentionally trivial:

1. **Controller types a bare number in chat.** A new chat parser in backend/src/services/chat.ts (or wherever the room-chat ingest lives) inspects every outgoing message from a `controller`+ user. If the trimmed body is exactly `^[0-9]{3,4}$` *and* matches a known `navCode`, it is intercepted: the message is **not** broadcast as plain chat, and instead a suggested tune-push is issued to every pilot the controller is currently talking to (target set = pilots whose strip the controller owns, or pilots tuned to the controller's current primary). The chat row is replaced with a structured `tune-push` event row showing `"→ stock2 (185)"` so the rest of the room can see what was sent.
2. **Controller types `force <code>` or `move <user> <code>`.** Same parser, but routes through the force or per-target variant. `move <shortName> <code>` is also accepted (e.g. `move bobcat-7 185`) for unambiguous targeting; `<shortName>` is resolved against the callsign registry from [IDENTITY_PLAN.md](../../features/IDENTITY_PLAN.md).
3. **Pilot receives the push** through the existing LiveKit-data / SSE banner (see "Push to the target client" above). The banner shows both names: `"Contact stock2 (nav 185)"` so the pilot can verify before tapping **Tune**, or punch `185` into their nav computer keypad if they prefer the in-game flow.
4. **Pilot types a number into the in-game nav keypad.** [TowerRadioGui.cs](../../../../PluginSrc/TowerRadioGui.cs) already gets a frequency section in section "KSP plugin"; the keypad input there resolves the code via the same `lookupByNavCode` helper exposed on `GET /v1/voice/frequencies`, then runs the standard self-tune flow against `POST /v1/voice/tune`. No special server path needed.

This is why `navCode` must be globally unique across worlds (validation rule above): the in-game keypad has no concept of "which world am I in", and a controller's chat box can't be expected to disambiguate either. One number, one room, anywhere in the system.

Edge cases the parser handles:

- Code is valid but the typing controller has no authority over any pilot the code targets → the row is left as plain chat with a small grey hint "no eligible targets — type `move <callsign> <code>` to be explicit." No 4xx surfaced to the user; this is a chat affordance, not a hard API call.
- Code is valid but resolves to a freq the candidate target can't `canMonitor` → that target is silently skipped, surfaced in an ops-timeline event for the controller's later review.
- Code is invalid (no match) → message is broadcast as plain chat unchanged. Numbers like `"118.5"` or `"7700"` (which is a reserved squawk, never a navCode) are passed through normally so pilots can still chat about MHz and squawks without triggering tunes.
- Rate limit on the chat-derived suggested-tunes is the same as the API limit (30/min per actor).

# Tower UX

On the per-strip control row in [TowerDesk.tsx](../../../../web/src/pages/TowerDesk.tsx) (the strips work in [REAL_TOWER_ROADMAP.md](../../REAL_TOWER_ROADMAP.md) section 3 already adds this row), add a **Hand off →** dropdown listing every freq the controller is allowed to push the pilot onto (filtered by target's `canMonitor`). One click = suggested tune.

On the per-participant context menu in `FrequencyTuner`, controllers see **Suggest tune…** and mods additionally see **Force tune…** (red) and **Pull into session sidebar**. Both open a tiny modal: target freq, optional reason, confirm.

# Plugin UX

The pilot kneeboard / radio panel ([TowerRadioGui.cs](../../../../PluginSrc/TowerRadioGui.cs)) gets a banner row at the top:

```
┌─ Frequency change requested ─────────────────────────────┐
│ Controller A: contact KSC Ground 121.7   [Tune] [Decline]│
│ Auto-tuning in 6 s…                                      │
└──────────────────────────────────────────────────────────┘
```

For a forced tune the buttons are gone and the banner is red:

```
┌─ Moved by mod ───────────────────────────────────────────┐
│ Mod Bob moved you to guard (nav 121).                    │
│ Reason: stop transmitting on Tower frequency             │
└──────────────────────────────────────────────────────────┘
```

The frequency section on [TowerRadioGui.cs](../../../../PluginSrc/TowerRadioGui.cs) (added in section "KSP plugin" below) also gets a small **nav keypad** input — three or four digits + Enter — that resolves through `lookupByNavCode` and runs the standard self-tune. Both the dropdown chip and the keypad show the same dual-name format `stock2 · 185 · KSC Tower` so the pilot's mental model stays single regardless of which surface they used to tune.
