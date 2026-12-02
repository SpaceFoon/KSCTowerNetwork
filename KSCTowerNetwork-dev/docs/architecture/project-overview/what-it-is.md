# What this thing is

**KSCTowerNetwork** is a Kerbal Space Program multi-machine "air-traffic
control" experience. A pilot runs KSP with the mod installed. A controller
opens a web app in any browser. They share:

- **Voice** — duplex realtime audio (LiveKit Cloud).
- **Telemetry** — pilot's vessel position/altitude/heading/etc. POSTed to the
  backend, drawn on the controller's map.
- **Text** — ACARS-style chat (in-game panel + web Chat Desk + DMs).
- **Hull-cam video** — pilot's JRTI HullCam JPEGs forwarded to the controller's
  Tower Desk (~1 Hz).
- **Tower-side controls** — queues, role-gated session ownership, scoring,
  countdown HUDs, runway/world map awareness, moderation.

There is **no shared physics, no shared save**. It's an ATC layer on top of
otherwise-vanilla KSP.

The longer-term vision (see [plan-docs.md](plan-docs.md)) layers in flight strips,
clearance workflows, ghost traffic in-game, an in-game tower view stream, ATIS
broadcast, and multi-seat controller roles (ground, approach, range safety).
