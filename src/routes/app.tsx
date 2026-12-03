import { Fragment, useEffect, useState } from "react";
import { createFileRoute, Outlet, redirect, useRouterState } from "@tanstack/react-router";
import { isAppLocked } from "@/lib/biometric-auth";
import { getDeviceSession } from "@/lib/device-session";
import { DATA_REFRESHED_EVENT } from "@/lib/offline-fetch";
import { enforceCodeEntry, reconcileLinkedAccount } from "@/lib/offline-access";
import { LinkAccountGate } from "@/components/auth/LinkAccountGate";

export const Route = createFileRoute("/app")({
  // The account session and biometric lock live on this device, not on the
  // rendering server. Run this existing gate in the browser on direct opens too.
  ssr: false,
  beforeLoad: async () => {
    if (isAppLocked()) throw redirect({ to: "/login" });
    // The account saved on the phone keeps the app open offline and on weak networks.
    // A session the server ended (sign-out, ban, deletion) is removed by the client on its
    // next token renewal, and then this check sends the user to sign-in.
    // Only the admin enters with an account; a device opened by an app code also settles its Google/Apple link here.
    if (!(await enforceCodeEntry(await reconcileLinkedAccount(await getDeviceSession())))) throw redirect({ to: "/login" });
  },
  component: AppLayout,
});

// Pages that only show data: redrawn automatically after the latest data is downloaded.
// Pages with a cart or a form in progress keep what the user typed.
const AUTO_REFRESH = new Set([
  "/app", "/app/inventory", "/app/products", "/app/sales", "/app/customers", "/app/suppliers",
  "/app/cash", "/app/expenses", "/app/reports", "/app/profits", "/app/finance", "/app/stock-movements",
  "/app/customer-payments", "/app/trucks", "/app/trucks-inventory", "/app/purchases", "/app/sync-log",
]);

function AppLayout() {
  const [version, setVersion] = useState(0);
  const path = useRouterState({ select: (s) => s.location.pathname.replace(/\/$/, "") || "/app" });
  useEffect(() => {
    const onRefreshed = () => {
      if (!AUTO_REFRESH.has(path)) return;
      if (document.querySelector('[role="dialog"],[role="alertdialog"]')) return;
      const active = document.activeElement;
      if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) return;
      setVersion((v) => v + 1);
    };
    window.addEventListener(DATA_REFRESHED_EVENT, onRefreshed);
    return () => window.removeEventListener(DATA_REFRESHED_EVENT, onRefreshed);
  }, [path]);
  return (
    <>
      <Fragment key={version}>
        <Outlet />
      </Fragment>
      <LinkAccountGate />
    </>
  );
}
