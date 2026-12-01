import { test } from "node:test";
import { strict as assert } from "node:assert";
import { answerFromRows } from "./offline-snapshot";

const rows = [
  { id: "a", user_id: "u1", name: "سكر", stock: 5, is_inactive: false, created_at: "2026-12-01T10:00:00.123456+00:00" },
  { id: "b", user_id: "u1", name: "قهوة", stock: 12, is_inactive: true, created_at: "2026-11-30T10:00:00+00:00" },
  { id: "c", user_id: "u2", name: "شاي", stock: 1, is_inactive: false, created_at: "2026-12-01T12:00:00+00:00" },
];
const q = (s: string) => new URLSearchParams(s);

test("keeps only the signed-in account's rows", () => {
  assert.deepEqual(answerFromRows(rows, q("select=*&user_id=eq.u1"))!.map((r) => r.id), ["a", "b"]);
});

test("applies date ranges, booleans, ordering and limits", () => {
  assert.deepEqual(answerFromRows(rows, q("created_at=gte.2026-12-01T00:00:00.000Z"))!.map((r) => r.id), ["a", "c"]);
  assert.deepEqual(answerFromRows(rows, q("user_id=eq.u1&is_inactive=eq.false"))!.map((r) => r.id), ["a"]);
  assert.deepEqual(answerFromRows(rows, q("order=created_at.desc&limit=2"))!.map((r) => r.id), ["c", "a"]);
  assert.deepEqual(answerFromRows(rows, q("order=stock.asc"))!.map((r) => r.id), ["c", "a", "b"]);
  assert.deepEqual(answerFromRows(rows, q("id=in.(a,c)"))!.map((r) => r.id), ["a", "c"]);
});

test("refuses requests it cannot reproduce instead of showing wrong rows", () => {
  assert.equal(answerFromRows(rows, q("select=id,sales!inner(user_id)&sales.user_id=eq.u1")), null);
  assert.equal(answerFromRows(rows, q("name=ilike.*a*")), null);
  assert.equal(answerFromRows(rows, q("or=(id.eq.a,id.eq.b)")), null);
});
