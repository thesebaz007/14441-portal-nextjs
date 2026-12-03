import { test } from "node:test";
import assert from "node:assert/strict";
import { readSession, signSession } from "./session.ts";

const secret = "x".repeat(48);
const user = { login: "sebaz07", name: "Sebastian", avatarUrl: "https://avatars.githubusercontent.com/u/1" };

test("a signed session reads back the same user", async () => {
  const token = await signSession(user, secret);
  assert.deepEqual(await readSession(token, secret), user);
});

test("tampered tokens, other secrets and short secrets are rejected", async () => {
  const token = await signSession(user, secret);
  const [h, p, s] = token.split(".");
  const forged = Buffer.from(JSON.stringify({ sub: "admin" })).toString("base64url");
  assert.equal(await readSession(`${h}.${forged}.${s}`, secret), null);
  assert.equal(await readSession(`${h}.${p}.${s}`, "y".repeat(48)), null);
  assert.equal(await readSession(token, "short"), null);
  assert.equal(await readSession(undefined, secret), null);
  await assert.rejects(signSession(user, "short"));
});
