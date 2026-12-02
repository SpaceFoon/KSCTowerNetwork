# Part B — Why the game stays on `dev-shared`

## What `dev-shared` is

In `TowerModSettings.EnsureLoaded()`, the default is:

```csharp
SessionId = "dev-shared";
```

That value is the **bootstrap channel** until something successfully switches the active channel (usually `SetActiveChannel` with a real server **session UUID**).

## What is supposed to replace it

1. **`TowerSessionAutoCall`** (Flight / KSC, runs once per game):  
   - Waits for `TowerAuthToken` (unless `SkipTowerLogin`).  
   - Runs **plugin token self-heal** (`tower_web` → `plugin_session` via exchange) so `POST /v1/session/call` is allowed for pilots.  
   - Calls `GET /v1/me/active-room` — if you’re already the **pilot** of a room, it adopts that id.  
   - Otherwise `POST /v1/session/call` to create a pilot session and then calls `SetActiveChannel(newSessionId)`.

If any step fails, **`SessionId` can remain `dev-shared`**.

## Common failure modes (check `KSP.log`)

| Symptom | Likely cause |
|--------|----------------|
| Stuck on `dev-shared`, log says “no auth token within 300s” | Not logged in in-game; `SkipTowerLogin` is false and `auth.cfg` has no token. |
| “exchange-code failed” / “403” on session/call | Persisted JWT is still `tower_web` and exchange failed; pilot exemption only applies to `plugin_session`. |
| “Auto-call POST failed (HTTP 403)” | Same: not a plugin token, or backend refuses role (e.g. web user without permission to create session). |
| Backend not reachable | Wrong `towerApiHost` / `towerApiPort` / path in `settings.cfg`, or firewall. |

**Action:** Log in via the in-game tower login, confirm `GameData/KSCTowerNetwork/PluginData/auth.cfg` contains a token after login, restart and watch for `[KSCTowerNetwork] Auto-call` lines. If exchange fails, fix backend URL and that user must have `plugin:use` / successful exchange.
