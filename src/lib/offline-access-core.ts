import { p256 } from "@noble/curves/nist.js";
import { OFFLINE_ACCESS_PUBLIC_KEY } from "./offline-access-key";

export type OfflineAccessPayload = {
  v: 1;
  jti: string;
  sub: string;
  dev: string;
  exp: number;
  nonce: string;
  email: string;
};

const PREFIX = "SP1";
const encoder = new TextEncoder();

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function hexToBytes(hex: string): Uint8Array {
  if (!/^(?:[0-9a-f]{2})+$/i.test(hex)) throw new Error("invalid_code");
  return Uint8Array.from(hex.match(/.{2}/g) || [], (byte) => Number.parseInt(byte, 16));
}

export function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function base64UrlDecode(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "="));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function payloadBytes(payload: OfflineAccessPayload): Uint8Array {
  return encoder.encode(JSON.stringify([
    payload.v,
    payload.jti,
    payload.sub,
    payload.dev,
    payload.exp,
    payload.nonce,
    payload.email,
  ]));
}

export function offlineCodeHash(payload: OfflineAccessPayload): string {
  // The nonce is generated with crypto.getRandomValues by the issuer.
  // Hashing is completed by the server helper; this function returns the exact input.
  return `${payload.jti}:${payload.nonce}`;
}

export function signOfflineAccessCode(payload: OfflineAccessPayload, secretKey: Uint8Array): string {
  const body = base64UrlEncode(payloadBytes(payload));
  const signature = p256.sign(payloadBytes(payload), secretKey);
  return `${PREFIX}.${body}.${base64UrlEncode(signature)}`;
}

function parsePayload(bytes: Uint8Array): OfflineAccessPayload {
  const value = JSON.parse(new TextDecoder().decode(bytes));
  if (!Array.isArray(value) || value.length !== 7) throw new Error("invalid_code");
  const [v, jti, sub, dev, exp, nonce, email] = value;
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (v !== 1 || typeof jti !== "string" || !uuid.test(jti) || typeof sub !== "string" || !uuid.test(sub)) {
    throw new Error("invalid_code");
  }
  if (typeof dev !== "string" || !/^[0-9a-f]{16}$/.test(dev) || typeof exp !== "number" || !Number.isSafeInteger(exp)) {
    throw new Error("invalid_code");
  }
  if (typeof nonce !== "string" || !/^[0-9a-f]{32}$/.test(nonce) || typeof email !== "string" || email.length > 255) {
    throw new Error("invalid_code");
  }
  return { v: 1, jti, sub, dev, exp, nonce, email };
}

/** Verify signature, installation and expiry without any network or database request. */
export function verifyOfflineAccessCode(
  code: string,
  deviceId: string,
  publicKey = OFFLINE_ACCESS_PUBLIC_KEY,
  now = Date.now(),
): OfflineAccessPayload {
  if (!publicKey) throw new Error("offline_key_unavailable");
  const parts = code.trim().split(".");
  if (parts.length !== 3 || parts[0] !== PREFIX) throw new Error("invalid_code");
  try {
    const body = base64UrlDecode(parts[1]!);
    const signature = base64UrlDecode(parts[2]!);
    if (!p256.verify(signature, body, hexToBytes(publicKey))) throw new Error("invalid_code");
    const payload = parsePayload(body);
    if (payload.dev !== deviceId.toLowerCase()) throw new Error("device_mismatch");
    if (payload.exp * 1000 <= now) throw new Error("code_expired");
    return payload;
  } catch (error) {
    if (error instanceof Error && ["device_mismatch", "code_expired", "invalid_code"].includes(error.message)) {
      throw error;
    }
    throw new Error("invalid_code");
  }
}
