# HullCam pipeline

End-to-end flow for the JRTI → backend → tower JPEG relay. Two modules cooperate:
`services/hullcamStore.ts` (plain in-memory data + caps) and
`services/hullcamCompress.ts` (lazy sharp re-encode). Routes live in
`routes/api.ts`, search for `/hullcam/`.

## Transport stack (what is and is not "HTTP")

| Leg | Protocol | Notes |
|---|---|---|
| JRTI ↔ KSP plugin | **HTTP** to `127.0.0.1` (configurable host/port) | Third-party mod API (`/cameras`, `/camera/{id}/snapshot`). No TLS; traffic stays on the pilot PC. |
| KSP plugin ↔ tower API | **Same as `ApiBaseUrl`** | Typically `http://` against a dev backend or `https://` in production — not HullCam-specific. |
| Browser ↔ tower API | **HTTPS or HTTP** per how the SPA is deployed | `HullCamPanel` builds URLs from `getApiBase()` + `/v1/hullcam/...`. List + snapshot use **GET with `Authorization: Bearer`** so we cannot use a dumb `<img src="https://…">` without exposing the token. |
| Live WebSocket / UDP | **Not used for JPEG pixels** | Meta/presence may subscribe over the live channel, but each frame is still pulled via `GET snapshot.jpg` today. |

## Limits at every hop

| Hop | Limit | Where | Why |
|---|---|---|---|
| Plugin → backend body size | **192 KB** per frame | `HULLCAM_MAX_BODY_BYTES` in `routes/api.ts`, enforced by `express.raw({ type: "image/jpeg", limit })` | JRTI's typical 1280×720 q75 frame is 30–80 KB. 192 KB covers a generous q95 frame; anything larger is misconfigured JRTI or a malicious client. Wrong content-type → empty body → 400. |
| Plugin → backend rate | **5 frames/sec/user** | `hullcamLimiter` in `middleware/rateLimit.ts` | Plugin defaults to 1 fps, clamps at 2 fps. Server cap is the worst-case ceiling we're prepared to spend per attacker. Worst-case ingress per attacker: 5 × 192 KB = 960 KB/s. |
| Plugin → backend content | **JPEG SOI (0xFF 0xD8)** | `routes/api.ts` after the raw parser | Stops anything that obviously isn't a JPEG from being served back to the tower's `<img>`. |
| Camera name | **64 chars after sanitization** | `routes/api.ts`, raw header capped at 256 chars before `decodeURIComponent`, then C0/C1 control chars and bidi-override codepoints (`U+202A..U+202E`, `U+2066..U+2069`) stripped | React already escapes HTML so XSS is moot; this is about log integrity and any future non-React renderer. |
| Cameras per session | **8** (matches JRTI's `MaxOpenCameras`) | `MAX_CAMERAS_PER_SESSION` in `hullcamStore.ts` | New camera ids past the cap are dropped; updates to already-tracked ids always succeed so a misbehaving pilot can't lock a real session out. |
| Sessions in store | **128** | `MAX_SESSIONS` in `hullcamStore.ts` | Eagerly enforced inside `putFrame` (oldest-first eviction), not just lazily by the 30 s sweeper. Worst-case memory: 128 × 8 × 192 KB ≈ 192 MB. |
| Frame staleness | **10 s** | `STALE_MS` in `hullcamStore.ts` | `getFrame` returns null past this; `GET /snapshot.jpg` then responds `503 {reason: "los"}` so the UI distinguishes "lost feed" from "no such session". Sweeper drops stale frames every 30 s. |
| Authorization | Pilot of session, **except** `KSC-TOWER-*` namespace | `routes/api.ts` | The `KSC-TOWER-*` namespace is intentionally session-rowless and writable by any signed-in user — it's the "look out the tower window" feed (see [ghosts-and-tower-view](../../../plans/telemetry/ghosts-and-tower-view/README.md)). The plugin namespaces by SHA-1 of the user's email so two users don't collide. |

## Egress: lazy re-encode + cache

The pilot uploads at 1 fps but every viewer polls at 1 fps too, so egress = N viewers × ingress. `services/hullcamCompress.ts` re-encodes once per frame and caches the result on the `HullCamFrame` itself.

- **First viewer GET on a fresh frame** → one sharp call (~5–15 ms), result cached on the frame.
- **Concurrent viewers GET the same frame** → all share the in-flight `Promise` (`webpPromise` / `optimizedJpegPromise`), one encode total per frame.
- **Subsequent polls** → cache hit until the pilot uploads a new frame; the new `HullCamFrame` object has empty cache fields and the cycle restarts.
- **No viewers** → 0% extra CPU, frames sit in the store unencoded.
- **sharp throws** → `optimizationFailed` flag set on the frame, original bytes are served. The next frame retries from scratch.
