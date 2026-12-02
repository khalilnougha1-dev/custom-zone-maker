import { test } from "node:test";
import { strict as assert } from "node:assert";
import { keepSessionBody, parseStoredSession, tokenExpiresAt } from "./stored-session";

const saved = { access_token: "a.b.c", refresh_token: "r1", token_type: "bearer", user: { id: "u1", email: "k@x.dz" } };

test("reads the account saved on the device", () => {
  assert.equal(parseStoredSession(JSON.stringify(saved))?.user.id, "u1");
  assert.equal(parseStoredSession(JSON.stringify({ access_token: "a" })), null);
  assert.equal(parseStoredSession("not json"), null);
  assert.equal(parseStoredSession(null), null);
});

test("an unreachable server keeps the saved account signed in", () => {
  const body = keepSessionBody(saved, "r1");
  assert.equal(body?.access_token, "a.b.c");
  assert.equal(body?.refresh_token, "r1");
  assert.equal(body?.user.id, "u1");
  assert.ok((body?.expires_in ?? 0) > 0);
});

test("never keeps a session for another refresh token", () => {
  assert.equal(keepSessionBody(saved, "other"), null);
  assert.equal(keepSessionBody(saved, null), null);
  assert.equal(keepSessionBody(null, "r1"), null);
});

test("reads the real expiry from the access token", () => {
  const payload = Buffer.from(JSON.stringify({ exp: 1_800_000_000 })).toString("base64url");
  assert.equal(tokenExpiresAt(`h.${payload}.s`), 1_800_000_000);
  assert.equal(tokenExpiresAt("bad"), 0);
  assert.equal(tokenExpiresAt(null), 0);
});
