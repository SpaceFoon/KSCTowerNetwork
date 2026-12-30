/** KSC-TOWER-* hullcam publish: first publisher owns the id; other users get 403. */
process.env.DEV_IN_MEMORY = "1";
process.env.NODE_ENV = "test";
process.env.APP_JWT_SECRET = "integration-test-secret-integration-test-secret";

import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import request from "supertest";

import { buildHttpApp, type BuiltHttpApp } from "../httpApp";
import { ensureLocalRoleSeeded } from "../services/repository";
import { issueWebSessionToken } from "../services/webAuth";

let ctx: BuiltHttpApp;
before(async () => {
  ctx = await buildHttpApp();
});
after(() => ctx.dispose());

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);

describe("POST /v1/hullcam/KSC-TOWER-*", () => {
  it("rejects a second user publishing to a claimed tower stream", async () => {
    ensureLocalRoleSeeded("hc-owner-a", "pilot");
    ensureLocalRoleSeeded("hc-owner-b", "pilot");
    const a = issueWebSessionToken({ userId: "hc-owner-a", email: "a@hc.test", role: "pilot" }, "A");
    const b = issueWebSessionToken({ userId: "hc-owner-b", email: "b@hc.test", role: "pilot" }, "B");
    const post = (tok: string) =>
      request(ctx.app)
        .post("/v1/hullcam/KSC-TOWER-ownertest/1")
        .set({ Authorization: `Bearer ${tok}`, "Content-Type": "image/jpeg" })
        .send(JPEG);
    assert.equal((await post(a)).status, 200);
    assert.equal((await post(b)).status, 403);
    assert.equal((await post(a)).status, 200);
  });
});
