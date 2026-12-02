# 6. Web: render Phase 2 fields on existing surfaces

Two new rows in the Pilot telemetry table on [TowerDesk.tsx](../../../../web/src/pages/TowerDesk.tsx):

- `Fuel: 4 m 12 s @ current burn` (or `—` when null).
- `EC: 38 m @ current draw` (or `—` when null).

Color thresholds: amber under 60 s, red under 15 s. No card border (this is a soft warning surface, not a blackout).

Same two rows added to the marker modal vessel card (the symmetric block already covering radiation / comms).

# 7. Failure-event UI: AlertsBanner + strip badge

Reuses the `AlertsBanner` from `alerts.ts` infrastructure. Failure-source alerts get a wrench icon + "PART FAILURE: ENGINE — 'LV-T30 Reliant'" treatment (mirrors the Mayday red banner styling). Click → strip card opens, with the failure description in the card body and a `Resolve` button.

Strip card (when [REAL_TOWER_ROADMAP.md](../../REAL_TOWER_ROADMAP.md) §3 lands) shows a persistent wrench badge for the duration of any unresolved kerbalism-failure alert tied to that session.

---

# Settings + tunables

Backend env:

- ~~`KERBALISM_LIFESUPPORT_ENABLED`~~ — *removed.* Component 5 ships unconditionally now that it renders on the existing Tower Desk. See Phase 4 status note above.
- `KERBALISM_FAILURE_DEDUPE_WINDOW_MS` (default 30 000) - per-`(sessionId, kind, partTitle)` alert dedupe window.

Pilot-side ([TowerModSettings.cs](../../../../PluginSrc/TowerModSettings.cs)):

- `KerbalismFailureAutoMayday` (default `true`) - opt out for players who don't want auto-7700 on failure.
- ~~`KerbalismLifeSupportPublish`~~ — *removed.* The bundle is small (~7 numeric rows + a per-crew dose chip) and the controller wants it always-on. Re-add only if a player asks for an opt-out.
