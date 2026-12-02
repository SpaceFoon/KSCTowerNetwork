# Risks and mitigations

| Risk | Mitigation |
|---|---|
| One user holding 4 positions creates "god controller" who hoards everything | Hard cap at 4 (configurable). Admin can audit per-user held-position counts in AdminDesk. Phase 6 idea: soft warning when a single user holds >2 of the airport-fixed seats. |
| Voice TX switching mid-conversation creates dropped audio | Sub-second tune from PER_FREQUENCY_CHANNELS_PLAN target; PTT release latches the previous room for 200 ms (existing release hangover from VOICE_RELIABILITY_PLAN) so a fast switch doesn't truncate the last syllable. |
| Active TX accidentally switches via stray click | Position chips have a 200 ms "click-to-confirm" debounce when switching; double-click to switch within debounce window for power users. |
| Concurrent positions confuse handoff (who's actually doing tower right now?) | PositionBar shows active TX prominently; the strip card shows "owned by USER (TWR)" with the seat in parens. Audit log records every TX switch + every position claim/release. |
| Scope sprawl in `ControllerScope` union | New scopes require admin grant; runtime enforcement is a single helper `userHasScope(user, scope)`. The union string is just a label; no new authorization surface. |
| CapCom dynamic positions accumulate forever | Auto-archive 5 min after landing AND unclaimed. Cron sweep nightly to purge orphans (vessel deleted but position never archived). |
| Recovery drift ellipse misleads when sea currents are unknown | Doc'd in tooltip: "Estimate based on last-known surface velocity, decayed 50% per minute. Real currents not modeled." Grows visibly to set expectations. |
| RSO ABORT button hit by mistake | 3-second confirm-tap, free-text reason field (env-flagged). Action is loud but reversible — the alert can be resolved + scrubbed if it was an error. |
| User with `all` scope unintentionally inherits `range-safety` | `all` explicitly maps to `[tower, ground, approach, range-safety, recovery, capcom]` — documented. Admins managing legacy `all`-scope users get an upgrade-prompt UI in Phase 1: "this user previously had `all`, which now also includes RSO/Recovery/CapCom — keep or restrict?" |
| Multi-position user fails to notice an alert on a non-active position | Alert chip on PositionBar lights red + chime; AlertsBanner pins critical regardless of position. |
| LiveKit room count grows linearly with crewed missions (CapCom subrooms) | Each mission = one subroom; subrooms close on archive. Document a hard cap (`MAX_ACTIVE_CAPCOM_SUBROOMS`, default 50) and revisit pricing once the feature lands. |
| Per-position keybinding conflicts with KSP keybindings (Phase 6) | Default keybindings only on the web; plugin keybindings opt-in via TowerModSettings. |

---

# Test plan

- **Concurrent claim:** User with scopes `["tower", "range-safety"]` claims tower-ksc, then rso-ksc. PositionBar shows both chips. Active TX defaults to most recently claimed (rso-ksc). Voice publishes only on rso frequency. Both filters apply.
- **TX switch latency:** Click tower chip → active TX flips, voice publish moves to tower freq within 1 s.
- **Cap enforcement:** With cap 2, attempt to claim a third position → 409 with explanatory body.
- **Auto-promote on release:** Hold 3 positions, release the active TX → server promotes the next-most-recent.
- **Cross-frequency emergency overhear:** Mayday fires on a monitored (non-active) frequency → chip turns red, audio gain +6 dB, banner appears.
- **RSO abort flow:** Claim rso-ksc, click ABORT, 3-s confirm hold → critical alert with `source: "rso-abort"` lands on every controller; pilot HUD shows the abort banner; pilot's `ActionGroup.Abort` is NOT auto-fired.
- **Recovery splashdown:** Vessel splashes → recovery alert auto-fires; recovery-ksc desk shows splashdown coords; drift ellipse grows over 5 min; "Mark recovered" closes alert.
- **CapCom dynamic position:** Pilot achieves orbit with crew → `capcom-mission-XXX` appears in "+ Add position…" popover for any user with `capcom` scope, filtered to the right world. Two CapCom claim attempts → second 409s.
- **CapCom auto-archive:** Vessel lands, position unclaimed for 6 min → archived from the popover.
- **Back-compat:** Existing `controller` user with `controllerScopes` undefined → still able to claim every airport-fixed position.
- **Admin scope edit:** Admin removes `range-safety` from a user mid-claim → their next claim attempt 403s; they keep their existing held position until they release it (no forced kick).
- **Voice token regrant on switch:** Server re-issues LiveKit token on every TX switch with the new publish-room set; existing room subscriptions stay alive.
