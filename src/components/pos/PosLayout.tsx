import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { type ReactNode, useEffect, useState } from "react";
import {
  Menu, X, ShoppingCart, Package, Users, Truck, BarChart3, Wallet,
  Receipt, Settings, LogOut, Printer, TrendingUp, Boxes, FileText, Home, Calculator,
  Shield, TruckIcon, UserCircle, AlertTriangle
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { readOfflineAccess } from "@/lib/offline-access";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CalculatorDialog } from "@/components/pos/CalculatorDialog";
import { ThemeToggle } from "@/components/ThemeToggle";
import { OfflineStatus } from "@/components/pos/OfflineStatus";
import { BrandLogo } from "@/components/BrandLogo";
import { ICONS_3D } from "@/lib/icons3d";

const NAV = [
  { to: "/app", label: "الرئيسية", icon: Home, exact: true },
  { to: "/app/cash", label: "الصندوق", icon: Calculator },
  { to: "/app/pos", label: "نقطة البيع", icon: ShoppingCart },
  { to: "/app/sales", label: "المبيعات", icon: Receipt },
  { to: "/app/purchases", label: "المشتريات", icon: Truck },
  { to: "/app/products", label: "المنتجات", icon: Package },
  { to: "/app/inventory", label: "المخزون", icon: Boxes },
  { to: "/app/customers", label: "الزبائن", icon: Users },
  { to: "/app/suppliers", label: "الممونين", icon: Truck },
  { to: "/app/expenses", label: "المصاريف", icon: Wallet },
  { to: "/app/finance", label: "الوضعية المالية", icon: TrendingUp },
  { to: "/app/profits", label: "الأرباح", icon: BarChart3 },
  { to: "/app/reports", label: "التقارير", icon: FileText },
  { to: "/app/trucks", label: "الشاحنات والتوزيع", icon: TruckIcon },
  { to: "/app/printer", label: "الطابعة", icon: Printer },
  { to: "/app/settings", label: "الإعدادات", icon: Settings },
  { to: "/app/account", label: "حسابي", icon: UserCircle },
];

const ADMIN_NAV = { to: "/app/admin", label: "لوحة المسؤول", icon: Shield };

export function PosLayout({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [calcOpen, setCalcOpen] = useState(false);
  const [expiryInfo, setExpiryInfo] = useState<{ daysLeft: number | null; isExpired: boolean } | null>(null);
  const [showActivate, setShowActivate] = useState(false);
  const [locked, setLocked] = useState(false);
  const [banned, setBanned] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const router = useRouterState();
  const path = router.location.pathname;

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
  }, [user, loading, navigate]);

  useEffect(() => { setOpen(false); }, [path]);

  useEffect(() => {
    if (!user) { setShowActivate(false); return; }
    if ((user.app_metadata as { provider?: string } | undefined)?.provider === "offline-access") {
      // Opened by an app code and the account is not reachable yet: the signed code carries
      // the period, so the account's row is not needed (and cannot be read) to decide the lock.
      const end = (readOfflineAccess()?.payload.exp ?? 0) * 1000;
      const days = Math.ceil((end - Date.now()) / 86400000);
      setBanned(false);
      setLocked(days <= 0);
      setExpiryInfo(days <= 7 ? { daysLeft: days, isExpired: days <= 0 } : null);
      setShowActivate(days <= 0);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("subscription_expires_at, subscription_status, is_banned")
        .eq("id", user.id)
        .maybeSingle();
      if (cancelled) return;
      // الحساب حُذف نهائيا من طرف المسؤول — أخرجه من التطبيق
      if (!error && !data && navigator.onLine) {
        // تأكيد من الخادم نفسه: ضعف الشبكة يعطي نفس النتيجة الفارغة ولا يجب أن يُخرج المستخدم
        const { data: live, error: liveError } = await supabase.auth.getUser();
        if (cancelled) return;
        const status = (liveError as { status?: number } | null)?.status ?? 0;
        if (!live.user && status >= 400 && status < 500) {
          await supabase.auth.signOut();
          navigate({ to: "/login" });
          return;
        }
      }
      setBanned(!!data?.is_banned);
      setLocked(!data?.subscription_expires_at || new Date(data.subscription_expires_at).getTime() <= Date.now() || data.subscription_status === "expired");
      if (!data?.subscription_expires_at) {
        // لم يُفعّل الحساب بعد — يظهر شريط التفعيل
        setExpiryInfo(null);
        setShowActivate(true);
        return;
      }
      const exp = new Date(data.subscription_expires_at);
      const days = Math.ceil((exp.getTime() - Date.now()) / 86400000);
      if (days <= 7) {
        setExpiryInfo({ daysLeft: days, isExpired: days <= 0 });
        setShowActivate(days <= 0);
      } else {
        // اشتراك سارٍ — يختفي شريط التفعيل فوراً
        setExpiryInfo(null);
        setShowActivate(false);
      }
    })();
    const dismissed = sessionStorage.getItem("expiry_banner_dismissed");
    if (dismissed) setBannerDismissed(true);
    return () => { cancelled = true; };
  }, [user, path]);

  useEffect(() => {
    if (!user) { setIsAdmin(false); return; }
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id);
      if (cancelled) return;
      const roles = (data || []).map((r: { role: string }) => r.role);
      setIsAdmin(roles.includes("admin") || roles.includes("super_admin"));
    })();
    return () => { cancelled = true; };
  }, [user]);

  const dismissBanner = () => {
    setBannerDismissed(true);
    sessionStorage.setItem("expiry_banner_dismissed", "1");
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/" });
  };

  if (loading || !user) {
    return <div className="flex min-h-screen items-center justify-center bg-background">...</div>;
  }

  return (
    <div className="relative min-h-screen bg-aurora" dir="rtl">
      {/* Decorative 3D background blobs */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-0 overflow-hidden">
        <div className="animate-blob absolute -top-24 -left-20 h-72 w-72 rounded-full bg-primary/20 blur-3xl" />
        <div className="animate-blob absolute top-1/3 -right-24 h-80 w-80 rounded-full bg-accent/20 blur-3xl [animation-delay:-5s]" />
        <div className="animate-blob absolute bottom-0 left-1/4 h-64 w-64 rounded-full bg-primary-glow/15 blur-3xl [animation-delay:-9s]" />
      </div>

      {/* Top bar */}
      <header className="sticky top-0 z-40 header-3d text-primary-foreground">
        <div className={actions ? "grid min-h-16 grid-cols-1 items-center gap-2 px-3 py-2 sm:grid-cols-[minmax(0,1fr)_auto]" : "grid h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3"}>
          <div className="flex items-center gap-2 min-w-0">
            <button onClick={() => setOpen(true)} className="rounded-xl p-2 hover:bg-primary-foreground/15 transition" aria-label="menu">
              <Menu className="h-6 w-6" />
            </button>
            <Link to="/app" className="flex items-center gap-2 min-w-0">
              <BrandLogo className="h-9 w-9 shrink-0 shadow-lg ring-2 ring-primary-foreground/30" />
              <div className="min-w-0 leading-tight">
                <div className="text-[10px] font-semibold uppercase tracking-widest opacity-75">SahlaPos</div>
                <h1 className="truncate text-base font-bold">{title}</h1>
              </div>
            </Link>
          </div>
          <div className={`flex shrink-0 items-center justify-end gap-1 ${actions ? "border-t border-primary-foreground/20 pt-2 sm:border-0 sm:pt-0" : ""}`}>
            <OfflineStatus />
            {actions}
            <ThemeToggle className="h-9 w-9 p-0 bg-transparent border-primary-foreground/20 text-primary-foreground hover:bg-primary-foreground/10" />
            <button onClick={() => setCalcOpen(true)} className="rounded-xl p-2 hover:bg-primary-foreground/15 transition" aria-label="calculator">
              <Calculator className="h-6 w-6" />
            </button>
          </div>
        </div>
      </header>

      <CalculatorDialog open={calcOpen} onOpenChange={setCalcOpen} />

      {expiryInfo && !bannerDismissed && (
        <div className={`sticky top-14 z-30 border-b ${expiryInfo.isExpired ? "bg-destructive/10 border-destructive/30" : "bg-amber-500/10 border-amber-500/30"}`}>
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-2">
            <div className="flex items-center gap-2 text-sm min-w-0">
              <AlertTriangle className={`h-4 w-4 shrink-0 ${expiryInfo.isExpired ? "text-destructive" : "text-amber-600"}`} />
              <span className={`truncate ${expiryInfo.isExpired ? "text-destructive font-semibold" : "text-amber-900 dark:text-amber-200"}`}>
                {expiryInfo.isExpired
                  ? "انتهى اشتراكك! يرجى التجديد للاستمرار."
                  : `اشتراكك سينتهي خلال ${expiryInfo.daysLeft} ${expiryInfo.daysLeft === 1 ? "يوم" : "أيام"}`}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <Link to="/app/activate">
                <Button size="sm" className="h-7 text-xs bg-gradient-primary text-primary-foreground">تجديد</Button>
              </Link>
              <button onClick={dismissBanner} className="rounded p-1 hover:bg-foreground/10" aria-label="dismiss">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Drawer */}
      {open && (
        <>
          <div className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <aside className="fixed inset-y-0 right-0 z-50 w-72 max-w-[85vw] overflow-y-auto bg-aurora shadow-2xl">
            <div className="header-3d relative overflow-hidden p-4 text-primary-foreground">
              <div className="flex items-start justify-between">
                <BrandLogo className="h-14 w-14 shadow-xl ring-2 ring-primary-foreground/30" />
                <button onClick={() => setOpen(false)} className="rounded-xl p-2 hover:bg-primary-foreground/15">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-3 text-xs opacity-80">مرحبا بك في SahlaPos</div>
              <div className="font-bold truncate">{user.email}</div>
            </div>
            <nav className="space-y-1 p-2">
              {[...NAV, ...(isAdmin ? [ADMIN_NAV] : [])].map((item) => {
                const active = "exact" in item && item.exact ? path === item.to : path.startsWith(item.to);
                const img = ICONS_3D[item.to];
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={cn(
                      "group flex items-center gap-3 rounded-xl px-2 py-2 text-sm font-semibold transition",
                      active
                        ? "tile-3d text-primary"
                        : "text-foreground/85 hover:bg-card/70"
                    )}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-card/80 shadow-sm">
                      {img ? (
                        <img src={img} alt="" width={36} height={36} loading="lazy" className="icon-3d h-8 w-8 object-contain" />
                      ) : (
                        <item.icon className="h-5 w-5 text-primary" />
                      )}
                    </span>
                    {item.label}
                  </Link>
                );
              })}
              <button
                onClick={handleLogout}
                className="mt-2 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-destructive hover:bg-destructive/10"
              >
                <LogOut className="h-5 w-5" />
                تسجيل الخروج
              </button>
            </nav>
          </aside>
        </>
      )}

      <main className="relative z-10 mx-auto max-w-5xl p-4">
        {banned && !isAdmin ? (
          <div className="mx-auto mt-10 max-w-md rounded-2xl border border-destructive/30 bg-card p-6 text-center shadow-xl">
            <BrandLogo className="mx-auto h-16 w-16" />
            <h2 className="mt-4 text-xl font-bold text-destructive">تم حظر هذا الحساب</h2>
            <p className="mt-2 text-sm text-muted-foreground">لا يمكنك استعمال التطبيق. تواصل مع المسؤول إذا كنت ترى أن هذا خطأ.</p>
            <Button variant="outline" className="mt-5 w-full" onClick={handleLogout}>تسجيل الخروج</Button>
          </div>
        ) : locked && !isAdmin && !path.startsWith("/app/activate") && !path.startsWith("/app/account") ? (
          <div className="mx-auto mt-10 max-w-md rounded-2xl border border-destructive/30 bg-card p-6 text-center shadow-xl">
            <BrandLogo className="mx-auto h-16 w-16" />
            <h2 className="mt-4 text-xl font-bold">انتهت الفترة التجريبية</h2>
            <p className="mt-2 text-sm text-muted-foreground">التطبيق مغلق حتى يتم تفعيل حسابك. أدخل رمز التفعيل أو تواصل مع المسؤول.</p>
            <Link to="/app/activate"><Button className="mt-5 w-full bg-gradient-primary text-primary-foreground">تفعيل الحساب</Button></Link>
          </div>
        ) : children}
      </main>

      {/* Activate footer — يظهر فقط عند الحاجة للتفعيل */}
      {showActivate && (
        <div className="sticky bottom-0 z-30 border-t border-border bg-card/95 backdrop-blur p-3">
          <Link to="/app/activate">
            <Button variant="secondary" className="w-full font-semibold">تفعيل التطبيق</Button>
          </Link>
        </div>
      )}
    </div>
  );
}
