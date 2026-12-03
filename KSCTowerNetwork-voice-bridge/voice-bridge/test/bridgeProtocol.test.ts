import assert from "node:assert/strict";
import test from "node:test";

import {
  assertSafeBridgeBindHosts,
  createLiveKitTokenRequester,
  buildLiveKitTokenRequestUrl,
  parseSessionTuneCommand,
  readLiveKitTokenFromJsonBody
} from "../src/bridgeProtocol.js";

test("bridge bind guard accepts loopback hosts", () => {
  assert.deepStrictEqual(
    assertSafeBridgeBindHosts({ pcmHost: "127.0.0.2", ctlHost: "::1" }, false),
    []
  );
  assert.deepStrictEqual(
    assertSafeBridgeBindHosts({ pcmHost: "localhost", ctlHost: "::ffff:127.0.0.1" }, false),
    []
  );
});

test("bridge bind guard refuses non-loopback hosts by default", () => {
  assert.throws(
    () => assertSafeBridgeBindHosts({ pcmHost: "0.0.0.0", ctlHost: "127.0.0.1" }, false),
    /ALLOW_NON_LOOPBACK_BIND=1/
  );
});

test("bridge bind guard returns exposed hosts when the override is enabled", () => {
  assert.deepStrictEqual(
    assertSafeBridgeBindHosts({ pcmHost: "0.0.0.0", ctlHost: "192.168.1.4" }, true),
    ["PCM_HOST=0.0.0.0", "CTL_HOST=192.168.1.4"]
  );
});

test("buildLiveKitTokenRequestUrl encodes session id and trims trailing slashes on api base", () => {
  assert.equal(
    buildLiveKitTokenRequestUrl("http://127.0.0.1:48787/v1/", "pilot/a"),
    "http://127.0.0.1:48787/v1/session/pilot%2Fa/livekit-token"
  );
  assert.equal(
    buildLiveKitTokenRequestUrl("http://host/v1//", "x"),
    "http://host/v1/session/x/livekit-token"
  );
});

test("parseSessionTuneCommand extracts id (KSP radio dial → bridge SESSION line)", () => {
  assert.equal(parseSessionTuneCommand("SESSION:pilot-abc"), "pilot-abc");
  assert.equal(parseSessionTuneCommand("SESSION:  pilot-xyz  "), "pilot-xyz");
  assert.equal(parseSessionTuneCommand("SESSION:"), null);
  assert.equal(parseSessionTuneCommand("SESSION:   "), null);
  assert.equal(parseSessionTuneCommand("MIC_ON"), null);
});

test("readLiveKitTokenFromJsonBody accepts minimal success payload", () => {
  assert.deepStrictEqual(
    readLiveKitTokenFromJsonBody({ token: "jwt", wsUrl: "wss://x" }),
    { token: "jwt", wsUrl: "wss://x" }
  );
});

test("readLiveKitTokenFromJsonBody throws on missing token", () => {
  assert.throws(
    () => readLiveKitTokenFromJsonBody({ wsUrl: "wss://x" }),
    /missing token/
  );
});

test("readLiveKitTokenFromJsonBody throws on missing wsUrl", () => {
  assert.throws(
    () => readLiveKitTokenFromJsonBody({ token: "t" }),
    /missing wsUrl/
  );
});

test("readLiveKitTokenFromJsonBody rejects empty string token", () => {
  assert.throws(() => readLiveKitTokenFromJsonBody({ token: "", wsUrl: "wss://x" }), /missing token/);
});

const requesterOptions = {
  apiBase: "https://tower.invalid/v1",
  production: true,
  devIdentityHeader: "x-ksc-voice-identity",
  devBridgeIdentity: "ksp_bridge",
  timeoutMs: 100
};
const credential = "ksc_bridge_" + "a".repeat(64);

test("production requires a credential and HTTPS before issuing requests", () => {
  assert.throws(() => createLiveKitTokenRequester(requesterOptions), /KSC_VOICE_BRIDGE_TOKEN is required/);
  assert.throws(() => createLiveKitTokenRequester({
    ...requesterOptions, apiBase: "http://tower.invalid/v1", credential
  }), /require an HTTPS/);
});

test("authenticated token requests use a bearer and reject redirects", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(url, "https://tower.invalid/v1/session/ksc-radio-twr/livekit-token");
    assert.equal(init.method, "POST");
    assert.equal(init.redirect, "error");
    assert.equal(new Headers(init.headers).get("Authorization"), `Bearer ${credential}`);
    assert.equal(new Headers(init.headers).has("x-ksc-voice-identity"), false);
    return Response.json({ token: "livekit-jwt", wsUrl: "wss://livekit.invalid" });
  });
  const send = createLiveKitTokenRequester({ ...requesterOptions, credential });
  assert.deepEqual(await send("ksc-radio-twr"), { token: "livekit-jwt", wsUrl: "wss://livekit.invalid" });
  assert.equal(fetch.mock.callCount(), 1);
});

test("development requests keep the identity header and omit the bearer", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    assert.equal(new Headers(init.headers).has("Authorization"), false);
    assert.equal(new Headers(init.headers).get("x-ksc-voice-identity"), "ksp_bridge");
    return Response.json({ token: "livekit-jwt", wsUrl: "wss://livekit.invalid" });
  });
  await createLiveKitTokenRequester({ ...requesterOptions, production: false })("dev-shared");
  assert.equal(fetch.mock.callCount(), 1);
});

test("response errors omit echoed credentials and malformed success payloads", async (t) => {
  const mockFetch = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ error: credential }, { status: 401 }));
  const send = createLiveKitTokenRequester({ ...requesterOptions, credential });
  await assert.rejects(send("ksc-radio-twr"), { message: "livekit-token HTTP 401" });
  mockFetch.mock.mockImplementation(async () => Response.json({ token: credential }));
  await assert.rejects(send("ksc-radio-twr"), { message: "livekit-token: missing wsUrl" });
});
