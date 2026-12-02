# Settings reference

Configuration locations are listed below. Each row identifies where settings are loaded and who configures them.

| File | Owner | Edited by |
|---|---|---|
| `backend/.env` | Backend | Operator; loaded directly by the backend. |
| `backend/.env.production` or a private service env | Server launcher/systemd | Operator; `deploy/server.* start` loads it explicitly, or systemd reads EnvironmentFile. |
| `backend/.env.development` | Backend in dev | Devs. Loaded only when `NODE_ENV !== production`. |
| `web/.env` (`VITE_*`) | Web SPA build | Devs/operator. |
| `GameData/KSCTowerNetwork/PluginData/settings.cfg` | KSP plugin | End users (per-install). |
| `GameData/KSCTowerNetwork/PluginData/auth.cfg` | KSP plugin | Plugin (do not hand-edit). |
| `/etc/ksctower.env` | Ubuntu installer/systemd | Installer writes it from CONFIG; operator manages runtime settings. |

- [backend-env.md](backend-env.md): Every backend environment variable, grouped
- [web-env-and-public-client.md](web-env-and-public-client.md): VITE_ vars and how pilots point the client at a server
- [plugin-settings-cfg.md](plugin-settings-cfg.md): Every settings.cfg key for the KSP plugin
- [plugin-auth-cfg.md](plugin-auth-cfg.md): auth.cfg keys written by the plugin
