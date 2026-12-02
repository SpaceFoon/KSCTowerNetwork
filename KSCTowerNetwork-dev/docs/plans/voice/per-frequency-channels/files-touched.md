# Files touched (forward-looking inventory)

**Backend (new)**

- `backend/data/frequencies.json` - declarative freq table.
- `backend/src/services/frequencies.ts` - loader, validator, role checks.
- `backend/src/services/voiceTuning.ts` - Redis-backed tuning state per user.

**Backend (edits)**

- [backend/src/services/livekit.ts](../../../../backend/src/services/livekit.ts) - `issueLiveKitToken` accepts multi-room grants.
- [backend/src/routes/api.ts](../../../../backend/src/routes/api.ts) - four new self-tune routes plus three move-user routes (`POST /v1/voice/tune/:targetUserId`, `POST /v1/voice/tune/:targetUserId/ack`, `GET /v1/voice/tune/pending`); existing per-session token route augmented to include monitor frequencies. The move-user route accepts both `primaryFreqId` and `primaryNavCode` (and the same for monitors) and resolves codes via `lookupByNavCode` before role validation.
- backend/src/services/chat.ts (or the equivalent room-chat ingest) - new outgoing-message hook that intercepts bare-numeric controller messages matching a known `navCode` and routes them through the tune-push pipeline, replacing the chat row with a structured event row. Recognises the `move <callsign> <code>` and `force <code>` forms.
- [backend/src/config/env.ts](../../../../backend/src/config/env.ts) - `FREQUENCIES_JSON_PATH`, `VOICE_TUNING_TTL_SECONDS`.

**Web (new)**

- `web/src/components/FrequencyTuner.tsx`.
- `web/src/audio/useVoiceTuning.ts` - hook around `/voice/tuning` + `/voice/token` + LiveKit room state.
- `web/src/audio/useTunePush.ts` - hook listening for incoming tune-push envelopes (LiveKit data + SSE), drives the banner UI and auto-apply countdown.
- `web/src/components/TunePushBanner.tsx` - the suggested/forced banner rendered at the top of `FrequencyTuner` and on the kneeboard equivalent.

**Web (edits)**

- [web/src/session/SessionVoicePanel.tsx](../../../../web/src/session/SessionVoicePanel.tsx) - mounts `FrequencyTuner`, replaces single-state summary with grouped per-freq summary.
- [web/src/pages/TowerDesk.tsx](../../../../web/src/pages/TowerDesk.tsx) - top-bar tuner variant.
- [web/src/pages/VoiceDesk.tsx](../../../../web/src/pages/VoiceDesk.tsx) - same tuner, full version.

**Plugin (edits)**

- [PluginSrc/TowerRadioGui.cs](../../../../PluginSrc/TowerRadioGui.cs) - frequency section: dropdown chip with dual-name `shortName · navCode · display`, plus a 3- or 4-digit nav-keypad input that resolves through `lookupByNavCode` and runs the standard self-tune.
- [PluginSrc/TowerModSettings.cs](../../../../PluginSrc/TowerModSettings.cs) - `LastPrimaryFreqId`, `LastMonitorFreqIds` keys.
- [PluginSrc/TowerVoiceBridgeControl.cs](../../../../PluginSrc/TowerVoiceBridgeControl.cs) - issues `TUNE` to bridge process.

**Voice bridge (edits)**

- [KSCTowerNetwork-voice-bridge/voice-bridge/src/bridge.ts](../../../../../KSCTowerNetwork-voice-bridge/voice-bridge/src/bridge.ts) - handle `TUNE` messages, reconnect to new room set.

**Catalog cross-link**

- Update [ROLEPLAY_FEATURES_CATALOG.md](../../ROLEPLAY_FEATURES_CATALOG.md) section 1.3 to point at this doc.
- Update [ATIS_PLAN.md](../ATIS_PLAN.md) Phase 5 to link this doc as the prerequisite.
- Update [REAL_TOWER_ROADMAP.md](../../REAL_TOWER_ROADMAP.md) section 6 to note handoff is implemented on top of this.
