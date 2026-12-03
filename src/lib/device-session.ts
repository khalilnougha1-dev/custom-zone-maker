import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { readStoredSession } from "./stored-session";
import { ensureOfflineAccountLinked, getOfflineAccessSession } from "./offline-access";

/**
 * The signed-in account on this device. Uses the backend client when it can answer,
 * and the saved session when the phone is offline or the network is too weak.
 * A session the server really ended (signed out, banned, deleted) is removed from the
 * device by the client, so it is not returned here.
 */
export async function getDeviceSession(): Promise<Session | null> {
  const realSaved = () => readStoredSession() as unknown as Session | null;
  const fallback = () => realSaved() ?? getOfflineAccessSession();
  if (typeof navigator !== "undefined" && navigator.onLine === false) return fallback();
  try {
    const result = await Promise.race([
      supabase.auth.getSession(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 6000)),
    ]);
    if (result?.data.session) return result.data.session;
  } catch { /* fall back to the saved session */ }
  if (!realSaved()) {
    try {
      const linked = await ensureOfflineAccountLinked();
      if (linked) return linked;
    } catch { /* keep the verified offline access; linking retries later */ }
  }
  return fallback();
}
