# Known foot guns (skim before editing)

From `AUDIT.md` — the issues most likely to bite an editor today:

- **`bans` table key collision** — **[FIXED]**: composite `PRIMARY KEY (user_id, kind)` is set by `backend/src/lib/db.ts:224`; existing tables are migrated at startup.
- **Plugin synchronous TCP on the main thread** (`TowerRadioGui`,
  `KSCTowerRpmMic`) used to freeze KSP for 20 s when the bridge wasn't running.
  Fixed: all GUI and RPM call sites use `TowerVoiceBridgeControl.EnqueueSend`; do not regress to direct `TrySendLine` from a UI handler.
- **`RoomPage` cleanup leak** — **[NO LONGER APPLIES]**: `RoomPage` has been removed; `/room/:roomId` redirects to `/tower` (`web/src/App.tsx:169`).
- **Voice bridge unbounded control-socket buffer** — **[FIXED]**: `CTL_MAX_BUFFER_BYTES` (default 8192) caps the buffer; oversized input is rejected (`voice-bridge/src/bridge.ts:93-97`).
- **JWT in plaintext under `GameData`**: `auth.cfg` stores bearer + email. On Windows, current saves use DPAPI via `TowerSecureStore.Protect` (`TowerModSettings.cs:1214-1235`); legacy plaintext values remain readable and non-Windows falls back to plaintext.
- **`MARIADB_PASSWORD=""` / `MARIADB_USER=root`** as defaults.

Severity-tagged details and the rest of the list are in `AUDIT.md`.
