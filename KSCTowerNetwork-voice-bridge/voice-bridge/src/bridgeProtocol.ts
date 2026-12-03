import { isIP } from "node:net";

/**
 * Pure helpers shared by the voice-bridge TCP control path and LiveKit token JSON parsing.
 */

/** POST URL for `…/session/:sessionId/livekit-token` (same shape as backend `apiRouter`). */
export function buildLiveKitTokenRequestUrl(apiBase: string, sessionId: string): string {
  const base = apiBase.trim().replace(/\/+$/, "");
  return `${base}/session/${encodeURIComponent(sessionId)}/livekit-token`;
}

export function createLiveKitTokenRequester(opts: {
  apiBase: string;
  credential?: string;
  production: boolean;
  devIdentityHeader: string;
  devBridgeIdentity: string;
  timeoutMs: number;
}): (sessionId: string) => Promise<{ token: string; wsUrl: string }> {
  const { credential } = opts;
  const headers = new Headers({ "Content-Type": "application/json" });
  if (credential) {
    if (!/^ksc_bridge_[a-f0-9]{64}$/.test(credential)) {
      throw new Error("Invalid KSC_VOICE_BRIDGE_TOKEN format");
    }
    let secure = false;
    try {
      const api = new URL(opts.apiBase);
      secure = api.protocol === "https:" && !api.username && !api.password && !api.search && !api.hash;
    } catch {
      // Report a fixed message so the configured value never appears in logs.
    }
    if (!secure) throw new Error("Bridge credentials require an HTTPS TOWER_API_BASE");
    headers.set("Authorization", `Bearer ${credential}`);
  } else {
    if (opts.production) throw new Error("KSC_VOICE_BRIDGE_TOKEN is required in production");
    headers.set(opts.devIdentityHeader, opts.devBridgeIdentity);
  }

  return async (sessionId) => {
    const url = buildLiveKitTokenRequestUrl(opts.apiBase, sessionId);
    let res: Response;
    try {
      res = await fetch(url, {
        method: "POST",
        headers,
        body: "{}",
        signal: AbortSignal.timeout(opts.timeoutMs),
        redirect: "error"
      });
    } catch (error) {
      if (error instanceof Error && error.name === "TimeoutError") {
        throw new Error(`livekit-token request timed out after ${opts.timeoutMs}ms`);
      }
      throw new Error("livekit-token request failed");
    }
    if (res.status === 404) throw new Error("livekit-token HTTP 404: Session not found");
    if (!res.ok) throw new Error(`livekit-token HTTP ${res.status}`);
    const body = await res.json().catch(() => {
      throw new Error("livekit-token returned invalid JSON");
    });
    return readLiveKitTokenFromJsonBody(body);
  };
}

/** `SESSION:<id>` after a line has been newline-split and trimmed. */
export function parseSessionTuneCommand(line: string): string | null {
  if (!line.startsWith("SESSION:")) return null;
  const id = line.slice("SESSION:".length).trim();
  return id.length > 0 ? id : null;
}

/** Validates `/livekit-token` JSON body after a successful HTTP status. */
export function readLiveKitTokenFromJsonBody(j: unknown): { token: string; wsUrl: string } {
  const body = typeof j === "object" && j !== null ? j as Record<string, unknown> : {};
  const { token, wsUrl } = body;
  if (typeof token !== "string" || !token) {
    throw new Error("livekit-token: missing token");
  }
  if (typeof wsUrl !== "string" || !wsUrl) {
    throw new Error("livekit-token: missing wsUrl");
  }
  return { token, wsUrl };
}

function isLoopbackHost(host: string): boolean {
  const normalized = host.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (normalized === "localhost") return true;
  const version = isIP(normalized);
  if (version === 4) return Number(normalized.split(".", 1)[0]) === 127;
  if (version === 6) {
    if (normalized === "::1" || normalized === "0:0:0:0:0:0:0:1") return true;
    const mapped = normalized.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
    return mapped ? isLoopbackHost(mapped[1]) : false;
  }
  return false;
}

/** Reject unauthenticated bridge listeners on network interfaces by default. */
export function assertSafeBridgeBindHosts(
  hosts: { pcmHost: string; ctlHost: string },
  allowNonLoopback: boolean
): string[] {
  const nonLoopback = Object.entries(hosts)
    .filter(([, host]) => !isLoopbackHost(host))
    .map(([name, host]) => `${name === "pcmHost" ? "PCM_HOST" : "CTL_HOST"}=${host}`);
  if (nonLoopback.length > 0 && !allowNonLoopback) {
    throw new Error(
      `Refusing to bind voice bridge on non-loopback host(s): ${nonLoopback.join(", ")}. Set ALLOW_NON_LOOPBACK_BIND=1 only on a trusted private network.`
    );
  }
  return nonLoopback;
}
