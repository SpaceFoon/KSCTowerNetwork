# Web SPA (`KSCTowerNetwork-dev/web/`)

- Vite + React 18 + TypeScript, `react-router-dom` v7.
- Talks to backend via relative `/v1/...` (proxied by Vite in dev, same-origin
  in single-origin prod, or `VITE_API_BASE` for split-origin prod).
- LiveKit client (`livekit-client` + `@livekit/krisp-noise-filter`) for voice.
- Routes (see `src/App.tsx`):
  - `/login` — email/password (dropdown of presets in dev).
  - `/lobby` — list of rooms / DM peers / public chat. Default landing page.
  - `/room/:roomId` — redirects to `/tower` (legacy URL; no room page exists).
  - `/dm` — direct-message threads.
  - `/tower` — controller workstation (queue, strips, map, hull cams, voice).
    Needs a signed-in non-guest with an active room; tower actions need the
    `controller:assume` capability (which also gates `/tower/wall`).
  - `/admin` — bans, mutes, role grants, reports, logs. Requires mod+.
- `src/audio/kerbalizer*.ts` — outbound mic DSP (high-pass, band-limit, soft
  saturation, formant peaking). Uses AudioWorklet with biquad fallback.

Key files:

| Path | Purpose |
|---|---|
| `src/App.tsx` | Router + auth gate. |
| `index.html` + `public/ksc-tower-social-preview.jpg` | Site title, description, and Open Graph/Twitter link-preview metadata and artwork. |
| `src/api/client.ts` | `apiFetch()` wrapper with bearer header + dev-voice-id header. |
| `src/auth/session.ts` | LocalStorage user + token persistence; capability checks. |
| `src/components/AppShell.tsx` | Nav + role-aware menu. |
| `src/components/HullCamPanel.tsx` | Polls `/hullcam` and renders frames. |
| `src/components/PilotProfile.tsx` | Pilot identity card. |
| `src/pages/TowerDesk.tsx` | The big one (~58 KB) — controller's full workstation. |
| `src/components/TowerWall.tsx` | Customizable monitor wall; per-pilot status + telemetry cards (`status` / legacy `telemetry` slot). |
| `src/components/TowerRadarScope.tsx` + `FlightWallCard.tsx` + `flightWall.css` | Flightwall radar and selected craft photo/details; existing `tower-radar` wall source. |
| `src/components/TowerRadarScope.test.ts` | Sweep crossing across skipped frames and rotation wrap; phosphor decay and repaint checks. |
| `src/tower/flightWallGuidance.ts` + `airfieldGeometry.ts` | Freshness-aware directional hints, compass labels and spherical airfield distances. |
| `flightwall-preview.html` + `src/previews/FlightWallPreview.tsx` | Local sample-telemetry preview of Flightwall selection, stale and empty states. `?capture=portfolio` renders only the Flightwall for `scripts/portfolio-media/`. |
| `src/pages/AdminDesk.tsx` | Moderation UI. |
| `src/voice/livekit.ts` | LiveKit connect/publish/subscribe wrapper (`connectVoiceRoom`, token flavors), remote audio attach, Krisp toggle, `subscribeIncomingLevel` (incoming meter; analyser + time-domain RMS). |
| `src/audio/kerbalizer.ts` + `kerbalizerProcessor.worklet.ts` | The Kerbal-voice effect chain. |
| `src/scoring/rules.ts` | Mirrors backend scoring for client-side preview. |
| `src/data/{kerbinNavaids,kerbinLaunchSites,worldInventoryClient,worldMapsClient}.ts` | Static + dynamic world data. |
| `src/session/*` | Checklists, countdown, scorecard, voice panel sub-widgets. |
| `web/scripts/{build_kerbin_basemap.py,gen_kerbin_navaids.py,inspect_scansat.mjs}` | Build-time generators for the basemap SVG and navaid table. |
