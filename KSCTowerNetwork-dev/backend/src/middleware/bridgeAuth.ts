import { createHash } from "node:crypto";
import { z } from "zod";
import { env } from "../config/env";
import { isBridgeIdentity } from "../services/livekit";

export const LIVEKIT_TOKEN_ROUTE = "/session/:sessionId/livekit-token";

const grantSchema = z.array(z.strictObject({
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  identity: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/),
  sessionIds: z.array(z.string().min(1)).min(1),
  expiresAt: z.iso.datetime()
}));

function loadGrants(raw: string | undefined) {
  const grants = new Map<string, { identity: string; sessionIds: string[]; expiresAtMs: number }>();
  if (!raw) return grants;

  try {
    for (const grant of grantSchema.parse(JSON.parse(raw))) {
      if (grants.has(grant.sha256) || !isBridgeIdentity(grant.identity)) {
        throw new Error();
      }
      grants.set(grant.sha256, {
        identity: grant.identity,
        sessionIds: grant.sessionIds,
        expiresAtMs: Date.parse(grant.expiresAt)
      });
    }
  } catch {
    throw new Error("Invalid LIVEKIT_BRIDGE_GRANTS_JSON. Check the bridge grant format and identities.");
  }
  return grants;
}

const grants = loadGrants(env.LIVEKIT_BRIDGE_GRANTS_JSON);

export function authenticateBridgeBearer(token: string) {
  if (!/^ksc_bridge_[a-f0-9]{64}$/.test(token)) return undefined;
  const digest = createHash("sha256").update(token).digest("hex");
  const grant = grants.get(digest);
  return grant && grant.expiresAtMs > Date.now() ? grant : undefined;
}
