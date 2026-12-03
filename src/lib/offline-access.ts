import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { bytesToHex, verifyOfflineAccessCode, type OfflineAccessPayload } from "./offline-access-core";

const STORAGE_KEY = "sahlapos.offline-access";
const INSTALLATION_KEY = "sahlapos.installation-id";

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

export function clearOfflineAccess() {
  if (typeof localStorage !== "undefined") localStorage.removeItem(STORAGE_KEY);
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
