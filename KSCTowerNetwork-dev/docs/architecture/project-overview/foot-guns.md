# Known foot guns (skim before editing)

From `AUDIT.md` — the issues most likely to bite an editor today:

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
