# Safety + audit

- Rate-limited per actor: 10 force-tunes / minute and 30 suggested-tunes / minute, both per `userId`. Rejected with `429`.
- Every push (suggest, accept, decline, expire, force) writes one entry to the operational timeline ([REAL_TOWER_ROADMAP.md](../../REAL_TOWER_ROADMAP.md) section 7) with: actor, target, mode, before/after tuning, reason, outcome.
- Forced tunes additionally surface on the AdminDesk audit feed and increment a per-mod counter for abuse review.
- A target whose forced-tune count from a single non-owner mod exceeds 5 in 10 minutes flags a supermod alert. Cheap, easy to tune, prevents mods using force-tune as harassment.
- Self-tune via the existing endpoints is *not* affected — pilots can always re-tune themselves back, including immediately after a forced move. Mods enforce, they don't pin. Pinning a target to a frequency is a separate, higher-permission action (deferred — out of scope for v1).

# Phasing fit

- Phase 1 ships the backend endpoints + audit hook only (admin can curl-force a tune; no UI).
- Phase 2 adds the web banner + Hand-off dropdown.
- Phase 3 adds the plugin banner + bridge wiring.
- Plugs into the existing Phase 5 (Tower handoff): a "transfer to next sector" button is just a controller-initiated suggested tune issued as part of the handoff brief.
