# Architecture

```mermaid
flowchart LR
    subgraph backend [Backend]
      freqCfg[(frequencies.json)]
      freqApi["GET /voice/frequencies"]
      tuneApi["POST /voice/tune"]
      tokenApi["GET /voice/token"]
      tokenSvc[issueLiveKitToken - multi-room]
    end

    subgraph livekit [LiveKit SFU]
      roomGround[freq-ksc-ground]
      roomTower[freq-ksc-tower]
      roomApproach[freq-ksc-approach]
      roomGuard[freq-guard]
      roomAtis[freq-atis-ksc]
      sessionRoom["tower-{sessionId} - existing"]
    end

    freqCfg --> freqApi
    freqCfg --> tokenSvc
    tokenApi --> tokenSvc
    tokenSvc -.grants.-> roomGround
    tokenSvc -.grants.-> roomTower
    tokenSvc -.grants.-> roomApproach
    tokenSvc -.grants.-> roomGuard
    tokenSvc -.grants.-> roomAtis
    tokenSvc -.grants.-> sessionRoom

    subgraph webClient [Web client]
      tuner[FrequencyTuner UI]
      voicePanel[SessionVoicePanel]
      lkClient[LiveKit client - one connection, many rooms]
    end

    tuner --> tuneApi
    tuner --> tokenApi
    tokenApi --> lkClient
    lkClient --> roomTower

    subgraph kspClient [KSP client]
      radioGui[TowerRadioGui - frequency picker]
      bridge[Voice bridge process]
    end

    radioGui --> tuneApi
    radioGui --> tokenApi
    tokenApi --> bridge
```

## Components

### 1. Frequency config + registry (backend, new)

- `backend/data/frequencies.json` - declarative list with the schema:

```json
[
  {
    "id": "ksc-tower",
    "display": "KSC Tower",
    "mhz": "118.5",
    "purpose": "Active runway / pattern",
    "talkRoles": ["pilot", "controller", "mod", "supermod", "owner"],
    "monitorRoles": ["pilot", "controller", "mod", "supermod", "owner", "guest"],
    "atisLoop": false
  }
]
```

- New service `backend/src/services/frequencies.ts` - loads, validates against the role enum from [webAuth.ts](../../../../backend/src/services/webAuth.ts), exposes `listFrequencies()`, `canTalk(userRole, freqId)`, `canMonitor(userRole, freqId)`, `roomNameFor(freqId)`.
- Hot-reloadable on SIGHUP for ops.

### 2. Token issuance (backend, edited)

Generalize [issueLiveKitToken in livekit.ts](../../../../backend/src/services/livekit.ts) to accept multiple rooms in a single call:

```ts
issueLiveKitToken({
  userId,
  displayName,
  rooms: [
    { name: "freq-ksc-tower",   canPublish: true,  canSubscribe: true },
    { name: "freq-ksc-ground",  canPublish: false, canSubscribe: true },
    { name: "freq-atis-ksc",    canPublish: false, canSubscribe: true },
    { name: "tower-abc123",     canPublish: true,  canSubscribe: true }
  ]
})
```

LiveKit's `AccessToken.addGrant` already supports multiple grants on a single JWT - the SDK isn't currently used that way but supports it.

### 3. Tuning state (backend, new)

In-memory state per `userId`:

```ts
{
  userId,
  primaryFreqId: "ksc-tower" | null,   // null = transmit-disabled
  monitorFreqIds: ["ksc-ground", "atis-ksc"],
  sessionRoomId: "tower-abc123" | null  // current ephemeral session room
}
```

- Lives in Redis (already used per [backend/src/lib/redis.ts](../../../../backend/src/lib/redis.ts)) with a 24 h TTL.
- Survives token refresh; only nuked on explicit logout.
- Defaults on first login: primary = first frequency the user can talk on (probably `ksc-tower` for controllers, `ksc-ctaf` for solo pilots), monitors = `[guard, atis-ksc]`.

### 4. New API surface

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| `GET` | `/v1/voice/frequencies` | any authed | Returns the configured frequency list filtered to what the caller may tune to / monitor. |
| `GET` | `/v1/voice/tuning` | any authed | Returns this user's current tuning state. |
| `POST` | `/v1/voice/tune` | any authed | Body: `{ primaryFreqId?, monitorFreqIds?, sessionRoomId? }`. Validates against role table. Updates state, returns new tuning + a fresh LiveKit token covering the new room set. |
| `GET` | `/v1/voice/token` | any authed | Issues a token for the user's *current* tuning state. Used on reconnect. |

(See section 6 below for the controller- and mod-initiated `POST /v1/voice/tune/:targetUserId` variant that lets tower staff move *other* users between rooms.)

All in [backend/src/routes/api.ts](../../../../backend/src/routes/api.ts). The existing per-session token endpoint at line ~1123 stays for backwards-compat but starts returning a token whose room set also includes the user's current frequency monitors, not just the session room.

### 5. Hot-switching primary

When a user re-tunes their primary:

1. Backend updates Redis state.
2. Backend re-issues the LiveKit token with the new grants and returns it.
3. Client calls `room.disconnect()` for any frequency it's no longer in, then `room.connect()` for any newly-tuned room with the new token.
4. Existing rooms the user is staying in: client calls `room.localParticipant.setTrackPublishPermission` based on the new grants - no full reconnect needed.

This is sub-second on a working connection. Documented "tune knob" feel.

If LiveKit's client-side permission update API is finicky, fallback path: full reconnect of just the affected room (~1-2 s). Acceptable.
