import type { OfflineAccessPayload } from "./offline-access-core";

export type OfflineAccessRecord = {
  id: string;
  user_id: string;
  device_id: string;
  code_hash: string;
  expires_at: string;
  redeemed_at: string | null;
  revoked_at: string | null;
};

/** Server-side checks that cannot be enforced by offline signature verification alone. */
export function offlineAccessRecordError(
  record: OfflineAccessRecord | null,
  payload: OfflineAccessPayload,
  codeHash: string,
  now = Date.now(),
): string | null {
  if (!record) return "invalid_code";
  if (record.id !== payload.jti || record.user_id !== payload.sub || record.device_id !== payload.dev) return "invalid_code";
  if (record.code_hash !== codeHash) return "invalid_code";
  if (record.revoked_at) return "code_revoked";
  if (record.redeemed_at) return "code_already_used";
  if (new Date(record.expires_at).getTime() <= now || payload.exp * 1000 <= now) return "code_expired";
  return null;
}
