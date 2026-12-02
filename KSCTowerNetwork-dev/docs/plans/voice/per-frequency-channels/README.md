# Per-frequency channels plan

Plan to replace the per-session voice room with persistent ATC frequencies (one primary, many monitors).

- [overview.md](overview.md): Purpose, design intent, non-goals, world scoping
- [frequency-model.md](frequency-model.md): Default KSC frequency set, persistent rooms, talk vs monitor
- [backend-design.md](backend-design.md): Architecture, registry, tokens, tuning state, tune API
- [move-users-modes-and-api.md](move-users-modes-and-api.md): Controller or mod re-tunes another user: modes, API, push
- [move-users-chat-and-ux.md](move-users-chat-and-ux.md): Chat-number-as-tune, tower UX, plugin UX
- [move-users-safety.md](move-users-safety.md): Safety, audit and phasing of forced re-tune
- [atis-web-plugin.md](atis-web-plugin.md): ATIS bot tuning, FrequencyTuner web UI, plugin changes
- [phasing.md](phasing.md): Six delivery phases
- [risks-and-tests.md](risks-and-tests.md): Risks, mitigations and test plan
- [files-touched.md](files-touched.md): Forward-looking file inventory
