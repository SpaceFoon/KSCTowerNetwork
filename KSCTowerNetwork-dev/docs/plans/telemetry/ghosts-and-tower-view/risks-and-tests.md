# Risks & mitigations

| Risk | Mitigation |
|------|------------|
| Mesh-ripping from `PartLoader` breaks across KSP patches | Cache on first load; fall back to `PrimitiveType.Cube` scaled appropriately; log once and continue. |
| Ghost teleport when telemetry samples skip | Linear interpolate by `universalTime`; clamp per-tick movement to a sane envelope; fade out and re-fade in on >`GhostStaleSeconds`. |
| Tower-view client accidentally publishes telemetry as a "pilot" sitting on the tower | Force-suppress in `TowerTelemetryPublisher` when `Stream as Tower` is on; force `BeaconActive=false`; backend additionally rejects telemetry posts whose sessionId matches `KSC-TOWER-*`. |
| Multiple controllers all toggle on at once and produce duplicate tower streams | Allow it. `view-streams` lists them all; UI lets the operator pick. Document a "primary tower" convention. |
| KSP audio bug freezes the unattended tower PC | Existing voice bridge anti-freeze work in [VOICE_IMPLEMENTATION_PLAN.md](../../../archive/VOICE_IMPLEMENTATION_PLAN.md) applies; tower PC should also disable its own mic capture in settings. |
| `KSC-TOWER-*` sessionId namespace collisions with future features | Reserve the prefix in the backend, document it, validate format on every hullcam POST. |
| Ghost fleet adds frame-rate cost on weak machines | `GhostMaxConcurrent` cap + render-only meshes keep it cheap; expose `EnableGhostFleet=false` for opt-out. |
| Space Centre camera hijack for "tower view" | **Do not** use for web feed; breaks `SpaceCenterCamera2` / atmosphere. Tower web video = **Flight** + HullCam + JRTI only. |

---

# Test plan

**Single-machine dev**

- Two KSP installs in separate directories pointing at the same backend.
- Account A flies a plane near KSC; account B flies another plane within 5 km.
- Verify each sees the other's ghost; verify ghosts despawn at >15 s stale or >5 km separation.

**Tower toggle**

- Log in as a `pilot` -> "Stream as Tower" section is hidden.
- Log in as a `controller` -> section visible; toggle off-by-default.
- Toggle on -> verify telemetry POSTs stop, beacon button greys out, hullcam POSTs go to `KSC-TOWER-*`, web tile shows frames within 2 s.
- Toggle off -> normal pilot behavior resumes within one telemetry tick.

**Backend integrity**

- Pilot account cannot POST to `/hullcam/KSC-TOWER-anything/*` (rejected: not tower-eligible).
- Telemetry POST to a `KSC-TOWER-*` sessionId is rejected.
- `/active-aircraft` excludes closed sessions, the caller's own session, and beacon-off sessions.

**Failure modes**

- Backend down: ghost fleet pauses cleanly; UI shows a quiet status line, no exception spam.
- JRTI not installed on tower PC: same long-backoff path as today; toggle still flips but cam count stays at 0 with a hint to install JRTI.
- Two controllers toggle on with the same userId (impossible by design but tested defensively): backend treats latest stream as authoritative for that session id.
