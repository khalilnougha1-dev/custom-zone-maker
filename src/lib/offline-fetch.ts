// Whole-app offline layer: wraps window.fetch for backend data requests.
import { addSyncLog, describeRequest } from "./sync-log";
import { answerFromRows, snapshotPlan } from "./offline-snapshot";
import { keepSessionBody, readStoredSession, tokenExpiresAt } from "./stored-session";
import { ensureOfflineAccountLinked, getOfflineAccessSession } from "./offline-access";
// - Reads: network first, saved to device; served from device when offline.
// - Writes while offline: queued on the device, answered locally, replayed in order when online.
// Must be imported before the backend client is created (see src/router.tsx).

const DATA_CACHE = "sahlapos-data-v1";
const QKEY = "sahlapos-fetch-queue";
const EVT = "sahlapos-fetch-queue-change";
const NO_ID_TABLES = new Set(["app_settings"]);

type QItem = { id: string; url: string; method: string; headers: Record<string, string>; body: string | null; ts: number };

let origFetch: typeof fetch;
let flushing = false;

const rid = () =>
  (crypto as any).randomUUID?.() ??
  "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });

function readQ(): QItem[] { try { return JSON.parse(localStorage.getItem(QKEY) || "[]"); } catch { return []; } }
function writeQ(q: QItem[]) { localStorage.setItem(QKEY, JSON.stringify(q)); window.dispatchEvent(new Event(EVT)); }
export const fetchQueueCount = () => (typeof localStorage === "undefined" ? 0 : readQ().length);
export const FETCH_QUEUE_EVENT = EVT;

const isData = (u: URL) => u.pathname.startsWith("/rest/v1/") && u.hostname.includes("supabase");
const isTokenRenewal = (u: URL) =>
  u.hostname.includes("supabase") && u.pathname.endsWith("/auth/v1/token") && u.searchParams.get("grant_type") === "refresh_token";

/** Saved account kept as is while the server cannot be reached (see keepSessionBody). */
function keepSession(body: string | null): Response | null {
  let refreshToken: string | null = null;
  try { refreshToken = JSON.parse(body || "{}").refresh_token ?? null; } catch { /* */ }
  const kept = keepSessionBody(readStoredSession(), refreshToken);
  return kept ? new Response(JSON.stringify(kept), { status: 200, headers: { "Content-Type": "application/json", "X-Offline": "1" } }) : null;
}

let renewing: Promise<string | null> | null = null;
/** Ask the server for a new access token (through the backend client, so it is saved). */
function renewToken(): Promise<string | null> {
  renewing ??= import("@/integrations/supabase/client")
    .then(({ supabase }) => supabase.auth.refreshSession())
    .then(({ data }) => {
      const token = data.session?.access_token;
      return token && tokenExpiresAt(token) * 1000 > Date.now() ? token : null;
    })
    .catch(() => null)
    .finally(() => { renewing = null; });
  return renewing;
}

/** Before sending changes or downloading data: renew the saved token if it really expired. */
async function freshToken(): Promise<string | null> {
  const s = readStoredSession();
  if (!s) return null;
  if (tokenExpiresAt(s.access_token) * 1000 - Date.now() > 60_000) return s.access_token;
  await renewToken();
  const now = readStoredSession();
  return now && tokenExpiresAt(now.access_token) * 1000 > Date.now() ? now.access_token : null;
}
const tableOf = (u: URL) => u.pathname.replace("/rest/v1/", "").split("/")[0];

function hdrs(init?: RequestInit, req?: Request): Record<string, string> {
  const h = new Headers(req?.headers);
  new Headers(init?.headers).forEach((v, k) => h.set(k, v));
  const o: Record<string, string> = {};
  h.forEach((v, k) => { o[k] = v; });
  return o;
}

function cacheKey(u: URL, method: string, body: string | null) {
  const k = new URL(u.toString());
  k.searchParams.set("__m", method);
  if (body) k.searchParams.set("__b", body.slice(0, 1500));
  return new Request(k.toString());
}

function currentSession(): { token: string | null; uid: string | null } | null {
  const s = readStoredSession();
  if (s) return { token: s.access_token, uid: s.user.id };
  const offline = getOfflineAccessSession();
  return offline ? { token: null, uid: offline.user.id } : null;
}
const currentToken = () => currentSession()?.token ?? null;

// Full copies of the account's tables, refreshed after sign-in and whenever the connection returns.
const SNAP_AT = "sahlapos-snapshot-at";
const SNAP_EVT = "sahlapos-data-refreshed";
export const DATA_REFRESHED_EVENT = SNAP_EVT;
const snapKey = (uid: string, table: string) => new Request(`${location.origin}/__snapshot/${uid}/${table}`);
const savedAt = (r: Response) => Number(r.headers.get("x-saved-at") || 0);
let refreshing = false;
let refreshWanted = false;

async function snapshotAnswer(u: URL): Promise<{ rows: any[]; at: number } | null> {
  const uid = currentSession()?.uid;
  if (!uid || u.pathname.includes("/rpc/")) return null;
  const hit = await (await caches.open(DATA_CACHE)).match(snapKey(uid, tableOf(u)));
  if (!hit) return null;
  const rows = answerFromRows(await hit.json(), u.searchParams);
  return rows ? { rows, at: savedAt(hit) } : null;
}

function otherQueueBusy() {
  try { return JSON.parse(localStorage.getItem("sahlapos-offline-queue") || "[]").length > 0; } catch { return false; }
}

/** Download the account's data so every page has it offline. Waits until queued changes are sent. */
export async function refreshSnapshots(force = false): Promise<boolean> {
  if (refreshing || !navigator.onLine || !origFetch || readQ().length || otherQueueBusy()) return false;
  const uid = currentSession()?.uid;
  if (!uid) return false;
  const stamp = `${SNAP_AT}:${uid}`;
  if (!force && Date.now() - Number(localStorage.getItem(stamp) || 0) < 10 * 60_000) return false;
  refreshing = true;
  try {
    const token = await freshToken();
    if (!token) return false;
    const s = { uid, token };
    const base = import.meta.env.VITE_SUPABASE_URL as string;
    const apikey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;
    const cache = await caches.open(DATA_CACHE);
    for (const { table, query } of snapshotPlan(s.uid)) {
      const rows: any[] = [];
      let ok = true;
      for (let page = 0; page < 5; page++) {
        const res = await origFetch(`${base}/rest/v1/${table}?${query}`, {
          headers: { apikey, authorization: `Bearer ${s.token}`, "Range-Unit": "items", Range: `${page * 1000}-${page * 1000 + 999}` },
        });
        if (!res.ok) { ok = false; break; }
        const part = await res.json();
        rows.push(...part);
        if (part.length < 1000) break;
      }
      if (ok) {
        await cache.put(snapKey(s.uid, table), new Response(JSON.stringify(rows), {
          headers: { "Content-Type": "application/json", "x-saved-at": String(Date.now()) },
        }));
      }
    }
    localStorage.setItem(stamp, String(Date.now()));
    return true;
  } catch { return false; }
  finally { refreshing = false; }
}

/** Add rows written offline to cached list responses so they show immediately. */
function mergePending(u: URL, data: any): any {
  if (!Array.isArray(data)) return data;
  const table = tableOf(u);
  const filters: [string, string][] = [];
  u.searchParams.forEach((v, k) => { if (v.startsWith("eq.") && !k.startsWith("__")) filters.push([k, v.slice(3)]); });
  const add: any[] = [];
  for (const q of readQ()) {
    if (q.method !== "POST" || !q.body) continue;
    const qu = new URL(q.url);
    if (tableOf(qu) !== table || qu.pathname.includes("/rpc/")) continue;
    let rows: any; try { rows = JSON.parse(q.body); } catch { continue; }
    for (const r of Array.isArray(rows) ? rows : [rows]) {
      if (filters.every(([k, v]) => r[k] === undefined || String(r[k]) === v) && !data.some((d: any) => d?.id && d.id === r.id)) add.push(r);
    }
  }
  return add.length ? [...add.reverse(), ...data] : data;
}

function json(body: any, status = 200, extra: Record<string, string> = {}) {
  return new Response(body === null ? null : JSON.stringify(body), {
    status, headers: { "Content-Type": "application/json", "X-Offline": "1", ...extra },
  });
}

async function fromCache(u: URL, method: string, body: string | null, h: Record<string, string>) {
  try {
    const c = await caches.open(DATA_CACHE);
    const hit = await c.match(cacheKey(u, method, body));
    const snap = method === "POST" ? null : await snapshotAnswer(u).catch(() => null);
    if (snap && (!hit || snap.at > savedAt(hit))) {
      const rows = mergePending(u, snap.rows) as any[];
      const range = { "Content-Range": rows.length ? `0-${rows.length - 1}/${rows.length}` : "*/0" };
      if (method === "HEAD") return json(null, 200, range);
      if ((h["accept"] || "").includes("vnd.pgrst.object")) return rows.length === 1 ? json(rows[0]) : json(null, 406);
      return json(rows, 200, range);
    }
    if (hit) {
      if (method === "HEAD") return new Response(null, { status: hit.status, headers: hit.headers });
      const text = await hit.text();
      let data: any = null; try { data = JSON.parse(text); } catch { /* */ }
      return new Response(JSON.stringify(mergePending(u, data)), { status: hit.status, headers: hit.headers });
    }
  } catch { /* no cache api */ }
  const offline = !readStoredSession() ? getOfflineAccessSession() : null;
  if (offline && tableOf(u) === "profiles") {
    const row = {
      id: offline.user.id,
      full_name: null,
      business_name: null,
      phone: null,
      is_active: true,
      is_banned: false,
      subscription_status: "active",
      subscription_expires_at: offline.expires_at ? new Date(offline.expires_at * 1000).toISOString() : null,
    };
    const single = (h["accept"] || "").includes("vnd.pgrst.object");
    return single ? json(row) : json([row]);
  }
  const single = (h["accept"] || "").includes("vnd.pgrst.object");
  return single ? json(null, 406) : json(method === "HEAD" ? null : mergePending(u, []), 200, { "Content-Range": "*/0" });
}

function queueWrite(u: URL, method: string, body: string | null, h: Record<string, string>) {
  const table = tableOf(u);
  let parsed: any = null;
  if (body) { try { parsed = JSON.parse(body); } catch { /* */ } }
  if (method === "POST" && parsed && !NO_ID_TABLES.has(table) && !u.pathname.includes("/rpc/")) {
    const fill = (r: any) => (r && typeof r === "object" && !r.id ? { ...r, id: rid() } : r);
    parsed = Array.isArray(parsed) ? parsed.map(fill) : fill(parsed);
    if (!Array.isArray(parsed) && !parsed.created_at) parsed.created_at = new Date().toISOString();
    body = JSON.stringify(parsed);
  }
  const keep = { ...h }; delete keep["authorization"];
  writeQ([...readQ(), { id: rid(), url: u.toString(), method, headers: keep, body, ts: Date.now() }]);
  const single = (h["accept"] || "").includes("vnd.pgrst.object");
  const rows = parsed == null ? [] : Array.isArray(parsed) ? parsed : [parsed];
  return json(single ? rows[0] ?? {} : rows, method === "POST" ? 201 : 200);
}

export async function flushFetchQueue(): Promise<number> {
  if (flushing || !navigator.onLine || !origFetch) return 0;
  flushing = true; let n = 0;
  const fails: { label: string; error: string }[] = [];
  try {
    const fresh = readQ().length ? await freshToken() : null;
    for (const q of readQ()) {
      const token = fresh ?? currentToken();
      const headers = { ...q.headers, ...(token ? { authorization: `Bearer ${token}` } : {}) };
      let res: Response;
      try { res = await origFetch(q.url, { method: q.method, headers, body: q.body }); }
      catch { break; } // still offline
      if (res.status === 401) break; // wait for fresh session
      if (!res.ok && res.status !== 409) {
        const errText = await res.text().catch(() => "");
        const failed = JSON.parse(localStorage.getItem("sahlapos-fetch-failed") || "[]");
        failed.push({ ...q, status: res.status, error: errText });
        localStorage.setItem("sahlapos-fetch-failed", JSON.stringify(failed.slice(-50)));
        let msg = errText; try { msg = JSON.parse(errText)?.message || errText; } catch { /* */ }
        fails.push({ label: describeRequest(q.url, q.method), error: `${res.status} ${msg}`.slice(0, 200) });
      }
      writeQ(readQ().filter((x) => x.id !== q.id)); n++;
    }
  } finally { flushing = false; addSyncLog(n - fails.length, fails); }
  return n;
}

export function installOfflineFetch() {
  if (typeof window === "undefined" || (window as any).__sahlaOfflineFetch) return;
  (window as any).__sahlaOfflineFetch = true;
  origFetch = window.fetch.bind(window);

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = input instanceof Request ? input : undefined;
    let u: URL;
    try { u = new URL(req ? req.url : input.toString(), location.href); } catch { return origFetch(input, init); }
    if (isTokenRenewal(u)) {
      const body = typeof init?.body === "string" ? init.body : null;
      if (!navigator.onLine) { const kept = keepSession(body); if (kept) return kept; }
      try {
        const res = await origFetch(input, init);
        // Server unreachable or failing: a missing answer must not sign the user out.
        if (res.status >= 500) { const kept = keepSession(body); if (kept) return kept; }
        return res;
      } catch (e) {
        const kept = keepSession(body);
        if (kept) return kept;
        throw e;
      }
    }
    if (!isData(u)) return origFetch(input, init);

    const method = (init?.method || req?.method || "GET").toUpperCase();
    const body = typeof init?.body === "string" ? init.body : null;
    const h = hdrs(init, req);
    const isRpc = u.pathname.includes("/rpc/");
    const isRead = method === "GET" || method === "HEAD" || isRpc;

    if (!isRead) {
      if (!navigator.onLine) return queueWrite(u, method, body, h);
      try { return await origFetch(input, init); }
      catch { return queueWrite(u, method, body, h); }
    }

    if (!navigator.onLine) return fromCache(u, method, body, h);
    try {
      let res = await origFetch(input, init);
      // Token kept while offline has really expired: renew it once the server answers, then retry.
      if (res.status === 401 && !req && tokenExpiresAt(currentToken()) * 1000 <= Date.now() + 30_000) {
        const token = await renewToken();
        if (token) {
          const headers = new Headers(init?.headers);
          headers.set("authorization", `Bearer ${token}`);
          res = await origFetch(input, { ...init, headers });
        }
      }
      if (res.ok) {
        const copy = res.clone();
        caches.open(DATA_CACHE).then(async (c) => {
          const text = method === "HEAD" ? null : await copy.text();
          const headers = new Headers(copy.headers);
          headers.set("x-saved-at", String(Date.now()));
          await c.put(cacheKey(u, method, body), new Response(text, { status: copy.status, headers }));
        }).catch(() => {});
      }
      return res;
    } catch {
      return fromCache(u, method, body, h);
    }
  };

  const go = async () => {
    if (!readStoredSession()) {
      try { await ensureOfflineAccountLinked(); } catch { /* retry on the next connection/check */ }
    }
    const n = await flushFetchQueue();
    if (n) window.dispatchEvent(new CustomEvent("sahlapos-synced", { detail: n }));
    // After reconnecting (or sending changes) pull the latest data; otherwise at most every 10 minutes.
    const force = refreshWanted || n > 0;
    if (await refreshSnapshots(force)) {
      refreshWanted = false;
      if (force) window.dispatchEvent(new Event(SNAP_EVT));
    }
  };
  window.addEventListener("online", () => { refreshWanted = true; void go(); });
  // Back in the app with internet: download everything again if the copy is older than 2 minutes.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || !navigator.onLine) return;
    const uid = currentSession()?.uid;
    if (uid && Date.now() - Number(localStorage.getItem(`${SNAP_AT}:${uid}`) || 0) > 2 * 60_000) refreshWanted = true;
    void go();
  });
  setInterval(go, 30_000);
  setTimeout(go, 3000);
}

installOfflineFetch();
