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

const DAY_MS = 86_400_000;

export type CodeWindowInput = {
  now: number;
  /** 1 = trial day; larger values activate the account for that period. */
  days: number;
  /** Current end of the account's subscription, 0 when it has none. */
  subscriptionEnd: number;
  permanent: boolean;
  active: boolean;
};

/**
 * When an app code ends and whether issuing it changes the account's subscription.
 * A trial code never lengthens a running subscription; a paid-period code, or any code for a
 * closed account, opens the account until the code ends.
 */
export function offlineCodeWindow(input: CodeWindowInput): { codeEnd: number; newSubscriptionEnd: number | null } {
  const requestedEnd = input.now + input.days * DAY_MS;
  if (input.permanent) return { codeEnd: requestedEnd, newSubscriptionEnd: null };
  const running = input.active && input.subscriptionEnd > input.now;
  if (running && input.days === 1) {
    return { codeEnd: Math.min(requestedEnd, input.subscriptionEnd), newSubscriptionEnd: null };
  }
  if (running && input.subscriptionEnd >= requestedEnd) return { codeEnd: requestedEnd, newSubscriptionEnd: null };
  return { codeEnd: requestedEnd, newSubscriptionEnd: requestedEnd };
}

/**
 * Only the admin signs in with an account; every other account enters this phone with an app code.
 * `isAdmin` is null when the role could not be read (offline, weak network): nobody is put out on a guess.
 */
export function accountEntryAllowed(input: { isAdmin: boolean | null; openedByCode: boolean }): boolean {
  return input.openedByCode || input.isAdmin !== false;
}

export type PendingLink = { sub: string; email: string };
export type LinkDecision = "none" | "wait" | "linked" | "wrong_account" | "switched_account";

/**
 * What to do with a device opened by an app code once an account session exists.
 * `attempted` is true only when the session comes from the mandatory link screen.
 */
export function linkDecision(
  pending: PendingLink | null,
  user: { id: string; providers: string[] } | null,
  attempted: boolean,
): LinkDecision {
  if (!pending) return "none";
  if (!user) return "wait";
  if (user.id !== pending.sub) return attempted ? "wrong_account" : "switched_account";
  return user.providers.some((provider) => provider === "google" || provider === "apple") ? "linked" : "wait";
}
