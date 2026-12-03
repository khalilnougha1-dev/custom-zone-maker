import { useEffect, useState } from "react";
import { Loader2, ShieldCheck, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";
import { lovable } from "@/integrations/lovable/index";
import { beginLinkAttempt, LINK_STATE_EVENT, readLinkError, readPendingLink } from "@/lib/offline-access";
import type { PendingLink } from "@/lib/offline-access-rules";

type Provider = "google" | "apple";

function isNativeApp() {
  return !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
}

/**
 * Mandatory screen for a device opened by an app code: the owner links the app to their
 * Google or Apple account. It cannot be closed and the app stays behind it until the link is done.
 */
export function LinkAccountGate() {
  const [pending, setPending] = useState<PendingLink | null>(null);
  const [online, setOnline] = useState(true);
  const [wrongAccount, setWrongAccount] = useState<string | null>(null);
  const [loading, setLoading] = useState<Provider | null>(null);

  useEffect(() => {
    const sync = () => {
      setPending(readPendingLink());
      setOnline(navigator.onLine);
      setWrongAccount(readLinkError());
    };
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    window.addEventListener(LINK_STATE_EVENT, sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
      window.removeEventListener(LINK_STATE_EVENT, sync);
    };
  }, []);

  if (!pending) return null;

  const link = async (provider: Provider) => {
    setLoading(provider);
    beginLinkAttempt();
    try {
      if (isNativeApp()) {
        const { startNativeOAuth } = await import("@/lib/native-oauth");
        await startNativeOAuth(provider);
        setLoading(null);
        return;
      }
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: window.location.origin,
        ...(provider === "google" ? { extraParams: { login_hint: pending.email, prompt: "select_account" } } : {}),
      });
      if (result.error) throw result.error;
      if (result.redirected) return;
      // The session is set: reopening the app checks that it is the same account.
      window.location.replace("/app");
    } catch (error) {
      setLoading(null);
      toast.error(error instanceof Error && error.message ? error.message : "تعذّر الربط. أعد المحاولة.");
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="link-account-title"
      dir="rtl"
      className="fixed inset-0 z-[90] flex items-center justify-center bg-background/70 p-4 backdrop-blur-md"
    >
      <div className="w-full max-w-sm rounded-3xl border border-border/60 bg-card p-6 text-center shadow-elegant">
        <BrandLogo className="mx-auto h-16 w-16" />
        <h2 id="link-account-title" className="mt-4 text-xl font-bold">اربط التطبيق بحسابك</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          لحفظ بياناتك واسترجاعها على أي هاتف، اربط التطبيق بحساب Google أو Apple الخاص بالبريد:
        </p>
        <p dir="ltr" className="mt-2 break-all rounded-xl bg-muted/50 px-3 py-2 text-sm font-semibold">{pending.email}</p>

        {wrongAccount && (
          <p role="alert" className="mt-3 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs leading-5 text-destructive">
            الحساب الذي اخترته لا يطابق هذا التطبيق. اختر الحساب صاحب البريد المكتوب أعلاه.
          </p>
        )}

        {!online && (
          <p role="status" className="mt-3 flex items-center justify-center gap-1.5 rounded-xl border border-border bg-muted/50 p-3 text-xs leading-5">
            <WifiOff className="h-4 w-4 shrink-0" /> اتصل بالإنترنت لإكمال الربط وفتح التطبيق.
          </p>
        )}

        <div className="mt-5 space-y-3">
          <Button
            type="button"
            onClick={() => link("google")}
            disabled={loading !== null || !online}
            className="h-11 w-full gap-2.5 border border-[#747775] bg-[#FFFFFF] px-3 text-sm font-medium text-[#1F1F1F] hover:bg-[#F2F2F2] dark:border-[#8E918F] dark:bg-[#131314] dark:text-[#E3E3E3] dark:hover:bg-[#131314]"
          >
            {loading === "google" ? <Loader2 className="h-[18px] w-[18px] animate-spin" /> : (
              <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="h-[18px] w-[18px]">
                <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
              </svg>
            )}
            المتابعة باستخدام Google
          </Button>
          <Button
            type="button"
            onClick={() => link("apple")}
            disabled={loading !== null || !online}
            className="h-11 w-full gap-2.5 bg-[#000000] px-3 text-sm font-medium text-[#FFFFFF] hover:bg-[#000000]/90 dark:bg-[#FFFFFF] dark:text-[#000000] dark:hover:bg-[#FFFFFF]/90"
          >
            {loading === "apple" && <Loader2 className="h-[18px] w-[18px] animate-spin" />}
            المتابعة باستخدام Apple
          </Button>
        </div>

        <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] leading-5 text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" /> الربط إجباري ويتم مرة واحدة فقط.
        </p>
      </div>
    </div>
  );
}
