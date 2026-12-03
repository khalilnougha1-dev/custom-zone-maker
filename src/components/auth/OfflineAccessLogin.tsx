import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Camera, Check, Copy, KeyRound, Loader2, Mail, ScanLine, WifiOff } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { unlockApp } from "@/lib/biometric-auth";
import {
  ensureOfflineAccountLinked,
  getInstallationId,
  offlineAccessErrorMessage,
  saveOfflineAccess,
} from "@/lib/offline-access";

const ADMIN_EMAIL = "contact@sahlapay.dz";

/** First screen of the app: this phone's ID to send to the admin, and the code he sends back. */
export function OfflineAccessLogin() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [deviceId, setDeviceId] = useState("");
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => { setDeviceId(getInstallationId()); }, []);

  const copyDeviceId = async () => {
    await navigator.clipboard.writeText(deviceId);
    setCopied(true);
    toast.success("تم نسخ الرقم التعريفي");
    window.setTimeout(() => setCopied(false), 1500);
  };

  const mailHref = `mailto:${ADMIN_EMAIL}?subject=${encodeURIComponent("طلب كود تفعيل SAHLAPOS")}&body=${encodeURIComponent(
    `مرحباً، أريد كود تفعيل تطبيق SAHLAPOS.\nالرقم التعريفي: ${deviceId}`,
  )}`;

  const submit = async () => {
    if (!code.trim()) return toast.error("أدخل كود التفعيل أو امسح رمز QR");
    setBusy(true);
    try {
      saveOfflineAccess(code);
      if (navigator.onLine) {
        // The verified code opens this device even when this fails; it retries on reconnect.
        await ensureOfflineAccountLinked().catch(() => null);
      }
      unlockApp();
      toast.success("تم تفعيل التطبيق");
      navigate({ to: "/app", replace: true });
    } catch (error) {
      toast.error(offlineAccessErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <section aria-labelledby="device-id-title" className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-primary text-xs font-bold text-primary-foreground">1</span>
          <h2 id="device-id-title" className="text-sm font-bold">الرقم التعريفي لهذا الهاتف</h2>
        </div>
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-3">
          <code dir="ltr" data-testid="device-id" className="min-w-0 flex-1 truncate text-center text-lg font-bold tracking-widest">{deviceId || "..."}</code>
          <Button type="button" size="icon" variant="ghost" className="h-9 w-9 shrink-0" onClick={copyDeviceId} disabled={!deviceId} aria-label="نسخ الرقم التعريفي">
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          </Button>
        </div>
        <Button asChild variant="outline" className="mt-3 h-11 w-full gap-2">
          <a href={mailHref}><Mail className="h-4 w-4" /> إرسال الرقم بالبريد الإلكتروني</a>
        </Button>
        <p className="mt-2 text-center text-[11px] leading-5 text-muted-foreground">أرسل الرقم من بريدك، وسيصلك كود خاص بهذا الهاتف.</p>
      </section>

      <section aria-labelledby="code-title" className="rounded-2xl border border-border/60 bg-card p-4">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gradient-primary text-xs font-bold text-primary-foreground">2</span>
          <h2 id="code-title" className="text-sm font-bold">كود التفعيل</h2>
        </div>
        <Textarea
          value={code}
          onChange={(event) => setCode(event.target.value)}
          placeholder="الصق الكود الذي وصلك هنا"
          aria-label="كود التفعيل"
          dir="ltr"
          className="mt-3 min-h-24 resize-none break-all text-left font-mono text-xs"
          disabled={busy}
        />
        <div className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-2">
          <Button type="button" variant="outline" onClick={() => setScanning(true)} disabled={busy} className="h-11 gap-2">
            <ScanLine className="h-4 w-4" /> مسح QR
          </Button>
          <Button type="button" onClick={submit} disabled={busy || !code.trim()} className="h-11 gap-2 bg-gradient-primary text-primary-foreground">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
            {busy ? "جارٍ التحقق" : "فتح التطبيق"}
          </Button>
        </div>
        <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[11px] leading-5 text-muted-foreground">
          <WifiOff className="h-3.5 w-3.5 shrink-0" /> يعمل الكود دون إنترنت، وهو صالح لهذا الهاتف فقط.
        </p>
      </section>

      <Dialog open={scanning} onOpenChange={setScanning}>
        <DialogContent dir="rtl" className="z-[80] max-w-md">
          <DialogTitle>مسح كود التفعيل</DialogTitle>
          <DialogDescription>وجّه الكاميرا إلى رمز QR الذي أرسله المسؤول.</DialogDescription>
          {scanning && <QrScanner onScan={(value) => { setCode(value); setScanning(false); toast.success("تم قراءة الكود"); }} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function QrScanner({ onScan }: { onScan: (value: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let delivered = false;
    let stream: MediaStream | undefined;
    let controls: { stop: () => void } | undefined;
    const release = () => {
      controls?.stop();
      stream?.getTracks().forEach((track) => track.stop());
    };
    const start = async () => {
      setStarting(true);
      setError("");
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error("camera-unavailable");
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        if (cancelled) return;
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" } } });
        if (cancelled || !videoRef.current) { release(); return; }
        const reader = new BrowserMultiFormatReader();
        controls = await reader.decodeFromStream(stream, videoRef.current, (result) => {
          const value = result?.getText().trim();
          if (!value || cancelled || delivered) return;
          delivered = true;
          controls?.stop();
          stream?.getTracks().forEach((track) => track.stop());
          onScanRef.current(value);
        });
        if (!cancelled) setStarting(false);
      } catch (cause) {
        release();
        if (cancelled) return;
        const name = cause instanceof Error ? cause.name : "";
        setError(name === "NotAllowedError" || name === "SecurityError"
          ? "فعّل إذن الكاميرا ثم أعد المحاولة، أو الصق الكود يدوياً."
          : "تعذّر تشغيل الكاميرا. يمكنك لصق الكود بدلاً من مسحه.");
        setStarting(false);
      }
    };
    void start();
    return () => { cancelled = true; release(); };
  }, [attempt]);

  return (
    <div className="space-y-3">
      <div className="relative aspect-square overflow-hidden rounded-xl border border-border bg-muted">
        <video ref={videoRef} autoPlay muted playsInline aria-label="كاميرا قراءة رمز QR" className="h-full w-full object-cover" />
        {starting && <div role="status" className="absolute inset-0 flex items-center justify-center gap-2 bg-background/80"><Loader2 className="h-5 w-5 animate-spin" /> جارٍ تشغيل الكاميرا</div>}
      </div>
      {error && <div role="alert" className="space-y-2"><p className="text-sm text-destructive">{error}</p><Button variant="outline" onClick={() => setAttempt((value) => value + 1)}><Camera /> إعادة المحاولة</Button></div>}
    </div>
  );
}
