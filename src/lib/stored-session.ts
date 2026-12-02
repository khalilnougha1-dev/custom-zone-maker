// Reads the account session saved on this device without any network call.
// The backend client returns "no session" when its token is old and it cannot reach the
// server (offline or weak network), even though the account is still saved on the phone.

export type StoredSession = {
  access_token: string;
  refresh_token: string;
  token_type?: string;
  expires_at?: number;
  expires_in?: number;
  user: { id: string; email?: string } & Record<string, unknown>;
} & Record<string, unknown>;

const KEY = /^sb-.+-auth-token$/;

export function parseStoredSession(raw: string | null): StoredSession | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    const s = v?.currentSession ?? v;
    if (s?.access_token && s?.refresh_token && s?.user?.id) return s as StoredSession;
  } catch { /* ignore */ }
  return null;
}

export function readStoredSession(): StoredSession | null {
  if (typeof localStorage === "undefined") return null;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !KEY.test(k)) continue;
      const s = parseStoredSession(localStorage.getItem(k));
      if (s) return s;
    }
  } catch { /* storage blocked */ }
  return null;
}

/** Seconds since epoch when the access token really expires, or 0 when unreadable. */
export function tokenExpiresAt(accessToken: string | null | undefined): number {
  if (!accessToken) return 0;
  try {
    const part = accessToken.split(".")[1];
    const json = atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "="));
    return Number(JSON.parse(json).exp) || 0;
  } catch {
    return 0;
  }
}

/**
 * Answer for a token renewal that cannot reach the server: keep the saved account as it is
 * for a few minutes instead of letting the client wait and then treat the user as signed out.
 * Only for the refresh token that belongs to the saved session.
 */
export function keepSessionBody(stored: StoredSession | null, refreshToken: string | null) {
  if (!stored || !refreshToken || stored.refresh_token !== refreshToken) return null;
  return {
    access_token: stored.access_token,
    refresh_token: stored.refresh_token,
    token_type: stored.token_type || "bearer",
    expires_in: 300,
    user: stored.user,
  };
}
