# HTTP API (selected — see `backend/src/routes/api.ts` for the full list)

Auth + identity:
```
POST /v1/auth/login                   email/password → tower_web JWT
GET  /v1/auth/me                      role + capabilities for the bearer
POST /v1/auth/plugin/exchange-code    web-side: get short-lived code
POST /v1/auth/plugin/exchange         KSP-side: code → plugin_session JWT
POST /v1/auth/guest                   anonymous → guest JWT
```

Tower queue + sessions:
```
POST /v1/queue/join                   join the tower controller queue
POST /v1/queue/leave
POST /v1/session/call                 pilot raises a call → sessionId returned
GET  /v1/session/:sid                 session record + latest telemetry
POST /v1/session/:sid/next-tower      rotate controller
POST /v1/session/:sid/block           block a user
POST /v1/session/:sid/clearance        controller: structured clearance strip (DB `clearances_json`)
POST /v1/session/:sid/expected-runway controller: expected landing runway id (wrong-runway RP)
POST /v1/session/:sid/runway-occupancy controller: manual runway occupied flag (in-memory)
```

Chat (session, lobby, DM):
```
GET  /v1/session/:sid/messages?since=ISO
POST /v1/session/:sid/messages
GET  /v1/lobby/messages
POST /v1/lobby/messages
GET  /v1/lobby/rooms
GET  /v1/dm/peers
GET  /v1/dm/:peer/messages
POST /v1/dm/:peer/messages
```

Telemetry / hull cam / world:
```
POST /v1/telemetry/:sid               KSP plugin heartbeat (drives map + scoring + countdown + tower hooks; reply includes clearances echo, violations, phase timeline, approach #, landing tier)
POST /v1/hullcam/:sid/:camId          JPEG frame upload
GET  /v1/hullcam/:sid                 list + recent frame for each cam
POST /v1/craft-thumbnail/:sid         pilot's saved editor PNG (matching craft name)
GET  /v1/craft-thumbnail/:sid          matching saved PNG; craftName query; controller/member read
POST /v1/world-inventory/:sessionId   pilot's planet/navaid scan
POST /v1/world-maps/:sessionId        basemap manifest for current body
```

Voice:
```
POST /v1/session/:sid/livekit-token   → { token, wsUrl, roomName, canPublish, canSubscribe }
```

ATIS (KSC D-ATIS text plus rendered WAV via `GET /v1/atis/current.wav` and `POST /v1/atis/preview-audio`):
```
GET  /v1/atis/current                 authed: broadcast text + NATO letter + hashes
POST /v1/atis/admin/force-advance     mod+: bump letter manually
POST /v1/atis/admin/regen             mod+: re-read weather file, same letter
```

Moderation / admin:
```
POST /v1/report
GET  /v1/admin/reports
POST /v1/admin/ban
POST /v1/admin/mute
POST /v1/admin/role
GET  /v1/admin/logs
GET  /v1/admin/rooms/tower            active tower sessions
GET  /v1/admin/rooms/chat             chat traffic by sessionId
```
