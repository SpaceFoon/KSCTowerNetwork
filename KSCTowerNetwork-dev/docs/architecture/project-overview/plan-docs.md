# Plan & design docs

These are companion documents elsewhere in `docs/`. Read the relevant one before
implementing a feature; they contain the actual design intent and slot the
work into the existing code precisely.

| Doc | Scope |
|---|---|
| [`REAL_TOWER_ROADMAP.md`](../../plans/REAL_TOWER_ROADMAP.md) | Authoritative ATC-mechanics roadmap: voice reliability, multi-aircraft map, flight strips, runway state, sequencing, handoff, alerts, timeline. Phased delivery plan. |
| [`ROLEPLAY_FEATURES_CATALOG.md`](../../plans/ROLEPLAY_FEATURES_CATALOG.md) | Catalog of immersion features (squawk, callsigns, per-frequency channels, kneeboard, METAR, NOTAM, multi-role seats, scoring loops). Sized as "what + where + why," not implementation. |
| [`ghosts-and-tower-view`](../../plans/telemetry/ghosts-and-tower-view/README.md) | In-game ghost traffic from other pilots' telemetry + tower-view hull-cam stream. Pilot-to-pilot symmetric design. |
| [`TELEMETRY_AND_TOWER_TRACKING_PLAN.md`](../../plans/telemetry/TELEMETRY_AND_TOWER_TRACKING_PLAN.md) | Aggregate telemetry surface for the controller; superseded in part by the ghost plan. |
| [`VOICE_IMPLEMENTATION_PLAN.md`](../../archive/VOICE_IMPLEMENTATION_PLAN.md) | Voice + Kerbalizer DSP workstream breakdown (parallel AI execution playbook). |
| [`ATIS_PLAN.md`](../../plans/voice/ATIS_PLAN.md) | Auto-generated ATIS broadcast loop with local Piper TTS, LiveKit injector bot, NATO-letter advancement on material change. |
| [`HOSTING.md`](../../operations/HOSTING.md) | Historical hosting reference; current release workflow is in RELEASING.md. |
| [`PRODUCTION_DEPLOYMENT_PLAN.md`](../../plans/PRODUCTION_DEPLOYMENT_PLAN.md) | Older deployment walkthrough; useful for the per-platform recipes (Railway / Vercel / etc.). |
| [`AUDIT.md`](../../development/audits/AUDIT.md) | Repo-wide security/reliability audit. Critical / High / Medium / Low. Don't ship prod without skimming the Critical section. |
| [`TEST_COVERAGE_PLAN.md`](../../development/TEST_COVERAGE_PLAN.md) | Roadmap for automated tests (backend HTTP, auth, web, plugin/bridge, CI). Stub at `KSCTowerNetwork-dev/TEST_COVERAGE_PLAN.md` points here. |
| `KSCTowerNetwork-voice-bridge/voice-bridge/RUNTIME_DISTRIBUTION.md` | End-user distribution recipe for the bridge runtime + ZIP layout. |
