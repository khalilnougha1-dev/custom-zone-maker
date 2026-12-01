// Answers a simple backend list request from a full copy of the table kept on the device,
// so pages the user never opened online still show their data offline.
// Returns null when the request uses something this cannot reproduce (joins, text search).

type Row = Record<string, unknown>;

const SKIP = new Set(["select", "order", "limit", "offset", "on_conflict", "columns"]);

function compare(a: unknown, b: unknown): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  const na = Number(a), nb = Number(b);
  if (a !== "" && b !== "" && !Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
  const da = Date.parse(String(a)), db = Date.parse(String(b));
  if (!Number.isNaN(da) && !Number.isNaN(db)) return da - db;
  return String(a).localeCompare(String(b));
}

function matches(row: Row, key: string, op: string, val: string): boolean | null {
  const v = row[key];
  switch (op) {
    case "eq": return v != null && String(v) === val;
    case "neq": return v != null && String(v) !== val;
    case "gt": return v != null && compare(v, val) > 0;
    case "gte": return v != null && compare(v, val) >= 0;
    case "lt": return v != null && compare(v, val) < 0;
    case "lte": return v != null && compare(v, val) <= 0;
    case "is": return val === "null" ? v == null : String(v) === val;
    case "in": {
      const list = val.replace(/^\(|\)$/g, "").split(",").map((s) => s.replace(/^"|"$/g, ""));
      return v != null && list.includes(String(v));
    }
    default: return null;
  }
}

export function answerFromRows(rows: Row[], params: URLSearchParams): Row[] | null {
  if ((params.get("select") || "").includes("(")) return null;
  let out = rows;
  for (const [key, raw] of params) {
    if (SKIP.has(key) || key.startsWith("__")) continue;
    if (key.includes(".")) return null;
    const dot = raw.indexOf(".");
    if (dot < 0) return null;
    const op = raw.slice(0, dot), val = raw.slice(dot + 1);
    const next: Row[] = [];
    for (const r of out) {
      const ok = matches(r, key, op, val);
      if (ok === null) return null;
      if (ok) next.push(r);
    }
    out = next;
  }
  const order = params.get("order");
  if (order) {
    const keys = order.split(",").map((p) => {
      const [col, ...mods] = p.split(".");
      return { col, desc: mods.includes("desc") };
    });
    out = [...out].sort((a, b) => {
      for (const k of keys) {
        const c = compare(a[k.col], b[k.col]);
        if (c) return k.desc ? -c : c;
      }
      return 0;
    });
  }
  const offset = Number(params.get("offset") || 0);
  const limit = params.get("limit");
  if (offset || limit) out = out.slice(offset, limit ? offset + Number(limit) : undefined);
  return out;
}

/** Tables copied to the device after sign-in, with the filter that limits them to the signed-in account. */
export function snapshotPlan(uid: string): { table: string; query: string }[] {
  const mine = `user_id=eq.${uid}`;
  const recent = "&order=created_at.desc";
  return [
    { table: "products", query: `select=*&${mine}` },
    { table: "product_packages", query: `select=*&${mine}` },
    { table: "categories", query: `select=*&${mine}` },
    { table: "customers", query: `select=*&${mine}` },
    { table: "suppliers", query: `select=*&${mine}` },
    { table: "app_settings", query: `select=*&${mine}` },
    { table: "user_roles", query: `select=*&${mine}` },
    { table: "profiles", query: `select=*&id=eq.${uid}` },
    { table: "sales", query: `select=*&${mine}${recent}` },
    { table: "sale_items", query: `select=*,sales!inner(user_id)&sales.user_id=eq.${uid}` },
    { table: "purchases", query: `select=*&${mine}${recent}` },
    { table: "purchase_items", query: `select=*,purchases!inner(user_id)&purchases.user_id=eq.${uid}` },
    { table: "expenses", query: `select=*&${mine}${recent}` },
    { table: "cash_transactions", query: `select=*&${mine}${recent}` },
    { table: "cash_movements", query: `select=*&${mine}${recent}` },
    { table: "stock_movements", query: `select=*&${mine}${recent}` },
    { table: "trucks", query: `select=*&or=(owner_id.eq.${uid},driver_user_id.eq.${uid})` },
    { table: "truck_distributions", query: `select=*${recent}` },
  ];
}
