# Web env (`web/.env`)

| Var | Notes |
|---|---|
| `VITE_API_BASE` | Optional API origin. Empty = relative `/v1` (same-origin nginx layout). |
| `VITE_DEV_LOGIN_PRESETS` | JSON array powering the dev login dropdown. Gated on `import.meta.env.DEV`. |

Vite only exposes vars prefixed `VITE_`.

## Public client configuration

Public Client ZIPs are neutral. Pilots enter the operator's address in the
in-game **Tower login** window and sign in. Hostnames/IPs use HTTPS; explicit
HTTP(S) URLs can include a port and API path. A root URL gains `/v1`. The web desk
defaults to the same site; use the advanced separate web desk field for a split
deployment. To change servers, log out and open Tower login again.

No manual config edit is required. The `towerApi*`, `webBaseUrl` and `sessionId`
keys in `settings.cfg` remain available as initial defaults for advanced setups.

Voice connection details come from the backend. Hosting a tower does not require
rebuilding or repackaging the client. The public release builder does not read
the historical release-config.json template. See [RELEASING.md](../../../operations/RELEASING.md).
