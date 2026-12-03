import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Camera, Check, Copy, KeyRound, Loader2, ScanLine, WifiOff } from "lucide-react";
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

export function OfflineAccessLogin() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [deviceId, setDeviceId] = useState("");
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setDeviceId(getInstallationId());
    if (!navigator.onLine) setOpen(true);
  }, []);

  const copyDeviceId = async () => {
    await navigator.clipboard.writeText(deviceId);
    setCopied(true);
    toast.success("تم نسخ رقم الهاتف التعريفي");
    window.setTimeout(() => setCopied(false), 1500);
  };

  const submit = async () => {
    if (!code.trim()) return toast.error("أدخل كود الدخول أو امسح رمز QR");
    setBusy(true);
    try {
      saveOfflineAccess(code);
      let linked = false;
      if (navigator.onLine) {
        try {
          linked = Boolean(await ensureOfflineAccountLinked());
        } catch {
          // The verified code still opens this device offline; linking retries on reconnect.
        }
      }
      unlockApp();
      toast.success(linked ? "تم ربط الحساب وتحميل بياناته" : "تم فتح التطبيق؛ سيُربط الحساب تلقائياً عند توفر الإنترنت");
      navigate({ to: "/app", replace: true });
    } catch (error) {
      toast.error(offlineAccessErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-5 rounded-xl border border-primary/20 bg-primary/5 p-3">
      <Button type="button" variant="ghost" className="h-auto w-full justify-start gap-2 px-1 text-right" onClick={() => setOpen((value) => !value)}>
        <KeyRound className="h-5 w-5 shrink-0 text-primary" />
        <span className="flex-1">
          <span className="block font-semibold">أول مرة دون إنترنت؟</span>
          <span className="block text-xs font-normal text-muted-foreground">ادخل بكود خاص يمنحه لك المسؤول</span>
        </span>
        <WifiOff className="h-4 w-4 text-muted-foreground" />
      </Button>

      {open && (
        <div className="mt-3 space-y-3 border-t border-border/60 pt-3">
          <div>
            <div className="mb-1 text-xs text-muted-foreground">أرسل هذا الرقم للمسؤول ليصنع كوداً خاصاً بهذا الهاتف</div>
            <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2">
              <code dir="ltr" className="flex-1 text-left text-sm font-bold tracking-wider">{deviceId || "..."}</code>
              <Button type="button" size="icon" variant="ghost" className="h-8 w-8" onClick={copyDeviceId} disabled={!deviceId} aria-label="نسخ الرقم التعريفي">
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
          </div>
          <Textarea
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="الصق كود الدخول هنا"
            aria-label="كود الدخول دون إنترنت"
            dir="ltr"
            className="min-h-20 resize-none break-all text-left font-mono text-xs"
            disabled={busy}
          />
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" onClick={() => setScanning(true)} disabled={busy} className="gap-2">
              <ScanLine className="h-4 w-4" /> مسح QR
            </Button>
            <Button type="button" onClick={submit} disabled={busy || !code.trim()} className="gap-2 bg-gradient-primary text-primary-foreground">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              {busy ? "جارٍ التحقق" : "فتح التطبيق"}
            </Button>
          </div>
          <p className="text-center text-[11px] leading-5 text-muted-foreground">الكود مخصص لهذا الهاتف فقط. لا تطلب البريد أو Google حتى يعود الإنترنت.</p>
        </div>
      )}

      <Dialog open={scanning} onOpenChange={setScanning}>
        <DialogContent dir="rtl" className="z-[80] max-w-md">
          <DialogTitle>مسح كود الدخول</DialogTitle>
          <DialogDescription>وجّه الكاميرا إلى رمز QR الذي يعرضه المسؤول.</DialogDescription>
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
