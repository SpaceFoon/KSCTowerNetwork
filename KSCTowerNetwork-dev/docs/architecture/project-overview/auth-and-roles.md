# Auth & roles in one page

| Role | Rank | Capabilities (cumulative) |
|---|---|---|
| `guest` | 0 | `chat:lobby` |
| `pilot` | 1 | + `chat:session`, `chat:dm`, `chat:booth`, `voice:speak`, `plugin:use` |
| `controller` | 2 | + `controller:assume`, `booth:moderate` |
| `mod` | 3 | + `mod:mute`, `mod:ban_temp`, `mod:ban_ip` |
| `supermod` | 4 | + `mod:ban_perm` |
| `owner` | 5 | + `owner:grant_role` |

Token types (all signed with `APP_JWT_SECRET`):

- `tower_web` — issued by `POST /v1/auth/login`. Stored in browser
  localStorage and (optionally) in the KSP plugin's `auth.cfg`.
- `plugin_session` — issued by `POST /v1/auth/plugin/exchange` after the plugin
  swaps its login JWT for a one-time exchange code. KSP-only.
- `guest` — issued by `POST /v1/auth/guest`. Browser-only, IP-bannable.
- (Optional) Clerk session JWT — verified via `verifyToken` if
  `CLERK_SECRET_KEY` / `CLERK_JWT_KEY` are set.

`OWNER_USER_ID` is environmental: that user id always resolves to `owner`
regardless of the DB, and cannot be banned/demoted. Set it to your
admin account in any deployment you actually care about.

Production guards in `backend/src/config/env.ts` refuse to boot if any of
`DEV_OPEN_AUTH`, `DEV_BEARER_SECRET`, `DEV_VOICE_IDENTITY_HEADER`,
`DEV_DEFAULT_WEB_USER`, `DEV_IN_MEMORY` are set, or if `APP_JWT_SECRET` is
left at its dev default.
