# Part A - Ghost fleet (in-game traffic)

## Pilot-to-pilot is the primary case

The ghost fleet works between *any* two KSP clients, not just pilot-to-tower. Every install runs both halves of the loop:

- It already publishes its own position via [TowerTelemetryPublisher.cs](../../../../PluginSrc/TowerTelemetryPublisher.cs) (existing).
- It will subscribe to everyone else's via the new `TowerGhostFleet` module (new).

Concrete example with three concurrent pilots A, B, C all flying near KSC:

| Client | Sees as ghosts |
|--------|----------------|
| Pilot A | B and C (if in range) |
| Pilot B | A and C (if in range) |
| Pilot C | A and B (if in range) |
| Tower view | A, B, C (if in range of the tower marker craft) |

No client is special. The tower view is only distinguished by *what it does with its hull cam*, not by what it sees in-scene. This means:

- A pilot landing at KSC sees other landing aircraft directly in their cockpit view.
- Formation-flying RP works (loosely - no shared physics, but visual presence is enough for "fly past my wing" moments).
- The tower's hull cam, the pilot's cockpit, and the web Tower Desk's map all show the same set of aircraft from different vantage points - because the data source is the same `/tower/active-aircraft` snapshot.

Authorization, range filtering, settings, and pool sizing in the rest of this section apply identically to every client; nothing is tower-specific in `TowerGhostFleet` itself.

## Backend gap

There is no efficient endpoint today to fetch "all currently-active sessions with their latest telemetry." The plugin would be forced into N+1 calls of `GET /v1/session/:id`. The closest existing route is `GET /v1/admin/rooms/tower`, which is admin-only.

**New endpoint:** `GET /v1/tower/active-aircraft`

- Auth: any authenticated user (pilot or tower role); not admin-gated.
- Response: array of sanitized session snapshots `{ sessionId, callsign, craftName, craftMapIcon, bodyName, lat, lon, aslAlt, radarAlt, heading, surfaceSpeed, verticalSpeed, universalTime, updatedAt, stale }`.
- Excludes: closed sessions, sessions with `BeaconActive=false`, sessions older than `STALE_CUTOFF_SECONDS` (default 60 s), and the caller's own session.
- Pagination: capped at `MAX_ACTIVE_AIRCRAFT` (default 32) - matches roadmap scale assumption of ~3-4 active pilots.
- Lives next to the existing telemetry handlers in [backend/src/routes/api.ts](../../../../backend/src/routes/api.ts) and reads via [backend/src/services/repository.ts](../../../../backend/src/services/repository.ts).

## Plugin module: `TowerGhostFleet`

New `[KSPAddon(KSPAddon.Startup.Flight, false)]` MonoBehaviour modeled on [TowerTelemetryPublisher.cs](../../../../PluginSrc/TowerTelemetryPublisher.cs) and [TowerHullCamRelay.cs](../../../../PluginSrc/TowerHullCamRelay.cs).

**Poll loop**

- Period: starts at 3 s, accepts a server-driven `nextActiveAircraftSeconds` field on the response (clamped 1-15 s), same pattern as `nextTelemetrySeconds` in `TowerTelemetryPublisher`.
- Bails when `!FlightGlobals.ready`, no active vessel, vessel is `DEAD`, or the toggle in settings is off.
- Filters server response to: same `mainBody.bodyName` as the local active vessel, and within `GhostVisualRangeKm` (haversine distance + altitude delta capped). Default 5 km, max 25 km.
- Filters out our own `SessionId`.

**Proxy spawn**

- Pool of N=`GhostMaxConcurrent` (default 8) preallocated proxy roots.
- One root per ghost, parented under a `DontDestroyOnLoad` "GhostFleet" container.
- Mesh source: at first run, walk `PartLoader.LoadedPartsList`, pick three reference parts keyed off `craftMapIcon` already emitted by [TowerTelemetryPublisher.cs](../../../../PluginSrc/TowerTelemetryPublisher.cs):
  - `plane` -> Mk1 cockpit + Mk1 wing strake
  - `rover` -> probe core + rover wheel
  - `rocket` -> Mk1 capsule + small fuel tank
- Clone the `MeshFilter`/`MeshRenderer` chain only. No `Rigidbody`, no `Part`, no `Collider`, no PartModules, no FX. Set layer to a non-collision layer (e.g. layer 19 / `PhysicalObjects` masked off).
- Cache the cloned mesh hierarchy as a prefab on `Awake` of the singleton; reuse for every spawn.

**Per-tick update**

- For each in-range session, look up its proxy (or claim a free pool slot).
- Position: `mainBody.GetWorldSurfacePosition(lat, lon, aslAlt)`.
- Orientation: yaw from `heading`, pitch and roll skipped in v1 (set to surface-up).
- Smoothing: linear interpolate from previous sample to current using `universalTime` deltas; clamp jump to ~500 m/sample to avoid teleport pops.
- Out-of-range or stale (>`GhostStaleSeconds`, default 15 s) -> fade material alpha over 1 s, return slot to pool.
- Vessel switch (`GameEvents.onVesselChange`) -> clear all slots and rebuild on next tick.

**Settings additions** to [TowerModSettings.cs](../../../../PluginSrc/TowerModSettings.cs):

| Key | Default | Notes |
|-----|---------|-------|
| `EnableGhostFleet` | true | Master toggle, mirrored on the radio panel |
| `GhostVisualRangeKm` | 5.0 | Hard-capped at 25 |
| `GhostMaxConcurrent` | 8 | Pool size |
| `GhostStaleSeconds` | 15 | Telemetry age past which the ghost fades |
| `GhostPollSeconds` | 3.0 | Initial poll period; server overrides |

## Failure modes

- Backend offline: same long-backoff pattern used by [TowerHullCamRelay.cs](../../../../PluginSrc/TowerHullCamRelay.cs) `HandleJrtiUnreachable`.
- Mesh ripper fails (KSP version drift): fall back to a primitive `Cube` scaled to a plausible vessel size; log once.
- Ghost overlapping local craft: render-only + non-collision layer means worst case is z-fighting; acceptable for v1.
