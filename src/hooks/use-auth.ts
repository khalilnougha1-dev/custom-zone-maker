import { useEffect, useState } from "react";
import type { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { getDeviceSession } from "@/lib/device-session";
import { readStoredSession } from "@/lib/stored-session";
import { clearOfflineAccess, getOfflineAccessSession } from "@/lib/offline-access";

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    const apply = (s: Session | null) => {
      if (!alive) return;
      setSession(s);
      setUser(s?.user ?? null);
      setLoading(false);
    };
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, s) => {
      if (s) return apply(s);
      // Only a real sign-out ends the account here; a token that could not be renewed
      // (offline or weak network) leaves the saved account in place.
      if (event === "SIGNED_OUT") {
        clearOfflineAccess();
        return apply(null);
      }
      apply((readStoredSession() as unknown as Session | null) ?? getOfflineAccessSession());
    });

    void getDeviceSession().then(apply);

    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, []);

  return { user, session, loading };
}
