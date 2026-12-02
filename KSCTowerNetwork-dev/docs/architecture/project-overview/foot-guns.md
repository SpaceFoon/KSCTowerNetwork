# Known foot guns (skim before editing)

From `AUDIT.md` — the issues most likely to bite an editor today:

- **Default web credentials** (`tower@ksc.local` / `tower12345`) ship as a
  fallback when `WEB_LOGIN_USERS_JSON` is unset. Production guard does **not**
  block this — set the JSON or set `DEV_DEFAULT_WEB_USER=0`.
- **Tower-queue race**: `nextTowerExcluding` then `assignTower` is read-then-write
  without a row lock. Two pilots calling at once can be assigned the same
  controller. Plan: Lua script or `SELECT … FOR UPDATE`.
- **`bans` table key collision**: ban + mute share `PRIMARY KEY (user_id)` so
  a mute upsert overwrites a ban row. Plan: composite `(user_id, kind)`.
- **Plugin synchronous TCP on the main thread** (`TowerRadioGui`,
  `KSCTowerRpmMic`) used to freeze KSP for 20 s when the bridge wasn't running.
  Mostly fixed via `TowerVoiceBridgeControl.EnqueueSend`; do not regress to
  direct `TrySendLine` from a UI handler.
- **`RoomPage` cleanup leak** on remote disconnect: only clears `handleRef`
  but not the mic meter / `getUserMedia` track / RAF subscriber.
- **Voice bridge unbounded control-socket buffer** (no `\n` ever ⇒ OOM).
- **JWT in plaintext under `GameData`**: `auth.cfg` stores the bearer + email
  without DPAPI on Windows.
- **`MARIADB_PASSWORD=""` / `MARIADB_USER=root`** as defaults.

Severity-tagged details and the rest of the list are in `AUDIT.md`.
