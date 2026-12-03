import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { p256 } from "@noble/curves/nist.js";
import { sha256 } from "@noble/hashes/sha2.js";
import {
  bytesToHex,
  offlineCodeHash,
  signOfflineAccessCode,
  verifyOfflineAccessCode,
  type OfflineAccessPayload,
} from "./offline-access-core";
import { offlineAccessRecordError } from "./offline-access-rules";

const { secretKey, publicKey } = p256.keygen();
const publicKeyHex = bytesToHex(publicKey);
const payload: OfflineAccessPayload = {
  v: 1,
  jti: "123e4567-e89b-42d3-a456-426614174000",
  sub: "123e4567-e89b-42d3-a456-426614174001",
  dev: "0123456789abcdef",
  exp: Math.floor(Date.now() / 1000) + 3600,
  nonce: "0123456789abcdef0123456789abcdef",
  email: "user@example.com",
};
const code = signOfflineAccessCode(payload, secretKey);

function expectCodeError(codeToCheck: string, device: string, message: string, now?: number) {
  assert.throws(() => verifyOfflineAccessCode(codeToCheck, device, publicKeyHex, now), { message: message });
}

describe("offline access codes", () => {
  it("verifies a valid signed code on its own device without network", () => {
    assert.deepEqual(verifyOfflineAccessCode(code, payload.dev, publicKeyHex), payload);
  });

  it("rejects the same code on another device", () => {
    expectCodeError(code, "fedcba9876543210", "device_mismatch");
  });

  it("rejects an expired code", () => {
    expectCodeError(code, payload.dev, "code_expired", (payload.exp + 1) * 1000);
  });

  it("rejects a tampered account or signature", () => {
    expectCodeError(`${code.slice(0, -2)}aa`, payload.dev, "invalid_code");
    expectCodeError(`SP1.${code.split(".")[1]}x.${code.split(".")[2]}`, payload.dev, "invalid_code");
  });

  it("allows the first online exchange and rejects every later exchange", () => {
    const digest = bytesToHex(sha256(new TextEncoder().encode(offlineCodeHash(payload))));
    const record = {
      id: payload.jti,
      user_id: payload.sub,
      device_id: payload.dev,
      code_hash: digest,
      expires_at: new Date(payload.exp * 1000).toISOString(),
      redeemed_at: null,
      revoked_at: null,
    };
    assert.equal(offlineAccessRecordError(record, payload, digest), null);
    assert.equal(offlineAccessRecordError({ ...record, redeemed_at: new Date().toISOString() }, payload, digest), "code_already_used");
  });

  it("rejects a revoked code and a code whose stored hash differs", () => {
    const digest = bytesToHex(sha256(new TextEncoder().encode(offlineCodeHash(payload))));
    const record = {
      id: payload.jti,
      user_id: payload.sub,
      device_id: payload.dev,
      code_hash: digest,
      expires_at: new Date(payload.exp * 1000).toISOString(),
      redeemed_at: null,
      revoked_at: null,
    };
    assert.equal(offlineAccessRecordError({ ...record, revoked_at: new Date().toISOString() }, payload, digest), "code_revoked");
    assert.equal(offlineAccessRecordError(record, payload, "different"), "invalid_code");
  });
});
