import { redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { getDeviceSession } from "@/lib/device-session";

/**
 * Server/client-side guard for admin-only routes. Verifies the user is
 * authenticated AND holds an `admin` or `super_admin` role before the
 * component renders. Used in route `beforeLoad`.
 */
export async function requireAdmin(redirectToOnDeny: string = "/app") {
  // The account saved on the device (weak network must not look like a sign-out);
  // admin server functions and database rules re-check the role on every action.
  const session = await getDeviceSession();
  if (!session) {
    throw redirect({ to: "/login" });
  }
  const { data: roles } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", session.user.id);
  const isAdmin = (roles || []).some(
    (r: { role: string }) => r.role === "admin" || r.role === "super_admin"
  );
  if (!isAdmin) {
    throw redirect({ to: redirectToOnDeny });
  }
}
