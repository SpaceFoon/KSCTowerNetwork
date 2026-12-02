# Production deployment

For a fresh Ubuntu VPS or VM, use the [Ubuntu installer](../../../deploy/README.md):

1. Configure the installer's hostname, SSH key, owner login and voice settings.
2. Run `sudo bash setup-vps.sh`. It installs Node, MariaDB, Redis and nginx,
   builds backend/web, configures HTTPS/firewall, writes /etc/ksctower.env and
   starts the backend systemd service. Cloudflare is optional.
3. Verify deploy-user SSH, HTTPS health and owner login, then share the website
   with controllers and connection settings with pilots.
4. Pilots install the standard Client ZIP, click the Tower toolbar button and
   enter the operator's Server address in Tower login. The address is saved in
   plugin-owned auth.cfg; changing servers uses Log out and the same login window.
   No server-specific client rebuild is required.

For the prebuilt Server ZIP or existing Linux/Windows hosts, follow the
alternative [SERVER_HOSTING.md](../../operations/SERVER_HOSTING.md) path. LiveKit voice is
configured through the server env. Maintainer release builds are separate:
[RELEASING.md](../../operations/RELEASING.md).

Production safety guards (in `env.ts`) prevent the most common foot guns —
see [`AUDIT.md`](../../development/audits/AUDIT.md) for the full security review.

## Server-only hosting entry points

`deploy/server.sh` and `deploy/server.ps1` invoke `deploy/server.mjs` for setup, build and production startup of backend/web only. `deploy/server.env.example` provides private production configuration defaults. `deploy/setup-vps.sh` targets the public repository main branch for fresh Ubuntu provisioning. See [SERVER_HOSTING.md](../../operations/SERVER_HOSTING.md).

## Operator documentation and example configs

`docs/operations/SERVER_HOSTING.md` provides the manual VPS recipe from prerequisites/database creation to owner login, HTTPS, systemd, updates and troubleshooting. `deploy/Caddyfile.example` and `deploy/ksctower-backend.service.example` are editable configs for that recipe. The production Charts route is authenticated and reachable from the app navigation even without an active room.

## Client and server release packaging

See [RELEASING.md](../../operations/RELEASING.md). scripts/package-release.mjs builds verified
client/server archives from clean tracked source. scripts/release-validation.mjs
rejects private runtime configuration and optional assets in the staged outputs.
The server launcher supports install for production backend dependencies in
prebuilt archives; setup/build remain source-checkout operations.
