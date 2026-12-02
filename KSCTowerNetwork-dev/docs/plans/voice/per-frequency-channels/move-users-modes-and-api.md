# 6. Controller- and mod-initiated tuning (move other users between frequencies)

The `/voice/tune` endpoints in section 4 only mutate the *caller's* tuning state. Real ATC, and real moderation, need the inverse: a controller telling a pilot "contact Tower 118.5", and a mod yanking a disruptive user off Guard. Both are "re-tune user X onto frequency Y" operations, with different consent semantics.

> **Scope (read this first if you came in cold).** The word "room" is overloaded in this codebase — see [GLOSSARY.md](../../../GLOSSARY.md) "Room" for the three meanings. This section concerns **frequency voice rooms only** (`freq-*`) and optionally session voice sidebars (`tower-{sessionId}`). It does **not** touch the *tower session* itself: a moved user keeps their session, their telemetry stream, their hull-cam, their flight strip, their chat thread, and their squawk. Only their LiveKit primary frequency room changes. The Tower tab and everything on it is powered by the session HTTP polling path (`GET /v1/session/:id`), not by LiveKit room membership, so a forced re-tune is invisible to every non-voice surface.

## Two modes

**Suggested tune (controller-initiated, pilot-acknowledged)**
- Real-radio analogue: "Bobcat 7, contact KSC Ground 121.7."
- Issued by a `controller` who currently owns the target's strip (per [REAL_TOWER_ROADMAP.md](../../REAL_TOWER_ROADMAP.md) section 6 ownership), or by a `controller` tuned as primary on the target's *current* primary frequency (i.e. they're talking to them now).
- Target sees a banner / chip with a one-click **Tune** button. If they ignore it for `autoApplySeconds` (default 8 s, configurable per-airport, never <3 s), the tune is auto-applied. Banner stays visible for another 5 s post-apply so the pilot knows what happened.
- Target may also click **Decline**, which posts a "unable" event back to the controller's strip; controller can then re-issue or escalate.
- Cannot move a target to a frequency they don't have `canMonitor` for via their role. `canTalk` is *not* required — this is the standard "switch you to Approach as listen-only" pattern.

**Forced tune (mod-initiated, no consent)**
- Issued by `mod`, `supermod`, or `owner`.
- Applies immediately. Target sees a non-dismissable banner: `"Moved to {freq} by {actor}: {reason}"`. No countdown, no opt-out from the client side.
- Mods may force a target *off* `canTalk` (i.e. drop them from primary into monitor-only on the same room, or pull them out of a freq entirely) for griefer handling.
- Mods may **not** force a target onto a freq the target's role can't even monitor. Use the existing role escalation flow for that, not a tune push.
- Forced tune of an equal-or-higher role is rejected (mod cannot force-tune another mod; supermod can force-tune mods; owner can force-tune anyone).

Both modes can also push a `sessionRoomId` change — useful for "pull this pilot into the CapCom sidebar" (catalog 4.6) or "isolate this user in a 1:1 review room with a mod."

## API

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| `POST` | `/v1/voice/tune/:targetUserId` | controller (suggest) or mod+ (force) | Body: `{ mode: "suggest" \| "force", primaryFreqId? \| primaryNavCode?, monitorFreqIds? \| monitorNavCodes?, sessionRoomId?, reason?: string, autoApplySeconds?: number }`. Either id or navCode form is accepted; mixing is allowed; the server resolves navCodes via `lookupByNavCode` before validating roles. |
| `POST` | `/v1/voice/tune/:targetUserId/ack` | the target user only | Body: `{ acceptedTuneId: string, action: "accept" \| "decline" }`. Closes out a suggested tune. |
| `GET`  | `/v1/voice/tune/pending` | any authed | Returns suggested tunes addressed to the caller that are still within their auto-apply window. |

Same file as the existing voice routes ([backend/src/routes/api.ts](../../../../backend/src/routes/api.ts)). The mutation goes through the same Redis-backed `voiceTuning.ts` helper added in section 3, so all three paths (self-tune, suggested-then-accepted, forced) end up in one canonical state update + token reissue path.

## Push to the target client

A tune push (suggested or forced) needs to reach the target's web *and* plugin clients in <1 s, regardless of which one is foreground. Two transport options, picked by which the target client already has open:

1. **LiveKit data message** on a room both actor and target are guaranteed to share. `freq-guard` is the natural carrier — every role has it as a default monitor. Payload is a small JSON envelope `{ type: "voice.tune.push", tuneId, mode, targets, deadlineMs, reason, actor }` addressed to a specific `targetUserId`.
2. **SSE on the existing `/v1/events` stream** as a fallback for clients that aren't currently in any LiveKit room (e.g. plugin with voice bridge offline). Same envelope shape.

The web client wires this into a new `useTunePush()` hook that drops into `FrequencyTuner` (section "Web UI") to render the banner. The plugin wires it into [TowerRadioGui.cs](../../../../PluginSrc/TowerRadioGui.cs)'s frequency section and reuses the existing TUNE bridge protocol message (section "KSP plugin") to actually do the reconnect.
