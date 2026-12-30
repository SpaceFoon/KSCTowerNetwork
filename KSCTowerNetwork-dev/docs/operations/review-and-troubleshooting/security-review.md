# Part A — Security, footguns, and logic (review)

## Already documented

The repo’s [`AUDIT.md`](../../development/audits/AUDIT.md) remains the authoritative checklist. Several **Critical/High** items are **partially or fully fixed in current code**, including:

- `DEV_OPEN_AUTH` defaulting to off (no silent open relay).
- CORS: explicit allowlist instead of reflecting arbitrary `Origin`.
- Web login: empty `WEB_LOGIN_USERS_JSON` rejects logins unless dev-only `DEV_DEFAULT_WEB_USER` is explicitly enabled.
- Lobby roster: non-mods no longer receive other pilots’ raw user ids (identity fields scrubbed).
- Plugin exchange codes: Redis `SET … NX` reply is checked; collisions retry.
- Bans: composite `(user_id, kind)` so mute doesn’t clobber ban.
- Tower queue: `claimNextTowerForSession` uses `ZREM` so two callers can’t claim the same controller.

Skim **AUDIT.md** before changing auth, persistence, or the voice bridge.

## Security & operations

1. **Voice bridge → backend authentication — [FIXED]**
   The production bridge uses an expiring bearer grant scoped to ops token requests for explicit sessions. The existing session access check still runs. See [provisioning and rotation](../../architecture/components/VOICE_BRIDGE.md#production-credentials).

2. **JWT verification without explicit `algorithms`** — **FIXED**  
   All app JWT verifies in `backend/src/middleware/auth.ts` pass `{ algorithms: ["HS256"] }`.

3. **`KSC-TOWER-*` hullcam namespace + predictable ids**  
   Tower stream ids are derived from a hash of normalized email. Anyone who knows the pilot’s email can compute the same `KSC-TOWER-*` id. Any authenticated user can publish frames to that namespace (no pilot-only check). That’s a targeted harassment / stream-spoof vector if email is known.

4. **Trust proxy**  
   `TRUST_PROXY` must match your edge. Wrong settings → spoofed `X-Forwarded-For` (weak bans/rate limits) or everyone sharing one IP (over-broad blocking).

5. **Registered users file path**  
   `REGISTERED_USERS_PATH` is resolved from `process.cwd()`. If the service cwd isn’t what you expect (systemd, Docker), the file can be wrong or “empty after restart.”

6. **Plugin transport**  
   Tokens live in `auth.cfg` and are sent as Bearer. HTTP on an untrusted network is MITM-risk; prefer HTTPS for `ApiBaseUrl` in real deployments.

## Logic & consistency

7. **`anon-{MachineName}` tower-stream id**  
   With no email, the `KSC-TOWER-*` id uses the machine name; two accounts on one PC could theoretically collide in that namespace (edge case).

8. **Fragile JSON parsing in the plugin**  
   `TowerLoginGui` still extracts `"token"` / `"code"` with regex. **Closed, not changed**: the plugin builds on KSP Mono with csc.exe on Windows and cannot be compiled or tested in CI here; the backend returns flat string fields and the regexes are anchored to quoted keys, so a rewrite is risk without a verified gain.

9. **`ResolveUnderKspRoot` allows absolute paths** — **FIXED**  
   Rooted paths are resolved and refused if outside the KSP root.

## Voice bridge (still relevant)

10. **Control socket** — **FIXED**: buffer capped by `CTL_MAX_BUFFER_BYTES`; overflow replies `ERR control buffer overflow` and destroys the socket.

11. **Concurrent `MIC_ON`/`MIC_OFF`**: async handlers can complete out of order under load (PTT edge cases).

## Questions to resolve in your deployment

- **`KSC-TOWER` publish policy**: Is “any logged-in user can publish to a guessed id” acceptable, or should publish be bound to the owning account?
- **Multi-instance backend**: More than one Node process behind a load balancer can split in-memory state vs Redis; behavior can be subtle.
