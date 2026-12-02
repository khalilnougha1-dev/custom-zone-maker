import "@/lib/offline-fetch";
import { createRouter, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

// A page's code file could not be loaded (deleted after an update, or not stored for offline use).
export const isPageCodeError = (m: unknown) =>
  // The last two: a route whose code did not load reaches the router as an empty module.
  /dynamically imported module|Importing a module script failed|error loading dynamically imported|reading 'component'|evaluating '[^']*\.component'/i.test(String(m));

// بعد نشر تحديث جديد تُحذف ملفات النسخة القديمة؛ أعد تحميل الصفحة تلقائياً مرة واحدة.
if (typeof window !== "undefined") {
  const isStale = isPageCodeError;
  const reloadOnce = () => {
    const k = "sahlapos-chunk-reload";
    const last = Number(sessionStorage.getItem(k) || 0);
    if (Date.now() - last < 10000) return;
    sessionStorage.setItem(k, String(Date.now()));
    window.location.reload();
  };
  window.addEventListener("vite:preloadError", (e) => { e.preventDefault(); reloadOnce(); });
  window.addEventListener("unhandledrejection", (e) => { if (isStale((e as PromiseRejectionEvent).reason?.message ?? (e as PromiseRejectionEvent).reason)) reloadOnce(); });
  window.addEventListener("error", (e) => { if (isStale(e.message)) reloadOnce(); });
  (window as any).__sahlaStale = (m: unknown) => { if (isStale(m)) reloadOnce(); };
}

function DefaultErrorComponent({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  const message = error instanceof Error ? error.message : String(error ?? "");
  const pageCodeMissing = isPageCodeError(message);
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;

  return (
    <div dir="rtl" className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-8 w-8 text-destructive"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z"
            />
          </svg>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {pageCodeMissing ? "هذه الصفحة لم تُحفظ على الهاتف بعد" : "حدث خطأ غير متوقع"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {pageCodeMissing
            ? offline
              ? "اتصل بالإنترنت وافتح التطبيق حتى يظهر إشعار الجاهزية، ثم جرّب من جديد."
              : "جارٍ تحميل آخر نسخة من الصفحة. اضغط إعادة المحاولة."
            : "أعد المحاولة، وإن تكرر الخطأ أرسل صورة هذه الشاشة."}
        </p>
        {message && (
          <pre dir="ltr" className="mt-4 max-h-32 overflow-auto whitespace-pre-wrap break-all rounded-md bg-muted p-3 text-left font-mono text-[11px] text-muted-foreground">
            {message.slice(0, 300)}
          </pre>
        )}
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            onClick={() => {
              // Missing page code is only fetched again by a full reload.
              if (pageCodeMissing) return window.location.reload();
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            إعادة المحاولة
          </button>
          <a
            href="/app"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            الرئيسية
          </a>
        </div>
      </div>
    </div>
  );
}

export const getRouter = () => {
  const router = createRouter({
    routeTree,
    context: {},
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    defaultErrorComponent: DefaultErrorComponent,
  });

  return router;
};
