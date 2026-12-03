import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { bytesToHex, verifyOfflineAccessCode, type OfflineAccessPayload } from "./offline-access-core";
import { accountEntryAllowed, linkDecision, type PendingLink } from "./offline-access-rules";
import { readStoredSession } from "./stored-session";

const STORAGE_KEY = "sahlapos.offline-access";
const INSTALLATION_KEY = "sahlapos.installation-id";
const PENDING_LINK_KEY = "sahlapos.link-required";
const LINK_ATTEMPT_KEY = "sahlapos.link-attempt";
const LINK_ERROR_KEY = "sahlapos.link-error";
const CODE_ACCOUNTS_KEY = "sahlapos.code-accounts";
const ADMIN_ACCOUNT_KEY = "sahlapos.admin-account";
const CODE_REQUIRED_KEY = "sahlapos.code-required";
const LINK_ATTEMPT_TTL = 15 * 60_000;
export const LINK_STATE_EVENT = "sahlapos-link-state";

export function getInstallationId(): string {
  if (typeof localStorage === "undefined") return "";
  try {
    const existing = localStorage.getItem(INSTALLATION_KEY) || "";
    if (/^[0-9a-f]{16}$/.test(existing)) return existing;
    const created = bytesToHex(crypto.getRandomValues(new Uint8Array(8)));
    localStorage.setItem(INSTALLATION_KEY, created);
    return created;
  } catch {
    return "";
  }
}

type StoredOfflineAccess = { code: string; payload: OfflineAccessPayload };

export function saveOfflineAccess(code: string): OfflineAccessPayload {
  const deviceId = getInstallationId();
  if (!deviceId) throw new Error("storage_unavailable");
  const payload = verifyOfflineAccessCode(code, deviceId);
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ code: code.trim(), payload } satisfies StoredOfflineAccess));
  rememberCodeAccount(payload.sub);
  // A device opened by a code must later be linked to the owner's Google or Apple account.
  localStorage.setItem(PENDING_LINK_KEY, JSON.stringify({ sub: payload.sub, email: payload.email } satisfies PendingLink));
  return payload;
}

export function readOfflineAccess(): StoredOfflineAccess | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as StoredOfflineAccess | null;
    if (!stored?.code) return null;
    const payload = verifyOfflineAccessCode(stored.code, getInstallationId());
    return { code: stored.code, payload };
  } catch {
    return null;
  }
}

export function getOfflineAccessSession(): Session | null {
  const stored = readOfflineAccess();
  if (!stored) return null;
  const { payload } = stored;
  return {
    access_token: "",
    refresh_token: "",
    token_type: "bearer",
    expires_at: payload.exp,
    user: {
      id: payload.sub,
      email: payload.email,
      aud: "authenticated",
      role: "authenticated",
      app_metadata: { provider: "offline-access" },
      user_metadata: {},
      created_at: new Date(payload.exp * 1000).toISOString(),
    },
  } as unknown as Session;
}

function codeAccounts(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(CODE_ACCOUNTS_KEY) || "[]");
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

/** Accounts an app code opened on this phone; kept after sign-out and after the code ends. */
function rememberCodeAccount(userId: string) {
  const list = codeAccounts();
  if (!list.includes(userId)) localStorage.setItem(CODE_ACCOUNTS_KEY, JSON.stringify([...list, userId].slice(-20)));
}

/** True for a minute after an account without a code was refused, for the first screen's notice. */
export function codeRequiredNotice(): boolean {
  try {
    return Date.now() - Number(sessionStorage.getItem(CODE_REQUIRED_KEY) || 0) < 60_000;
  } catch {
    return false;
  }
}

/**
 * Only the admin enters with an account; any other account needs an app code on this phone.
 * The role is read from the server and remembered for the admin, so offline opens are not blocked.
 */
export async function enforceCodeEntry(session: Session | null): Promise<Session | null> {
  if (!session?.access_token || typeof localStorage === "undefined") return session;
  const userId = session.user.id;
  const openedByCode = codeAccounts().includes(userId);
  let isAdmin: boolean | null = localStorage.getItem(ADMIN_ACCOUNT_KEY) === userId ? true : null;
  if (!openedByCode && isAdmin === null && navigator.onLine) {
    try {
      const result = await Promise.race([
        supabase.from("user_roles").select("role").eq("user_id", userId),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 6000)),
      ]);
      if (result && !result.error) {
        isAdmin = (result.data || []).some((row) => row.role === "admin" || row.role === "super_admin");
        if (isAdmin) localStorage.setItem(ADMIN_ACCOUNT_KEY, userId);
      }
    } catch { /* role unknown: decided on a later open */ }
  }
  if (accountEntryAllowed({ isAdmin, openedByCode })) return session;
  try { sessionStorage.setItem(CODE_REQUIRED_KEY, String(Date.now())); } catch { /* message is optional */ }
  await supabase.auth.signOut({ scope: "local" });
  return null;
}

let keepOnSignOut = false;

export function clearOfflineAccess() {
  if (typeof localStorage === "undefined" || keepOnSignOut) return;
  for (const key of [STORAGE_KEY, PENDING_LINK_KEY, LINK_ATTEMPT_KEY]) localStorage.removeItem(key);
}

export function readPendingLink(): PendingLink | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const value = JSON.parse(localStorage.getItem(PENDING_LINK_KEY) || "null") as PendingLink | null;
    return value?.sub && value.email ? value : null;
  } catch {
    return null;
  }
}

type LinkAttempt = { at: number; previous: { access_token: string; refresh_token: string } | null };

function readLinkAttempt(): LinkAttempt | null {
  try {
    const value = JSON.parse(localStorage.getItem(LINK_ATTEMPT_KEY) || "null") as LinkAttempt | null;
    return value && Date.now() - value.at < LINK_ATTEMPT_TTL ? value : null;
  } catch {
    return null;
  }
}

/** Call right before opening Google/Apple from the mandatory link screen. */
export function beginLinkAttempt() {
  const current = readStoredSession();
  const attempt: LinkAttempt = {
    at: Date.now(),
    previous: current ? { access_token: current.access_token, refresh_token: current.refresh_token } : null,
  };
  localStorage.setItem(LINK_ATTEMPT_KEY, JSON.stringify(attempt));
  sessionStorage.removeItem(LINK_ERROR_KEY);
}

/** The email the user must link with, set when another account was chosen by mistake. */
export function readLinkError(): string | null {
  try { return sessionStorage.getItem(LINK_ERROR_KEY); } catch { return null; }
}

function sessionProviders(session: Session): string[] {
  const meta = session.user.app_metadata as { provider?: string; providers?: string[] } | undefined;
  const identities = (session.user.identities || []).map((identity) => identity.provider);
  return [...(meta?.providers || []), ...(meta?.provider ? [meta.provider] : []), ...identities];
}

/**
 * Settle the mandatory Google/Apple link for a device opened by an app code.
 * The link is done only when the same account now has Google or Apple; another account chosen
 * on the link screen is refused and the previous access restored, so queued work keeps its owner.
 */
export async function reconcileLinkedAccount(session: Session | null): Promise<Session | null> {
  const pending = readPendingLink();
  if (!pending) return session;
  const real = session?.access_token ? session : null;
  const attempt = readLinkAttempt();
  const decision = linkDecision(pending, real ? { id: real.user.id, providers: sessionProviders(real) } : null, Boolean(attempt));
  if (decision === "linked") {
    localStorage.removeItem(PENDING_LINK_KEY);
    localStorage.removeItem(LINK_ATTEMPT_KEY);
    window.dispatchEvent(new Event(LINK_STATE_EVENT));
    return session;
  }
  if (decision === "switched_account") {
    clearOfflineAccess();
    return session;
  }
  if (decision !== "wrong_account") return session;

  localStorage.removeItem(LINK_ATTEMPT_KEY);
  try { sessionStorage.setItem(LINK_ERROR_KEY, pending.email); } catch { /* shown without the hint */ }
  let restored: Session | null = null;
  if (attempt?.previous) {
    const { data } = await supabase.auth.setSession(attempt.previous);
    if (data.session?.user.id === pending.sub) restored = data.session;
  }
  if (!restored) {
    keepOnSignOut = true;
    try { await supabase.auth.signOut({ scope: "local" }); } finally { keepOnSignOut = false; }
  }
  window.dispatchEvent(new Event(LINK_STATE_EVENT));
  return restored ?? getOfflineAccessSession();
}

let linking: Promise<Session | null> | null = null;

/** Exchange the saved code once online; queued operations keep the same account UUID. */
export function ensureOfflineAccountLinked(): Promise<Session | null> {
  if (linking) return linking;
  linking = (async () => {
    const stored = readOfflineAccess();
    if (!stored || typeof navigator === "undefined" || !navigator.onLine) return null;
    const { exchangeOfflineAccess } = await import("./offline-access.functions");
    const result = await exchangeOfflineAccess({ data: { code: stored.code, deviceId: getInstallationId() } });
    const { data, error } = await supabase.auth.verifyOtp({
      email: result.email,
      token: result.token,
      type: "magiclink",
    });
    if (error || !data.session) throw new Error(error?.message || "تعذّر ربط الحساب");
    if (data.session.user.id !== result.userId || data.session.user.id !== stored.payload.sub) {
      await supabase.auth.signOut({ scope: "local" });
      throw new Error("الحساب المرتبط لا يطابق الكود");
    }
    window.dispatchEvent(new Event("sahlapos-offline-account-linked"));
    return data.session;
  })().finally(() => { linking = null; });
  return linking;
}

export function offlineAccessErrorMessage(error: unknown): string {
  const code = error instanceof Error ? error.message : String(error);
  const messages: Record<string, string> = {
    invalid_code: "كود الدخول غير صحيح أو تم تغييره",
    device_mismatch: "هذا الكود مخصص لهاتف آخر",
    code_expired: "انتهت صلاحية هذا الكود",
    code_already_used: "تم ربط هذا الكود من قبل؛ استعمله على هاتفه دون إنترنت أو سجّل بالبريد",
    code_revoked: "ألغى المسؤول هذا الكود",
    account_banned: "هذا الحساب محظور",
    offline_key_unavailable: "هذه النسخة لا تحتوي مفتاح التحقق بعد؛ حدّث التطبيق",
    storage_unavailable: "تعذّر حفظ الدخول على هذا الجهاز",
  };
  return messages[code] || "تعذّر التحقق من الكود. أعد المحاولة.";
}
