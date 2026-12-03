import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";

test("bridge credentials only mint ops tokens for authorized sessions", async (t) => {
  const { env } = await import("../config/env");
  env.DEV_OPEN_AUTH = false;
  env.LIVEKIT_API_KEY = "test-key";
  env.LIVEKIT_API_SECRET = "test-livekit-secret";
  env.LIVEKIT_WS_URL = "wss://livekit.invalid";
  const identity = "ksp_bridge";
  const bearer = "ksc_bridge_" + "a".repeat(64);
  const expired = "ksc_bridge_" + "b".repeat(64);

  const { markDbUnavailable } = await import("../lib/db");
  await markDbUnavailable(new Error("Bridge route test uses in-memory persistence"));
  const repository = await import("../services/repository");
  repository.ensureLocalRoleSeeded(identity, "pilot");
  const allowed = await repository.createSession("bridge-test-pilot");
  const outsideScope = await repository.createSession("other-test-pilot");
  await repository.addSessionSpectator(outsideScope.id, identity);
  env.LIVEKIT_BRIDGE_GRANTS_JSON = JSON.stringify([
    { token: bearer, expiresAt: new Date(Date.now() + 60_000).toISOString() },
    { token: expired, expiresAt: new Date(0).toISOString() }
  ].map(({ token, expiresAt }) => ({
    sha256: createHash("sha256").update(token).digest("hex"),
    identity,
    sessionIds: [allowed.id],
    expiresAt
  })));

  const { apiRouter } = await import("../routes/api");
  const app = express();
  app.use(express.json());
  app.use("/v1", apiRouter);
  const endpoint = `/v1/session/${allowed.id}/livekit-token`;
  const client = request(app);

  await client.post(endpoint).set("x-ksc-voice-identity", identity).send({}).expect(401);
  await client.post(endpoint).auth(expired, { type: "bearer" }).send({}).expect(401);
  await client.get("/v1/me/active-room").auth(bearer, { type: "bearer" }).expect(401);
  await client.post(endpoint).auth(bearer, { type: "bearer" }).send({ flavor: "booth" }).expect(403);
  await client.post(endpoint).auth(bearer, { type: "bearer" }).send({ flavor: "lobby_ops" }).expect(403);
  await client.post(`/v1/session/${outsideScope.id}/livekit-token`)
    .auth(bearer, { type: "bearer" }).send({}).expect(403);
  await client.post(endpoint).auth(bearer, { type: "bearer" }).send({})
    .expect(403, { error: "Not authorized for this session" });

  await repository.addSessionSpectator(allowed.id, identity);
  const liveKitFetch = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ name: `tower-${allowed.id}` }));
  const res = await client.post(endpoint).auth(bearer, { type: "bearer" }).send({}).expect(200);
  assert.equal(liveKitFetch.mock.callCount(), 1);
  const payload = jwt.verify(res.body.token, env.LIVEKIT_API_SECRET) as jwt.JwtPayload;
  assert.equal(payload.sub, identity);
  assert.equal(payload.video.room, `tower-${allowed.id}`);
  assert.equal(payload.video.canSubscribe, true);
  assert.equal(payload.video.canPublish, false);

  await repository.removeSessionSpectator(allowed.id, identity);
  await client.post(endpoint).auth(bearer, { type: "bearer" }).send({})
    .expect(403, { error: "Not authorized for this session" });
  assert.equal(liveKitFetch.mock.callCount(), 1);
});
