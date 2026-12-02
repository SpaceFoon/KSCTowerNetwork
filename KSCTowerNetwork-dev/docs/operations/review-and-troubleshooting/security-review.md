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

1. **Voice bridge → backend has no `Authorization` header**  
   The Node bridge only sends `Content-Type` and the dev identity header when fetching LiveKit tokens. The backend only honors `x-ksc-voice-identity` when dev open-auth is on; production forbids that env. **Strict production** deployments need a clear story: service JWT, proxy-injected bearer, or documented limitation. Verify your real setup matches what you assume.

2. **JWT verification without explicit `algorithms`**  
   `jwt.verify` in `backend/src/middleware/auth.ts` should ideally pass `algorithms: ['HS256']` to pin algorithm choice (defense in depth).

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
   `TowerLoginGui` still extracts `"token"` / `"code"` with regex. Fine until the API shape changes.

9. **`ResolveUnderKspRoot` allows absolute paths**  
   Rooted `BridgeExecutable` / working directory bypass the KSP root — misconfiguration can run the wrong binary (local footgun).

## Voice bridge (still relevant)

10. **Control socket**: data buffers until `\n` — no max line length → memory pressure if something sends garbage without newlines (local).

11. **Concurrent `MIC_ON`/`MIC_OFF`**: async handlers can complete out of order under load (PTT edge cases).

## Questions to resolve in your deployment

- **Production voice bridge**: How does `POST /v1/session/:id/livekit-token` authenticate when `NODE_ENV=production` and Clerk/app JWT is required?
- **`KSC-TOWER` publish policy**: Is “any logged-in user can publish to a guessed id” acceptable, or should publish be bound to the owning account?
- **Multi-instance backend**: More than one Node process behind a load balancer can split in-memory state vs Redis; behavior can be subtle.
