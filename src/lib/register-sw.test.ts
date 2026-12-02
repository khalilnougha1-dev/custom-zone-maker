import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isPreviewHost, legacyCachesToDelete, isGeneratedWorker, offlineReadiness, shouldDropStuckWorker, isUsableOfflinePage, warmPages, legacyCacheNames, precachePaths, legacyAssetPlan } from "./register-sw";

test("offline worker stays off in editor previews", () => {
  assert.equal(isPreviewHost("id-preview--c4779272-19cc-4e87-959f-a75116596f33.lovable.app"), true);
  assert.equal(isPreviewHost("preview-abc123--custom-zone-maker.lovable.app"), true);
  assert.equal(isPreviewHost("x.lovableproject.com"), true);
});

test("offline worker is allowed on the published site and custom domain", () => {
  assert.equal(isPreviewHost("pos.sahlapay.dz"), false);
  assert.equal(isPreviewHost("custom-zone-maker.lovable.app"), false);
});

test("old offline files are kept until the new offline worker has taken over", () => {
  const old = ["sahlapos-v12-shell", "sahlapos-v12-assets"];
  assert.deepEqual(legacyCachesToDelete(old, true), []);
  assert.deepEqual(legacyCachesToDelete([...old, "workbox-precache-v2-https://pos.sahlapay.dz/"], false), []);
  assert.deepEqual(legacyCachesToDelete([...old, "workbox-precache-v2-https://pos.sahlapay.dz/", "sahlapos-hashed-assets"], true), old);
});

test("the app is reported ready for offline use only when everything it needs is on the device", () => {
  assert.equal(offlineReadiness({ workerActive: true, hasPrecache: true, hasStartPage: true }), "ready");
  assert.equal(offlineReadiness({ workerActive: false, hasPrecache: true, hasStartPage: true }), "preparing");
  assert.equal(offlineReadiness({ workerActive: true, hasPrecache: false, hasStartPage: true }), "preparing");
  assert.equal(offlineReadiness({ workerActive: true, hasPrecache: true, hasStartPage: false }), "preparing");
});

test("a stuck old offline worker is removed only when it has nothing left to open and the new one failed", () => {
  assert.equal(shouldDropStuckWorker({ newWorkerActive: false, online: true, startPageStored: false }), true);
  assert.equal(shouldDropStuckWorker({ newWorkerActive: false, online: true, startPageStored: true }), false);
  assert.equal(shouldDropStuckWorker({ newWorkerActive: true, online: true, startPageStored: false }), false);
  assert.equal(shouldDropStuckWorker({ newWorkerActive: false, online: false, startPageStored: false }), false);
});

test("the previous hand-written worker is never mistaken for the new one", () => {
  assert.equal(isGeneratedWorker("https://pos.sahlapay.dz/sw.js"), false);
  assert.equal(isGeneratedWorker(undefined), false);
  assert.equal(isGeneratedWorker("https://pos.sahlapay.dz/sw.js?g=1"), true);
});

const appDocument = '<!DOCTYPE html><html><head><script type="module" src="/assets/app.js"></script></head><body></body></html>';
const pageResponse = (body: string) => new Response(body, { headers: { "Content-Type": "text/html" } });

test("a bare Offline page or a redirect is not a usable saved POS document", async () => {
  assert.equal(await isUsableOfflinePage(pageResponse("Offline")), false);
  assert.equal(await isUsableOfflinePage(Response.redirect("https://pos.sahlapay.dz/login")), false);
  assert.equal(await isUsableOfflinePage(undefined), false);
  assert.equal(await isUsableOfflinePage(pageResponse(appDocument)), true);
});

test("online preparation replaces a stale POS page and retains working pages when a download fails", async () => {
  const originals = ["window", "navigator", "caches", "fetch"].map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);
  const saved = new Map<string, Response>([
    ["/app/pos", pageResponse("Offline")],
    ["/app/products", pageResponse(appDocument)],
    ["/app/sales/saved-sale", pageResponse("Offline")],
  ]);
  try {
    Object.defineProperty(globalThis, "window", { configurable: true, value: { location: { pathname: "/app" } } });
    Object.defineProperty(globalThis, "navigator", { configurable: true, value: { onLine: true } });
    Object.defineProperty(globalThis, "caches", { configurable: true, value: {
      open: async () => ({
        keys: async () => [...saved.keys()].map((path) => new Request(`https://pos.sahlapay.dz${path}`)),
        put: async (path: string, res: Response) => { saved.set(path, res); },
      }),
      match: async (path: string) => (path.includes("not-downloaded") ? undefined : new Response("")),
    } });
    Object.defineProperty(globalThis, "fetch", { configurable: true, value: async (path: string) => {
      if (path === "/app/products") throw new Error("connection lost");
      return pageResponse(appDocument);
    } });
    await warmPages({ scope: "https://pos.sahlapay.dz/" });
    assert.equal(await saved.get("/app/pos")?.clone().text(), appDocument);
    assert.equal(await saved.get("/app/products")?.clone().text(), appDocument);
    assert.equal(await saved.get("/app/sales/saved-sale")?.clone().text(), appDocument);
    // A successful HTTP response containing the old fallback must not replace a good page.
    Object.defineProperty(globalThis, "fetch", { configurable: true, value: async () => pageResponse("Offline") });
    await warmPages({ scope: "https://pos.sahlapay.dz/" });
    assert.equal(await isUsableOfflinePage(saved.get("/app/pos")), true);
    // The newest page must not replace a working one while its code is not on the device yet.
    const newer = appDocument.replace("</head>", '<script type="module" src="/assets/not-downloaded-1.js"></script></head>');
    Object.defineProperty(globalThis, "fetch", { configurable: true, value: async () => pageResponse(newer) });
    await warmPages({ scope: "https://pos.sahlapay.dz/" });
    assert.equal(await saved.get("/app/pos")?.clone().text(), appDocument);
  } finally {
    for (const [name, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    }
  }
});

test("the old worker's own storage is found by its newest version", () => {
  assert.deepEqual(legacyCacheNames(["sahlapos-v9-shell", "sahlapos-v12-shell", "sahlapos-v12-assets", "workbox-precache-v2-x"]), { shell: "sahlapos-v12-shell", assets: "sahlapos-v12-assets" });
  assert.equal(legacyCacheNames(["workbox-precache-v2-x"]), null);
});

test("page-code addresses are read from the new worker script", () => {
  const script = 'e.precacheAndRoute([{url:"assets/app-1.js",revision:null},{url:"favicon.png",revision:"a"},{url:"assets/app-1.js",revision:null}])';
  assert.deepEqual(precachePaths(script), ["/assets/app-1.js", "/favicon.png"]);
});

test("the old worker drops older page code, keeps pictures and gets the current page code", () => {
  const plan = legacyAssetPlan(
    ["/assets/old-1.js", "/assets/pos-2.js", "/icons/icon-192.png", "/assets/logo-9.png", "/sw.js?g=1&list=5", "/app/pos"],
    ["/assets/pos-2.js", "/assets/home-3.js", "/favicon.png"],
  );
  assert.deepEqual(plan.remove, ["/assets/old-1.js", "/sw.js?g=1&list=5", "/app/pos"]);
  assert.deepEqual(plan.add, ["/assets/home-3.js"]);
});

test("the old worker's pages move to the new version only when its code is all stored", async () => {
  const { shouldStoreLegacyPages } = await import("./register-sw");
  assert.equal(shouldStoreLegacyPages({ missingCode: 0, olderCodeRemoved: false }), true);
  // An interrupted download must leave the previous working pages in place.
  assert.equal(shouldStoreLegacyPages({ missingCode: 3, olderCodeRemoved: false }), false);
  // Once older code was removed to make room, the older pages cannot work either.
  assert.equal(shouldStoreLegacyPages({ missingCode: 3, olderCodeRemoved: true }), true);
});
