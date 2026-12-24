// The Orders desk's everyday window (reliability round 3, 4 December 2026). Reading every order the shop has ever
// taken, every minute or two, gets slower and costlier each month. The desk and the shell's 5-minute alert check
// read only:
//   • every order placed in the last WINDOW_DAYS days, every parcel sent in the last SHIPPED_LATELY_DAYS, and
//   • every older order that could still need the owner, found by a few small queries (ACTION_QUERIES).
// Older, finished orders load on demand ("Load older orders"; screens that need the whole history ask for it).
//
// The queries are data, so the Firestore reads (api.ts › getRecentWindowOrders) and this file's pure check
// (`inRecentWindow`) are built from the same list. ordersWindow.test.ts proves on 10,000 generated orders that no
// order a queue, a desk tab or an admin alert asks about falls outside the window, and how long that takes.
//
// One rule the window relies on: every paid order carries `fulfillmentStatus` (settlePayment sets "paid", and
// later steps only change it). Firestore can't query a missing field. For the same reason one alert is left to the
// window's six months: "gift card not issued" on an order that also had books and has since been sent.

export const WINDOW_DAYS = 180;
const DAY = 86_400_000;
/** Each window read also takes every order changed this recently, whatever its age (see getRecentWindowOrders). */
export const CHANGED_LATELY_MS = 2 * DAY;

/** Fulfilment states after which an order no longer waits on the shop (the books left or were handed over). */
export const LEFT_THE_SHOP = ["shipped", "out_for_delivery", "delivered", "collected", "picked_up"];

export type WindowClause =
  | { field: string; op: "==" ; value: string | boolean }
  | { field: string; op: "!="; value: null }
  | { field: string; op: "not-in"; value: string[] };

/** One query per entry; a query's clauses all hold. `on` says which collection it reads. */
export type WindowQuery = { id: string; on: "orders" | "order-operations"; where: WindowClause[] };

/**
 * Older orders that may still need the owner. Each is a small set: anything still to send, money waiting on a
 * decision, an open request or dispute, a label to sort out. Sets that only ever grow by rare events (a dispute, a
 * voided label) are fine here; a set that grows with every order is not.
 */
export const ACTION_QUERIES: WindowQuery[] = [
  // Paid and not yet sent or handed over: every work queue, pre-orders, late-shipping and over-sold alerts.
  // (Digital-only orders stay "paid" for good, so they ride along here; they are few and cheap.)
  { id: "paid-unsent", on: "orders", where: [{ field: "paymentStatus", op: "==", value: "paid" }, { field: "fulfillmentStatus", op: "not-in", value: LEFT_THE_SHOP }] },
  // e-Transfer / cash orders waiting for their money.
  { id: "manual-pending", on: "orders", where: [{ field: "paymentStatus", op: "==", value: "pending" }] },
  // Money flags are maps, and Firestore only indexes a map's plain subfields on its own, so each query names one the
  // server always writes (`provider`, see functions/index.js and settlePayment.js).
  { id: "mismatch", on: "orders", where: [{ field: "paymentMismatch.provider", op: "!=", value: null }] },
  { id: "gift-card-conflict", on: "orders", where: [{ field: "giftCardConflict.provider", op: "!=", value: null }] },
  { id: "reconciliation", on: "orders", where: [{ field: "reconciliationPending.provider", op: "!=", value: null }] },
  { id: "inventory-conflict", on: "orders", where: [{ field: "inventoryConflict.provider", op: "!=", value: null }] },
  { id: "customer-request", on: "orders", where: [{ field: "customerRequest.status", op: "==", value: "open" }] },
  { id: "dispute", on: "orders", where: [{ field: "disputeStatus", op: "!=", value: null }] },
  { id: "refund-failed", on: "orders", where: [{ field: "refund.status", op: "==", value: "failed" }] },
  // "A label was never used" on a closed order placed over 180 days ago shows only while the order still counts as
  // changed lately (CHANGED_LATELY_MS): asking for every label of the last 90 days would cost a read per order sent.
  // "Paid twice" only matters on an order not sent yet, which "paid-unsent" already holds.
  // Shippo label trouble lives on the private record (`labelRefundOpen` is written with every label refund row).
  { id: "label-uncertain", on: "order-operations", where: [{ field: "labelPurchasePending", op: "==", value: true }] },
  { id: "label-refunds", on: "order-operations", where: [{ field: "labelRefundOpen", op: "!=", value: null }] },
];

/** The first moment the window covers: orders placed at or after it are always read. */
export function windowStartIso(now = Date.now(), days = WINDOW_DAYS): string {
  return new Date(now - days * DAY).toISOString();
}

const read = (doc: any, path: string) => path.split(".").reduce((v, k) => (v == null ? undefined : v[k]), doc);

/** Firestore's own reading of one clause: a missing field never matches, and `!=`/`not-in` skip nulls too. */
export function clauseHolds(doc: any, c: WindowClause): boolean {
  const v = read(doc, c.field);
  if (v === undefined) return false;
  if (c.op === "==") return v === c.value;
  if (c.op === "!=") return v !== null;
  return v !== null && !c.value.includes(v);
}

/** Would the window's reads return this order? `order.operations` is its private record (or none). */
/** Parcels sent this recently stay in the window whatever the order's age (a long pre-order that just shipped still
 *  shows In transit and its overdue-parcel flag). Counted back from the window's end so one `since` drives both. */
export const SHIPPED_LATELY_DAYS = 60;
export const shippedSinceIso = (since: string) => new Date(Date.parse(since) + (WINDOW_DAYS - SHIPPED_LATELY_DAYS) * DAY).toISOString();

export function inRecentWindow(order: any, since: string): boolean {
  if (!order) return false;
  if (typeof order.createdAt === "string" && order.createdAt >= since) return true;
  if (typeof order.shippedAt === "string" && order.shippedAt >= shippedSinceIso(since)) return true;
  return ACTION_QUERIES.some((q) => q.where.every((c) => clauseHolds(q.on === "orders" ? order : order.operations || {}, c)));
}

/** Orders from several reads, each once (a later copy of the same order wins), newest first like the full read. */
export function mergeWindowReads(reads: any[][]): any[] {
  const byId = new Map<string, any>();
  for (const list of reads) for (const o of list || []) if (o?.id) byId.set(o.id, o);
  return [...byId.values()].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
}

/**
 * Orders the copy on hand says the window should have returned, but the fresh read didn't: they changed since
 * (an old pre-order shipped from another device, a dispute closed…) or were deleted. Read them again by id, so a
 * copy never keeps a stale "Ready to ship" for an order that already left.
 */
export function leftTheWindow(previous: any[] | null, windowOrders: any[], since: string): string[] {
  if (!previous) return [];
  const fresh = new Set(windowOrders.map((o) => o?.id));
  return previous.filter((o) => o?.id && !fresh.has(o.id) && inRecentWindow(o, since)).map((o) => o.id);
}

/**
 * A fresh window read folded into the copy on hand (which may hold the whole history): the window and the orders
 * re-read by id (`reread`, see leftTheWindow) replace their own copies; `gone` (re-read ids that no longer exist)
 * are dropped; every other older order is kept as it was.
 */
export function mergeIntoHistory(previous: any[] | null, windowOrders: any[], reread: any[] = [], gone: string[] = []): any[] {
  if (!previous) return windowOrders;
  const dropped = new Set(gone);
  return mergeWindowReads([previous.filter((o) => !dropped.has(o?.id)), reread, windowOrders]);
}
