# Part B - Tower view (KSC look-out feed)

## Two deployment shapes (same wire protocol)

Either path produces the same thing on the wire: JPEG frames POSTed to `/v1/hullcam/{sessionId}/{cameraId}` from a KSP client in **flight** with a HullCam-equipped vessel **at KSC** (tower POV is part orientation + placement of that craft, not Space Centre `Camera.main`).

**B1. Auth-driven opt-in (primary path - new)**

Any KSP client whose logged-in account has a tower-eligible role can flip a toggle and become a tower-view source. No second machine required, though you'd typically dedicate a PC for it once it works.

- After [TowerLoginGui.cs](../../../../PluginSrc/TowerLoginGui.cs) succeeds, parse `role` out of the login response (`controller|mod|supermod|owner` -> tower-eligible; `pilot|guest` -> not).
- Add a `TowerStreamRole` field to [TowerModSettings.cs](../../../../PluginSrc/TowerModSettings.cs) populated from the response, plus an `IsTowerEligible` derived helper.
- On the existing radio panel ([TowerRadioGui.cs](../../../../PluginSrc/TowerRadioGui.cs)) add a new section, **only visible if `IsTowerEligible`**:
  - Toggle: `Stream as Tower` (default off).
  - Status line: current tower session id + cam count.
  - **No** Space Centre camera snap in MVP — the operator **loads the tower marker craft in flight** at the desired KSC coordinates and aims the HullCam part (build per `GameData/KSCTowerNetwork/PluginData/TOWER_CAM_README.txt`; optional prebuilt `.craft` later). Optional future work: a **flight-scene** "snap craft to tower coords" helper that only runs when `FlightGlobals.ready` and the vessel is safe to teleport — not the old `TowerJumpToWindow` SCC2 path.
- When the toggle is on:
  1. Override `SessionId` for outgoing hull-cam POSTs to a deterministic value `KSC-TOWER-{userId}` (so multiple controllers can each have their own tower stream during testing without collision).
  2. Suppress [TowerTelemetryPublisher.cs](../../../../PluginSrc/TowerTelemetryPublisher.cs) POSTs entirely (don't pollute the active-aircraft list with a "pilot" sitting on the tower).
  3. Force `BeaconActive = false` and grey out the beacon button.
  4. Keep voice + ghost fleet running normally - this client *should* see ghost traffic.
- Backend changes:
  - Whitelist sessionIds matching `^KSC-TOWER-[a-z0-9_-]{1,64}$` in the hull-cam upload handler in [backend/src/services/hullcamStore.ts](../../../../backend/src/services/hullcamStore.ts) so they bypass the "must belong to an open pilot session" check.
  - Add `GET /v1/tower/view-streams` returning the list of currently-publishing tower stream ids + their last frame timestamps; gated to tower roles.

**B2. Dedicated-PC mode (operational target)**

The serious deployment is a second PC running KSP 24/7, logged in as a controller, with the toggle latched on. Same code path as B1, just stable and unattended.

Setup checklist (lives in the doc, not the plugin):

1. Fresh KSP install in its own directory.
2. Install the same mod stack as a pilot: KSCTowerNetwork plugin, JRTI HullCam, Hullcam VDS Continued.
3. Log in with a `controller`-or-higher account.
4. Load your tower marker craft in **flight** (probe + Hullcam VDS camera, oriented over the runway / tower POV — see `GameData/KSCTowerNetwork/PluginData/TOWER_CAM_README.txt`).
5. Confirm the vessel is stationary at KSC and JRTI lists the camera (same checklist as any HullCam relay).
6. Flip `Stream as Tower` on.
7. Optional: launch KSP with `-popupwindow -screen-fullscreen 0` so the game can run minimized without losing the camera.

## Web changes

[TowerDesk.tsx](../../../../web/src/pages/TowerDesk.tsx) gets a new pinned panel:

- **Tower View tile**: dropdown picks from `GET /v1/tower/view-streams`, renders frames via the existing [HullCamPanel.tsx](../../../../web/src/components/HullCamPanel.tsx) component pointed at the selected `KSC-TOWER-*` session.
- Auto-selects the first available stream on load.
- Distinct visual treatment from per-pilot hull cams (e.g. labeled "TOWER LOOKOUT", placed at the top of the cam stack).

---

# The combined experience

Because every KSP client runs the same plugin (including the tower-view client), every client `TowerGhostFleet` against the same `/tower/active-aircraft` feed. That gives three independent payoffs from one mechanism:

**1. Pilot-to-pilot visual presence.** Two pilots within 5 km of each other on Kerbin each see the other's craft as a ghost in their own cockpit view. No multiplayer, no physics, but enough to fly approaches in trail, hold for traffic on final, or just wave on the apron.

**2. Tower window scene.** The tower-view client also renders the ghosts. Its hull cam captures them gliding past the runway and pushes that JPEG stream to the web. Web controllers watch real KSP footage with real-time silhouettes of real pilots.

**3. Web map convergence.** The Tower Desk map already plots each pilot from their telemetry; now the same dataset drives both the in-game ghost positions and the map markers, so what the controller sees on the map matches what they see out the tower window matches what each pilot sees in their cockpit.

End-to-end example with two pilots and a tower:

1. Pilot A (cockpit view) calls "Kerbal-12 short of 09" on voice.
2. Their telemetry hits the backend.
3. Pilot B's KSP, the tower-view KSP, and the web Tower Desk all poll `active-aircraft` on their next tick.
4. Pilot B sees A as a ghost holding short ahead of them in the conga line.
5. Tower-view client spawns A's ghost on runway 09's hold short line; its hull cam picks it up in the JPEG stream.
6. Web controller sees A both as a map marker and as a silhouette out the tower window, and clears them for takeoff over voice.
