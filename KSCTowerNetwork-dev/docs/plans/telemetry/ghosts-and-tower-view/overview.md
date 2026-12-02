# Ghost Fleet & Tower View - Master Plan

> **World scoping:** Ghosts only render between players sharing the same `worldId` per [WORLD_AND_TIME_MODEL.md](../../../architecture/WORLD_AND_TIME_MODEL.md) - coordinate systems, body radius, and day-length all differ across planet packs, so cross-world ghost rendering is meaningless. Cross-world players appear in an "Other Worlds" sidebar instead of as scene proxies. The tower-view hull-cam is bound to the publisher's world; a different-world subscriber sees a "Tower view from Earth-RSS KSC" banner so they know whose universe they're looking into.

**Space Centre "Park at KSC tower" (`TowerJumpToWindow`):** disabled — moving `Camera.main` and patching `SpaceCenterCamera2` by reflection fought stock every frame (black sky, wrong framing, broken camera after exit). It is **not** part of the tower web feed. Details: [DISABLED_FEATURES.md](../../../product/DISABLED_FEATURES.md).

**Web tower lookout:** comes only from **Flight** + **Hullcam VDS Continued** + **JRTI** + [`TowerHullCamRelay.cs`](../../../../PluginSrc/TowerHullCamRelay.cs): JPEG snapshots from a `MuMechModuleHullCamera` on a **stationary vessel** at/near the tower, POSTed under `KSC-TOWER-*` when **Stream as Tower** is on. No dependency on Space Centre UI camera.

## Purpose

Add two cooperating features to KSCTowerNetwork that produce the *feeling* of multiplayer ATC operations without actually running synchronized physics:

1. **Ghost fleet** - lightweight, render-only stand-ins for other pilots' aircraft that appear in your KSP scene when they come into visual range, driven by the existing telemetry stream. **Symmetric and pilot-to-pilot by default**: every KSP client running the plugin is both a publisher of its own telemetry and a subscriber to everyone else's, so two pilots near each other each see the other as a ghost without any extra configuration. The tower view is just one more subscriber that happens to never move.
2. **Tower view** - a KSP client in **flight** at KSC with a **HullCam** aimed over the field (dedicated marker craft), streaming that view through the existing hull-cam relay (`KSC-TOWER-*` when streaming as tower), so web controllers see real-time silhouettes of the ghost fleet from the tower's actual perspective. The pilot's **main** camera is irrelevant; JRTI snapshots the HullCam module's render path.

The combined experience: a controller logged into the Tower Desk web UI watches a real KSP camera looking out across the runways, with ghost aircraft from other live pilots flying past it, while those same pilots see each other (and the tower's marker craft) as ghosts in their own games, while talking on the existing voice bridge.

Cross-references: this supersedes section 1 of [TELEMETRY_AND_TOWER_TRACKING_PLAN.md](../TELEMETRY_AND_TOWER_TRACKING_PLAN.md), slots into Phase 1-2 of [REAL_TOWER_ROADMAP.md](../../REAL_TOWER_ROADMAP.md), and reuses the audio plumbing in [VOICE_IMPLEMENTATION_PLAN.md](../../../archive/VOICE_IMPLEMENTATION_PLAN.md).

---

## Non-goals

- Not multiplayer. No shared physics, no shared save, no docking, no part interactions.
- Not authoritative position. Ghosts can teleport, jitter, or disappear without breaking anything.
- Not a separation tool. Conflict detection lives in the web tower stack, not in-game.
- Not a replacement for the per-pilot hull cams already supported by [TowerHullCamRelay.cs](../../../../PluginSrc/TowerHullCamRelay.cs); tower view is an additional, persistent feed.

---

## Architecture

```mermaid
flowchart LR
    subgraph pilotKsp [Pilot KSP client]
      pilotPub[TowerTelemetryPublisher] --> pilotPost["POST /telemetry/{sessionId}"]
      pilotJrti[JRTI HullCam] --> pilotRelay[TowerHullCamRelay]
      pilotRelay --> pilotHullPost["POST /hullcam/{sessionId}/{cam}"]
    end

    subgraph backend [Backend]
      pilotPost --> store[(telemetry store)]
      pilotHullPost --> hullStore[(hullcam store)]
      store --> activeApi["GET /tower/active-aircraft"]
      hullStore --> hullGet["GET /hullcam/{sessionId}"]
    end

    subgraph ghostKsp [Any KSP client - both publisher AND subscriber]
      ghostPub[Its own TowerTelemetryPublisher] --> pilotPost
      ghostPoll[TowerGhostFleet] -->|poll 2-5s| activeApi
      ghostPoll --> ghostMeshes[Render-only proxy GameObjects of every other in-range pilot]
    end

    subgraph towerKsp [KSP client w/ tower-role login]
      towerToggle["Stream as Tower toggle"] --> towerJrti[JRTI HullCam on tower craft]
      towerJrti --> towerRelay[TowerHullCamRelay - tower mode]
      towerRelay --> towerPost["POST /hullcam/KSC-TOWER/{cam}"]
      towerGhost[TowerGhostFleet] -->|poll| activeApi
      towerGhost --> towerScene[Ghosts visible in tower scene]
    end

    activeApi --> webDesk
    hullGet --> webDesk[Tower Desk web UI]
```

The pilot side is unchanged. The two new components (`TowerGhostFleet` plugin module and the tower-mode hull-cam path) both reuse existing endpoints, auth, and settings infrastructure.
