# Risks and mitigations

| Risk | Mitigation |
|------|------------|
| LiveKit multi-room subscribe behaviour changes between SDK versions | Pin the SDK version, smoke-test on every bump, document the assumption explicitly. |
| 50-participant cap on rooms ([livekit.ts](../../../../backend/src/services/livekit.ts) `maxParticipants: 50`) becomes the *per-frequency* cap | Bump to 100 for the persistent freq rooms, keep 50 for session rooms. Document the budget. |
| Bandwidth blowup from monitoring many rooms | Subscribed-but-silent rooms cost almost nothing on Opus; document and measure on first real load. |
| Controller forgets to tune Tower as primary and silently can't transmit | UI shows a yellow banner "you are listening to Tower but transmitting on Ground" any time monitors include the room a recent transmission was attempted on. |
| Pilot tunes off ATIS and misses an emergency NOTAM | Critical NOTAMs (catalog 6.5) override and play on Guard regardless. |
| Existing per-session voice flow breaks during migration | Phase 1 keeps the per-session room in the token grant. UI doesn't change until Phase 2. Existing flows are not removed; they coexist. |
| Plugin and web get out of sync about which freq the user is on | Tuning state is server-authoritative; both clients render from `GET /voice/tuning`, never local cache as truth. |
| Frequency config malformed -> backend won't boot | Validate on load, fall back to a hardcoded minimal `[ksc-tower, guard]` set with a loud warning. |

---

# Test plan

**Backend**

- Frequency config loads + validates; bad role names rejected with a clear error.
- Token grants match tuning state for every role permutation in the matrix.
- `POST /voice/tune` rejects primary on a freq the user can't talk on.
- Redis tuning state survives a backend restart.

**Web**

- Tuning a new primary disconnects old primary and connects new within 2 s.
- Monitor toggles add/remove rooms without disturbing primary.
- Per-participant volume sliders persist across tune changes.
- Speaking indicators correctly attribute to the freq the speaker transmitted on.

**Plugin**

- In-game tuner mirrors web tuner; tuning from one is reflected in the other within 1 tick.
- Voice bridge `TUNE` causes a clean reconnect; no audio gap >2 s.
- Settings persistence: restart KSP, comes back tuned the same way.

**Frequency schema (dual-name + navCode)**

- `frequencies.json` with two entries sharing a `navCode` is rejected at boot with an error pointing at both ids.
- `frequencies.json` with a `navCode` of `7700` / `7600` / `7500` / `1200` is rejected (squawk reservation).
- Two worlds with identical `shortName` (e.g. both have `stock2`) are **rejected**; per-world uniqueness is enforced as `(worldId, shortName)`. A duplicated world-agnostic shortName (e.g. two `guard`) is also rejected.
- `lookupByNavCode("185")` on the v1 sample returns `stock/ksc-tower`; `lookupByNavCode("999")` returns `null`.
- `lookupByShortName("stock", "STOCK2")` returns `stock/ksc-tower` (case-insensitive).
- `GET /v1/voice/frequencies` includes `shortName` and `navCode` for every entry the caller can see.

**Chat-number-as-tune**

- Controller types `185` in chat with one owned pilot → that pilot gets a suggested tune to `stock/ksc-tower`; the chat row renders as a structured tune-push event, not a plain message.
- Controller types `185` with no eligible targets → message stays as plain chat with the grey hint; no tune fires.
- Controller types `move bobcat-7 185` → suggested tune fires only at `bobcat-7`.
- Controller types `force 121` (mod+ only) → forced tune fires at all current talk-targets.
- Pilot types `118.5` or `7700` in chat → passes through unchanged, no tune fires.
- Pilot types `185` into the in-game nav keypad → standard self-tune to `stock/ksc-tower`.
- Pilot types `999` (no match) into the keypad → keypad shows a one-line "unknown code" error, no API call.

**Tune-push (controller / mod move-user)**

- Controller suggests tune to a pilot they own; pilot accepts -> primary updates, audit entry written.
- Controller suggests tune; pilot ignores; auto-apply fires at `autoApplySeconds`; banner remains 5 s post-apply.
- Controller suggests tune; pilot declines; controller sees "unable" on the strip; no state change.
- Controller suggests tune to a pilot they don't own and aren't co-tuned with -> 403.
- Controller tries to suggest tune onto a freq the target can't `canMonitor` -> 422 with explicit reason.
- Mod force-tunes a pilot off Guard onto CTAF -> immediate, banner red, audit entry has `mode=force` and reason.
- Mod tries to force-tune another mod -> 403.
- Pilot self-tunes back immediately after a forced move -> succeeds (mods enforce, don't pin).
- Rate limit: 11th force-tune in a minute -> 429.
- Forced-tune storm by one mod against one target (>5 in 10 min) -> supermod alert raised.
- Push transport: target with active LiveKit on Guard receives the push via data message; target with no LiveKit receives it via SSE on `/v1/events`.

**End-to-end**

- Two controllers + three pilots scenario:
  - Controller A on Tower, monitors Ground + Guard.
  - Controller B on Ground, monitors Tower + Guard.
  - Pilot 1 calls Ground for taxi -> only B hears the call originally; A hears it because A monitors Ground.
  - Pilot 1 switches to Tower at hold short -> A is now the talker, B hears it because B monitors Tower.
  - Both controllers can coordinate on Guard if needed.
- ATIS audible only when a user is monitoring `atis-ksc`.

**Failure modes**

- LiveKit unreachable: tuner shows "voice offline", local cache of last tuning state preserved, retry on reconnect.
- Backend down: existing rooms keep working, tuner is read-only until backend returns.
- Token expires mid-broadcast: client auto-refreshes via `/voice/token`.
