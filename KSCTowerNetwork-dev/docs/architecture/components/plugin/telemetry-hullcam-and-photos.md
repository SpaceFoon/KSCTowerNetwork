# Telemetry publisher

`TowerTelemetryPublisher` is the high-frequency path. Per tick:

1. Build a JSON payload from `FlightGlobals.ActiveVessel` (lat/lon, AGL, ASL,
   surface speed, vertical speed, attitude, biome, gear/lights/RCS/SAS
   flags, mass, crew, optional vessel target, subsystems snapshot, etc.).
   The publisher also attaches **lightweight, plugin-side** fields so the tower
   does not re-derive KSP math: **`sampleUnixMs`** (UTC epoch ms); **smoothed**
   `smoothedLat` / `smoothedLon` / `smoothedAslAlt` with **`smoothedPositionValid`**
   (raw `lat`/`lon`/`aslAlt` remain authoritative for backend scoring); **ENU**
   surface velocity `srfVelNorth` / `srfVelEast` / `srfVelUp`; on **Kerbin** only,
   KSC-sector hints aligned with the web aero charts (`distKSC`, `bearingKSC`,
   `alignErr`, `activeRunway`, `kscAerodrome`, `onApproach`, `landing`,
   `flightPhase`, `touchdownEtaSec`); **`radioFreqMhz`** / **`radioPtt`** from the
   tuned channel + `TowerPttBus`; and **`fuelLow`** from main propellant totals.
   While **`onApproach`**, it may post debounced **`[CALL] … km from KSC`** lines
   to **`POST /v1/session/{sessionId}/messages`** (same bearer as ACARS; can fail
   if session chat is blocked — callouts are optional).
2. Send that JSON over **`POST /v1/telemetry/{sessionId}`** using HTTPS.
   Optional UDP is only for local development with an empty token and the
   loopback backend listener enabled.
3. Backend response includes `nextTelemetrySeconds` and (optionally)
   `countdown`, `takeoffClearanceAtMs`, `radio`, `stagingMoveRequest`, plus tower echo fields
   when present: `clearances`, `recentViolations`, `phaseTimeline`,
   `approachSequence`, `lastLandingQuality` (same shape as HTTP and local UDP;
   `TowerTelemetryPublisher.ParseClearances` feeds `TowerClearanceState` for
   the in-cockpit HUD).
4. Re-arm the timer with the returned interval.

This is what makes the controller's map "live" without overwhelming a slow
link — the backend can dial it from 5 s default down to 1 s when the craft
is on short final. **`TowerGhostFleet`** reads other pilots from
`/v1/tower/active-aircraft` and uses **smoothed** lat/lon/ASL when the snapshot
includes `smoothedPositionValid` so local render matches the tower map.

**Server session lifetime:** Each successful telemetry POST updates
`lastTelemetryAt`. If samples stop for longer than the tower host's
`PILOT_IDLE_CLOSE_SECONDS` (default 120), the backend may **soft-close** the
tower session (same as the web lobby **Close**), which drops the room from
`/v1/lobby/rooms` and clears everyone's active-room binding. Operators tune this
via [settings-reference → Telemetry](../../reference/settings-reference/backend-env.md#telemetry); pilot
symptoms are covered in [TROUBLESHOOTING.md → Lobby and tower sessions](../../../operations/TROUBLESHOOTING.md#lobby-and-tower-sessions).

# HullCam relay

`TowerHullCamRelay` discovers cameras and pulls JPEG snapshots from **Just
Read The Instructions**' local HTTP API (defaults to `http://127.0.0.1:8080`;
see `HullCamJrtiBaseUrl` in [settings-reference](../../reference/settings-reference/README.md)).
It does **not** watch a folder on disk — every frame is `GET` from JRTI, then
`POST` to the tower backend.

For each frame:

1. `GET` snapshot bytes from JRTI (`/camera/{id}/snapshot`).
2. `POST` to `/v1/hullcam/{sessionId}/{cameraId}` on `ApiBaseUrl` (raw body,
   `Content-Type: image/jpeg`).
3. Drop frames that arrive faster than the configured upload cadence so we
   don't saturate uplink, and drop frames larger than `HullCamMaxBytes` so we
   never round-trip a payload the backend will 413 anyway.

**Why HTTP?** JRTI only speaks plain HTTP on loopback — there is no TLS or
WebSocket option there. That hop never leaves the pilot's machine. The hop
from KSP to your tower API uses whatever scheme is in `ApiBaseUrl` (often
`http://` in dev, `https://` in production).

The backend keeps **only the latest** frame per camera; the controller's
`HullCamPanel` uses bearer-authenticated `fetch` (not a bare `<img src>`) to
`GET` `/v1/hullcam/{sessionId}/{cameraId}/snapshot.jpg` on a ~1 Hz timer — see
comments in `web/src/components/HullCamPanel.tsx`. Frames are not pushed over
the live WebSocket today; the snapshot path is simple JPEG-in, JPEG/WebP-out.

The snapshot handler re-encodes the JPEG (downscale + mozjpeg, optionally WebP
via `Accept` negotiation) on the fly the first time a viewer asks for it — see
[backend → HullCam pipeline](../backend/hullcam-transport-and-limits.md#hullcam-pipeline) for sizing,
limits, lazy-encode cache, and **server CPU / bandwidth / RAM** expectations.

## Saved craft photo relay

`TowerCraftThumbnailPublisher` runs in Flight. With a pilot session, bearer
and enabled beacon, it checks the active vessel every five seconds and POSTs
an existing PNG to `/v1/craft-thumbnail/:sessionId`. It refreshes once per
minute, retries failures/missing files after 30 seconds, and rechecks on
session/vessel/name changes. Tower View streamers are excluded. Only image
bytes and the URL-encoded craft name are sent; no save path or craft file is
uploaded. Files over 256 KiB are skipped.

Lookup tries exact SPH/VAB names under KSP `thumbs/`:
`<save>_<facility>_<craft>.png`,
`saves_<save>_Ships_<facility>_<craft>.png`, and
`<save>_Ships_<facility>_<craft>.png`. Renamed, unsaved or nested-folder craft
without one of these exact names have no photo. If both SPH and VAB contain
the name, SPH is preferred. Staging/docking may change the craft after the
editor thumbnail was saved. The backend checks the name against current
telemetry before accepting/serving it. Autosaves, other saves and generic
aircraft photos are not substituted.

For a source checkout outside KSP, pass `-KspManagedPath` to `build-plugin.ps1`
with the installed game's `KSP_x64_Data/Managed` directory. Output stays in
this checkout's `obj/` and `GameData/`. The quoted compiler arguments were
verified with Windows PowerShell (`powershell.exe -NoProfile -ExecutionPolicy
Bypass -File .\build-plugin.ps1 -KspManagedPath 'C:\path\to\KSP_x64_Data\Managed'`).
