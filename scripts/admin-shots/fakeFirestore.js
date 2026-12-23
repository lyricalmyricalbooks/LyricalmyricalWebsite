// An in-memory stand-in for `firebase/firestore` (and `/lite`), used only by scripts/admin-shots: the real admin runs on
// made-up orders and nothing can reach the live shop. Covers the calls the admin makes, not the whole SDK.
import { seed } from "./seed.js";

const store = new Map(); // "books" -> Map(id -> data)
const col = (name) => { if (!store.has(name)) store.set(name, new Map()); return store.get(name); };
for (const [name, docs] of Object.entries(seed)) for (const { id, ...data } of docs) col(name).set(id, data);

const MARK = Symbol("op");
const get = (o, p) => String(p).split(".").reduce((v, k) => (v == null ? undefined : v[k]), o);
const setAt = (o, p, v) => { const ks = p.split("."); const last = ks.pop(); let t = o; for (const k of ks) t = t[k] = { ...(t[k] || {}) }; if (v?.[MARK] === "delete") delete t[last]; else t[last] = settle(v, t[last]); };
const settle = (v, was) => {
  if (v?.[MARK] === "now") return new Date().toISOString();
  if (v?.[MARK] === "inc") return (Number(was) || 0) + v.n;
  if (v?.[MARK] === "union") return [...(was || []), ...v.items];
  if (v?.[MARK] === "remove") return (was || []).filter((x) => !v.items.includes(x));
  return v;
};
const stamp = (data) => Object.fromEntries(Object.entries(data).filter(([, v]) => v?.[MARK] !== "delete").map(([k, v]) => [k, settle(v)]));

export class Timestamp { constructor(ms) { this.ms = ms; } static now() { return new Timestamp(Date.now()); } static fromDate(d) { return new Timestamp(+d); } static fromMillis(m) { return new Timestamp(m); } toDate() { return new Date(this.ms); } toMillis() { return this.ms; } }
export class Bytes {}
export class GeoPoint {}
export class FieldPath { constructor(...p) { this.p = p; } toString() { return this.p.join("."); } }
const ID = "__name__";
export const documentId = () => ID;
export const getFirestore = () => ({ type: "firestore" });
export const initializeFirestore = getFirestore;
export const collection = (_db, ...path) => ({ kind: "col", path: path.join("/"), id: path[path.length - 1] });
export const collectionGroup = (_db, id) => ({ kind: "col", path: id, id });
export const doc = (first, ...path) => {
  const full = first?.kind === "col" ? [first.path, ...(path.length ? path : [Math.random().toString(36).slice(2, 12)])] : path;
  const parts = full.join("/").split("/"); const id = parts.pop();
  return { kind: "doc", col: parts.join("/"), id, path: [...parts, id].join("/") };
};
const snap = (ref) => { const data = col(ref.col).get(ref.id); return { id: ref.id, ref, exists: () => data !== undefined, data: () => (data === undefined ? undefined : structuredClone(data)), get: (f) => get(data, f), metadata: {} }; };
export const query = (base, ...parts) => ({ ...base, parts: [...(base.parts || []), ...parts] });
export const where = (field, op, value) => ({ t: "where", field: String(field), op, value });
export const orderBy = (field, dir = "asc") => ({ t: "order", field: String(field), dir });
export const limit = (n) => ({ t: "limit", n });
export const startAfter = (...a) => ({ t: "after", a });
export const startAt = startAfter; export const endAt = () => ({}); export const endBefore = endAt;
export const and = (...a) => a; export const or = (...a) => a;
const test = (v, op, x) => ({
  "==": () => v === x, "!=": () => v !== undefined && v !== x, ">": () => v > x, ">=": () => v >= x, "<": () => v < x, "<=": () => v <= x,
  in: () => x.includes(v), "not-in": () => !x.includes(v), "array-contains": () => (v || []).includes?.(x), "array-contains-any": () => (v || []).some?.((i) => x.includes(i)),
})[op]();
const run = (q) => {
  let rows = [...col(q.path).keys()].map((id) => snap({ kind: "doc", col: q.path, id, path: `${q.path}/${id}` }));
  const val = (d, f) => (f === ID ? d.id : d.get(f));
  for (const p of q.parts || []) {
    if (p.t === "where") rows = rows.filter((d) => test(val(d, p.field), p.op, p.value));
    if (p.t === "order") rows = rows.filter((d) => val(d, p.field) !== undefined).sort((a, b) => { const x = val(a, p.field), y = val(b, p.field); return (x < y ? -1 : x > y ? 1 : 0) * (p.dir === "desc" ? -1 : 1); });
    if (p.t === "after") { const at = rows.findIndex((d) => d.id === (p.a[0]?.id ?? p.a[0])); rows = at < 0 ? (typeof p.a[0] === "string" ? rows.filter((d) => d.id > p.a[0]) : rows) : rows.slice(at + 1); }
    if (p.t === "limit") rows = rows.slice(0, p.n);
  }
  return { docs: rows, size: rows.length, empty: !rows.length, forEach: (f) => rows.forEach(f), docChanges: () => [], metadata: {} };
};
// ?lag=150 answers every read after that many ms, like a real connection: reads that wait for each other show up.
const LAG = Number(new URLSearchParams(location.search).get("lag")) || 5;
const soon = (v) => new Promise((r) => setTimeout(() => r(v), LAG));
// ?hold=orders keeps that collection loading for ever; ?fail=orders makes it refuse: the loading and error screens.
const asked = (k) => (new URLSearchParams(location.search).get(k) || "").split(",");
const gate = (name) => { if (asked("hold").includes(name) || asked("hold").includes("all")) return new Promise(() => {}); if (asked("fail").includes(name) || asked("fail").includes("all")) return Promise.reject(Object.assign(new Error("Missing or insufficient permissions."), { code: "permission-denied" })); if (asked("empty").includes(name) || asked("empty").includes("all")) col(name).clear(); return soon(); };
// Every read, for perf.mjs: [ms, kind, collection, documents].
const reads = (globalThis.__reads = []);
const note = (kind, name, n) => { reads.push([Math.round(performance.now()), kind, name, n]); };
export const getDocs = async (q) => { const r = run(q); note("query", `${q.path}${(q.parts || []).map((p) => `|${p.t}:${p.field || p.n || ""}`).join("")}`, r.size); await gate(q.path); return r; };
export const getDocsFromServer = getDocs;
export const getDoc = async (ref) => { note("doc", ref.path, 1); await (ref.col === "settings" ? soon() : gate(ref.col)); return snap(ref); };
export const getDocFromServer = getDoc;
export const getCountFromServer = async (q) => { note("count", q.path, 0); await gate(q.path); return { data: () => ({ count: run(q).size }) }; };
export const getCount = getCountFromServer;
export const getAggregateFromServer = async (q, spec) => {
  await gate(q.path);
  const rows = run(q).docs.map((d) => d.data()), total = (f) => rows.reduce((t, r) => t + (Number(r[f]) || 0), 0);
  return { data: () => Object.fromEntries(Object.entries(spec).map(([k, { op, field }]) => [k, op === "count" ? rows.length : op === "sum" ? total(field) : rows.length ? total(field) / rows.length : null])) };
};
export const count = () => ({ op: "count" }); export const sum = (field) => ({ op: "sum", field }); export const average = (field) => ({ op: "average", field });
export const onSnapshot = (ref, ...a) => { const cb = a.find((f) => typeof f === "function") || a.find((o) => o?.next)?.next; gate(ref.kind === "doc" ? ref.col : ref.path).then(() => cb?.(ref.kind === "doc" ? snap(ref) : run(ref)), () => {}); return () => {}; };
const write = { set: (ref, data, o) => { const was = col(ref.col).get(ref.id); col(ref.col).set(ref.id, o?.merge || o?.mergeFields ? { ...(was || {}), ...stamp(data) } : stamp(data)); }, update: (ref, data) => { const next = structuredClone(col(ref.col).get(ref.id) || {}); for (const [k, v] of Object.entries(data)) setAt(next, k, v); col(ref.col).set(ref.id, next); }, delete: (ref) => { col(ref.col).delete(ref.id); } };
export const setDoc = async (...a) => write.set(...a);
export const updateDoc = async (...a) => write.update(...a);
export const deleteDoc = async (...a) => write.delete(...a);
export const addDoc = async (c, data) => { const ref = doc(c); write.set(ref, data); return ref; };
export const writeBatch = () => { const b = { set: (...a) => (write.set(...a), b), update: (...a) => (write.update(...a), b), delete: (...a) => (write.delete(...a), b), commit: async () => {} }; return b; };
export const runTransaction = async (_db, fn) => fn({ get: async (r) => snap(r), ...writeBatch() });
export const serverTimestamp = () => ({ [MARK]: "now" });
export const deleteField = () => ({ [MARK]: "delete" });
export const increment = (n) => ({ [MARK]: "inc", n });
export const arrayUnion = (...items) => ({ [MARK]: "union", items });
export const arrayRemove = (...items) => ({ [MARK]: "remove", items });
export const connectFirestoreEmulator = () => {}; export const persistentLocalCache = () => ({}); export const memoryLocalCache = () => ({});
