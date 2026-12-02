# Risks and mitigations

| Risk | Mitigation |
|---|---|
| Kerbalism API surface changes between versions (it has) | Defensive reflection: probe each method individually, log once on probe failure, mark that field unavailable for the session. Never throw out of a per-frame call. |
| Auto-MAYDAY on failure is too aggressive (a stuck wheel shouldn't 7700) | `KerbalismFailureAutoMayday` opt-out per pilot. Per-`kind` allowlist on the backend (`engine`, `rcs`, `controlsurface`, `parachute` → MAYDAY; `wheel`, `light`, `science` → warning-only alert, no squawk change). |
| Failure spam during plasma reentry blackout (one part fails, then 5 more) | Dedupe within 30 s on `(sessionId, kind, partTitle)`. First failure of each kind raises an alert; subsequent ones extend the existing alert's payload list. |
| EC seconds flips between value and null when batteries cycle (solar dipping behind a wing) | 5-second smoothing on the drain calculation client-side; round to 5-second buckets so the UI doesn't flicker. |
| Backend without Redis renders alerts.ts useless | Same fallback as comms-safety: in-memory store with a warning log, alerts work for one tower client only. |
| `KERBALISM_LIFESUPPORT_ENABLED` accidentally on in production with no UI consumer | Backend logs "publishing lifeSupport bundle to N sessions, no consumer registered" once per minute as a deploy smell. |
| Pilot installs Kerbalism mid-flight | The probe is one-shot per scene load; player must revisit the scene. Acceptable — same constraint as the radiation probe today. |
| Stock `GetConnectedResourceTotals` excludes locked resources (e.g. mid-stage tank cross-feed off) | Documented behavior. Tower sees the *flowable* fuel, which is what matters for "how long until you flame out." |
| Ferram Aerospace control-surface failure not surfaced (FAR not Kerbalism) | Out of scope. Add a parallel `FAR_FAILURE_ENABLED` plan when there's a consumer ask. |

---

# Test plan

- **Stock burn-down:** Stationary craft with engine throttled → `fuelSecondsRemaining` decreases monotonically. Engine off → field becomes null within one frame.
- **EC charging:** Solar panel deployed, sun-side, no draw → `ecSecondsRemaining` is null. Rotate to dark side → field appears with a finite number.
- **Kerbalism not installed:** `kerbalismAvailable === false` in every frame; no `kerbalism` key emitted; legacy `radiationAvailable === false` until Phase 3 deprecates it.
- **Kerbalism radiation namespace migration:** During the deprecation release, both legacy `radiation` AND `kerbalism.radiation` are present and equal. After deprecation, only the namespaced version.
- **Failure → MAYDAY:** Force an engine failure (Kerbalism debug menu) on an active session. Within 2 s: alert event with `severity: critical`, `source: kerbalism-failure`. Squawk on the session reads 7700. Strip is frozen. Voice egress task started.
- **Failure dedupe:** Force two engine failures on different parts within 5 s → one alert with payload listing both. Force a third 35 s later → new alert.
- **Auto-MAYDAY opt-out:** With `KerbalismFailureAutoMayday=false`, force a failure → alert fires (warning severity), but squawk is unchanged and strip is not frozen.
- **STAND DOWN:** Pilot taps STAND DOWN on the radio panel → alert resolved within 1 s, strip unfrozen after 5 min grace, squawk returns to prior value (or remains 7700 if pilot set it manually).
- **Phase 4 life-support burn-down (Kerbalism installed):** Crewed vessel with consuming O₂ tanks → `kerbalism.lifeSupport.oxygen.secondsRemaining` decreases monotonically; `daysRemaining` matches `secondsRemaining / homeBodyDayLength`. Add a Greenhouse module producing food → `kerbalism.lifeSupport.food.secondsRemaining` is `null` (net production non-negative). Resource depleted → row disappears next frame (filtered out by the plugin).
- **Phase 4 per-crew dose:** With Kerbalism's `Radiation(ProtoCrewMember)` available, every kerbal in `kerbalism.crew[]` has a finite `doseRad` ≥ 0 that monotonically increases through a high-radiation flyby. Without the overload, `kerbalism.crew[]` is empty but `crewStats[]` still publishes.
- **Phase 4 storm window:** Force a storm via Kerbalism debug → `kerbalism.storm.incoming === true` and `durationSec` is finite (or absent if the build doesn't expose `StormDuration`). Calm period → `incoming === false`.
- **Phase 4 stock-only:** Kerbalism not installed → `kerbalismAvailable === false`, no `kerbalism` key, but `crewStats[]` still publishes for the Tower Desk crew expansion.
