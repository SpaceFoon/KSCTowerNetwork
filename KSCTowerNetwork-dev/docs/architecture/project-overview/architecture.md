# Architecture

```mermaid
flowchart LR
  subgraph pilotPC[Pilot PC]
    KSP[KSP + KSCTowerNetwork.Client.dll]
    Bridge[voice-bridge node.exe]
    KSP -- TCP 47372 PCM down --> Bridge
    KSP -- TCP 47373 MIC_ON/OFF --> Bridge
    KSP -- HTTP POST /v1/* --> Backend
    KSP -- HTTP POST /v1/hullcam/:sid/:camId --> Backend
    KSP -- HTTP POST /v1/telemetry/:sid --> Backend
  end

  subgraph cloud[Hosted infra]
    Backend[(Express + MariaDB + Redis)]
    LiveKit[(LiveKit Cloud)]
  end

  Bridge -- WSS LiveKit room --> LiveKit
  Backend -- mints LiveKit JWT --> LiveKit

  subgraph controllerPC[Controller PC]
    Web[Web SPA in browser]
    Web -- HTTP /v1/* --> Backend
    Web -- WSS LiveKit room --> LiveKit
  end

  Bridge <-- audio PCM/Opus --> LiveKit
  Web <-- audio Opus --> LiveKit
  Web -- data ch ksp_ptt --> Bridge
```

Two important asymmetries:

1. **The pilot's KSP does not speak WebRTC.** It only speaks plain HTTP (to the
   backend) and plain TCP (to its local bridge). All RTC complexity lives in
   the bridge or the browser.
2. **Voice room name is `tower-{sessionId}`.** Token issuance enforces who can
   publish based on `pilotUserId` / `assignedTowerUserId` on the session row.
