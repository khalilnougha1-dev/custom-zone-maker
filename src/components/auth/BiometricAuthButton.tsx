import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Fingerprint } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  biometricSignIn,
  getBiometricRecord,
  isAppLocked,
  isBiometricSupported,
  type BiometricRecord,
} from "@/lib/biometric-auth";

/** autoStartWhenLocked: the app was locked on leaving it, so ask for the fingerprint right away. */
export function BiometricAuthButton({ autoStartWhenLocked = false }: { autoStartWhenLocked?: boolean }) {
  const navigate = useNavigate();
  const [supported, setSupported] = useState<boolean | null>(null);
  const [record, setRecord] = useState<BiometricRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const autoStarted = useRef(false);

  useEffect(() => {
    isBiometricSupported().then(setSupported).catch(() => setSupported(false));
    setRecord(getBiometricRecord());
  }, []);

  const handle = async () => {
    if (supported === false) {
      toast.error("فعّل بصمة الهاتف من إعدادات الجهاز ثم أعد فتح التطبيق");
      return;
    }
    if (!record) {
      toast.info("سجّل الدخول أولًا ثم فعّل بصمة التطبيق من الإعدادات");
      return;
    }
    setLoading(true);
    const res = await biometricSignIn();
    setLoading(false);
    if (!res.ok) {
      toast.error(res.error ?? "فشل الدخول بالبصمة");
      return;
    }
    navigate({ to: "/app", replace: true });
  };

  useEffect(() => {
    if (!autoStartWhenLocked || autoStarted.current || supported !== true || !record || !isAppLocked()) return;
    autoStarted.current = true;
    void handle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStartWhenLocked, supported, record]);

  return (
    <div className="mt-3 space-y-2">
      <Button
        type="button"
        variant="outline"
        className="h-11 w-full gap-2"
        onClick={handle}
        disabled={loading}
      >
        <Fingerprint className="h-4 w-4" />
        {loading
          ? "جارٍ التحقق…"
          : "الدخول ببصمة الهاتف"}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        {supported === false
          ? "البصمة غير مفعّلة على هذا الهاتف"
          : record
          ? `مرتبط بالحساب: ${record.email}`
          : "بعد الدخول فعّل بصمة التطبيق من الإعدادات"}
      </p>
    </div>
  );
}
