import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { BrandLogo } from "@/components/BrandLogo";
import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { z } from "zod";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { SocialAuthButtons } from "@/components/auth/SocialAuthButtons";
import { BiometricAuthButton } from "@/components/auth/BiometricAuthButton";
import { OfflineAccessLogin } from "@/components/auth/OfflineAccessLogin";
import { supabase } from "@/integrations/supabase/client";
import { isAppLocked, unlockApp } from "@/lib/biometric-auth";
import { codeRequiredNotice } from "@/lib/offline-access";
import { getDeviceSession } from "@/lib/device-session";

export const Route = createFileRoute("/login")({
  component: LoginPage,
  head: () => ({
    meta: [
      { title: "تسجيل الدخول | SAHLAPOS" },
      { name: "description", content: "فعّل تطبيق SAHLAPOS بكود خاص بهاتفك يعمل دون إنترنت، أو ادخل بحسابك." },
      { property: "og:title", content: "تسجيل الدخول | SAHLAPOS" },
      { property: "og:description", content: "تسجيل الدخول الآمن إلى تطبيق SAHLAPOS." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const schema = z.object({
  email: z.string().trim().email({ message: "Invalid email" }).max(255),
  password: z.string().min(6, { message: "Min 6 characters" }).max(72),
});

function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showAccount, setShowAccount] = useState(false);
  const [codeRequired, setCodeRequired] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("oauth") === "failed") {
      toast.error("تعذّر إكمال تسجيل الدخول. أعد المحاولة.");
      setShowAccount(true);
    }
    setCodeRequired(codeRequiredNotice());
    // The account saved on the phone opens the app directly, also offline.
    void getDeviceSession().then((session) => {
      if (session && !isAppLocked()) navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = schema.safeParse({ email, password });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message);
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      toast.error(/banned/i.test(error.message) ? "تم حظر هذا الحساب. تواصل مع المسؤول." : error.message);
      return;
    }
    unlockApp();
    toast.success(t("auth.success"));
    navigate({ to: "/dashboard" });
  };

  return (
    <div className="flex min-h-screen bg-aurora">
      <div className="flex w-full flex-col">
        <header className="flex items-center justify-between p-4">
          <Link to="/" className="flex items-center gap-2">
            <BrandLogo className="h-9 w-9" />
            <span className="font-bold">{t("brand.name")}</span>
          </Link>
          <LanguageSwitcher />
        </header>

        <div className="flex flex-1 items-center justify-center px-4 py-6">
          <div className="w-full max-w-md rounded-3xl border border-border/60 bg-card/90 p-5 shadow-elegant backdrop-blur-md sm:p-8">
            <div className="text-center">
              <BrandLogo className="mx-auto h-20 w-20 icon-3d" />
              <h1 className="mt-4 text-2xl font-bold">تفعيل التطبيق</h1>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">أرسل الرقم التعريفي، ثم أدخل الكود الذي يصلك.</p>
            </div>

            {codeRequired && (
              <p role="alert" className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-center text-sm leading-6 text-destructive">
                هذا الحساب يدخل بكود التفعيل فقط. أرسل الرقم التعريفي لتحصل على كودك.
              </p>
            )}

            <div className="mt-6">
              <OfflineAccessLogin />
            </div>

            <BiometricAuthButton autoStartWhenLocked />

            <div className="mt-5 border-t border-border/60 pt-4 text-center">
              <button
                type="button"
                onClick={() => setShowAccount((value) => !value)}
                aria-expanded={showAccount}
                className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
              >
                دخول المسؤول
                <ChevronDown className={`h-4 w-4 transition-transform ${showAccount ? "rotate-180" : ""}`} />
              </button>
            </div>

            {showAccount && (
              <div className="mt-4">
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <Label htmlFor="email">{t("auth.email")}</Label>
                    <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1.5" />
                  </div>
                  <div>
                    <Label htmlFor="password">{t("auth.password")}</Label>
                    <Input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1.5" />
                  </div>
                  <Button type="submit" disabled={loading} className="h-11 w-full bg-gradient-primary">
                    {loading ? t("auth.loading") : t("auth.login")}
                  </Button>
                </form>
                <SocialAuthButtons />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
