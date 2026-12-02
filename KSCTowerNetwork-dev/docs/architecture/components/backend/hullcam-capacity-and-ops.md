# Capacity planning — CPU, bandwidth, and RAM

**Does HullCam hurt my server?** It can add measurable load, but the design caps the worst case and avoids work when nobody is watching.

| Resource | What drives it | Mitigations already in code |
|---|---|---|
| **CPU** | `sharp` resize + mozjpeg/WebP on the **first** `GET snapshot.jpg` for each new frame; concurrent viewers share one in-flight encode. | Cached per frame until the pilot posts a newer JPEG. **If nobody GETs**, no re-encode CPU — the store only holds raw bytes. |
| **Bandwidth (ingress)** | Pilot `POST` cadence × frame size × number of cameras. | Plugin defaults **1 fps** (max **2**); server **`hullcamLimiter`** caps at **5 POST/s per user**; body **`≤ 192 KB`** per frame (`express.raw` limit). |
| **Bandwidth (egress)** | Each tower browser polls **~1 Hz per tile**; N viewers × M cameras multiplies bytes out. | Egress is much smaller than raw JRTI thanks to **downscale + WebP/JPEG cache** (see table above). First viewer pays the encode; others hit the cache. |
| **RAM** | One latest frame per `(sessionId, cameraId)` in memory. | **`MAX_CAMERAS_PER_SESSION`** (8) × **`MAX_SESSIONS`** (128) × **192 KB** theoretical ceiling ≈ **192 MB** if every slot were full-sized — a defensive upper bound, not a typical steady state. Stale frames are swept. |

**Practical expectation:** a single pilot with one camera at ~1 fps and a few controllers is modest compared to voice or heavy telemetry; many simultaneous viewers on the same camera chiefly cost **egress bandwidth** and **poll QPS**, not unbounded RAM.

Variants and tunables (top of `hullcamCompress.ts`):

| Tunable | Default | Notes |
|---|---|---|
| `TARGET_WIDTH_PX` | `960` | Largest tile size the SPA actually renders. Larger inputs are downscaled, smaller ones are left alone (`withoutEnlargement: true`). |
| `JPEG_QUALITY` | `78` | mozjpeg quality. Visually indistinguishable from JRTI default, ~50% smaller. |
| `WEBP_QUALITY` | `72` | WebP at 72 ≈ JPEG at 80 quality, ~25–35% smaller again. |

# Content negotiation

`GET /v1/hullcam/:sessionId/:cameraId/snapshot.jpg` returns:

- `image/webp` when the request `Accept` header includes `image/webp` (every modern browser does this transparently for `<img>` tags).
- `image/jpeg` (downscaled mozjpeg variant) otherwise.
- The raw JRTI bytes as a fallback if both encoders fail.

Response headers:

| Header | Purpose |
|---|---|
| `Vary: Accept` | Critical if you put a CDN in front — without this, a webp byte stream might be cached and served to a jpeg-only client. |
| `Cache-Control: no-store, max-age=0` | Frames change at 1 Hz; never cache. |
| `X-Frame-Age-Ms` | `Date.now() - frame.updatedAtMs`. Surfaced to the UI so it can render an "age" indicator. |
| `X-Frame-Bytes-Orig` | Raw bytes the pilot posted. Compare to `Content-Length` in DevTools to eyeball the savings. |

# Verifying the pipeline

Quick end-to-end smoke test you can run against a local dev backend (port
`48787`, `DEV_OPEN_AUTH=true`) — POSTs a synthetic 1280×720 JPEG, then GETs
it back twice with different `Accept` headers to exercise both encode paths
plus the in-memory cache hit:

```bash
node -e "
const http = require('http');
const sharp = require('sharp');
function req(path, method, body, headers) {
  return new Promise(r => {
    const q = http.request({ hostname:'127.0.0.1', port:48787, path, method,
      headers: { ...headers, Authorization:'Bearer dev-bypass' } }, res => {
      const c = []; res.on('data', x => c.push(x));
      res.on('end', () => r({ status:res.statusCode, ct:res.headers['content-type'],
        vary:res.headers.vary, age:res.headers['x-frame-age-ms'],
        orig:res.headers['x-frame-bytes-orig'],
        bytes:Buffer.concat(c).length,
        sig:Buffer.concat(c).slice(0,4).toString('hex') }));
    });
    if (body) q.write(body);
    q.end();
  });
}
(async () => {
  const jpeg = await sharp({create:{width:1280,height:720,channels:3,
    background:{r:80,g:120,b:60}}}).jpeg({quality:75}).toBuffer();
  console.log('orig JPEG:', jpeg.length, 'bytes');
  console.log('POST:', await req('/v1/hullcam/dev-shared/777', 'POST', jpeg,
    { 'Content-Type':'image/jpeg','Content-Length':jpeg.length,
      'X-Camera-Name':'SmokeTest' }));
  console.log('GET (webp):', await req('/v1/hullcam/dev-shared/777/snapshot.jpg',
    'GET', null, { Accept:'image/webp,image/*' }));
  console.log('GET (jpeg):', await req('/v1/hullcam/dev-shared/777/snapshot.jpg',
    'GET', null, { Accept:'image/jpeg' }));
  console.log('GET (cache):', await req('/v1/hullcam/dev-shared/777/snapshot.jpg',
    'GET', null, { Accept:'image/webp' }));
})();"
```

Expected:

| Call | Status | `Content-Type` | First 4 bytes | Notes |
|---|---|---|---|---|
| POST | 200 | `application/json` | `{"ok` (`7b226f6b`) | `nextFrameMs: 1000` in body |
| GET (webp) | 200 | `image/webp` | `RIFF` (`52494646`) | Vary: Accept, X-Frame-Bytes-Orig matches POST size |
| GET (jpeg) | 200 | `image/jpeg` | JPEG SOI (`ffd8…`) | Different size from webp call |
| GET (cache) | 200 | `image/webp` | `RIFF` | Identical bytes to first webp call (cache hit) |

Sanity numbers from a clean run against the synthetic frame: 5669-byte
input → 1004-byte WebP (~82% smaller) → 1856-byte mozjpeg (~67% smaller).
Real JRTI frames have actual detail and won't compress quite this well —
expect ~50–60% reduction, matching the variants table above.

# When things go wrong

- **Sharp / libvips broken on a host (rare on Linux/Windows, common on niche CPU archs)**: the encode catches the exception, sets `optimizationFailed`, logs once via `logger.warn`, and serves the original bytes. The relay keeps working, just at full bandwidth.
- **Plugin sending oversized frames**: 413 from express.raw before the route handler runs. Plugin should respect its own `HullCamMaxBytes` (default 192 KB, max 512 KB in `settings.cfg`) but the server clamp is the real defense.
- **Plugin sending non-JPEG bytes with `Content-Type: image/jpeg`**: `express.raw` will accept the body, the SOI marker check rejects it with 400.
- **Plugin sending JPEG with wrong `Content-Type`**: `express.raw` skips it, body comes through as `{}` from the upstream parser, the `Buffer.isBuffer && length > 0` check rejects with 400.
- **An attacker spamming the `KSC-TOWER-*` namespace under their own auth**: rate-limited to 5 fps/user; their stream id is determined by SHA-1 of their email so they can't overwrite somebody else's tower view. Worst they can do is fill 8 cameras under their own id.
