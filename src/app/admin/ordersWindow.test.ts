import { describe, expect, it } from "vitest";
import { ACTION_QUERIES, LEFT_THE_SHOP, WINDOW_DAYS, clauseHolds, inRecentWindow, leftTheWindow, mergeIntoHistory, mergeWindowReads, windowStartIso } from "./ordersWindow";
import { queueOf } from "./fulfillment";
import { deskQueue } from "./ordersDesk";
import { gridTabOf } from "./shipStation";
import { buildAdminAlerts } from "./adminAlerts";
import { ACTION_QUEUES } from "./Orders";

const NOW = Date.parse("2029-06-15T15:00:00.000Z");
const DAY = 86_400_000;
const since = windowStartIso(NOW);

// A small seeded random source, so every run checks the same 10,000 orders.
function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
}

/**
 * Orders as the shop really writes them, every state mixed at random. The one rule the window relies on holds: a paid
 * order always carries fulfillmentStatus (settlePayment sets "paid"). Each is placed `ageDays` ago.
 */
function makeOrders(n: number, seed: number, ageDays: (r: () => number) => number) {
  const r = rng(seed);
  const pick = <T,>(xs: T[]): T => xs[Math.floor(r() * xs.length)];
  const maybe = (p: number) => r() < p;
  const out: any[] = [];
  for (let i = 0; i < n; i++) {
    const created = NOW - ageDays(r) * DAY;
    const paymentStatus = pick(["paid", "paid", "paid", "unpaid", "pending", "refunded", "refund_pending", "cancelled"]);
    const fulfillmentStatus = paymentStatus === "paid"
      ? pick(["paid", "processing", "ready_for_pickup", "ready_for_delivery", "shipped", "out_for_delivery", "delivered", "collected", "refunded"])
      : pick([undefined, "paid", "shipped", "delivered", "cancelled", "refunded"]);
    const leftShop = ["shipped", "out_for_delivery", "delivered", "collected"].includes(String(fulfillmentStatus));
    const items = [
      { title: "Book", quantity: 1 },
      ...(maybe(0.3) ? [{ title: "Ebook", format: "ePub", digital: true }] : []),
      ...(maybe(0.1) ? [{ title: "Pre-order", preorder: true, releaseDate: pick(["", "2029-01-01", "2030-03-01"]) }] : []),
      ...(maybe(0.05) ? [{ title: "Card", giftCard: true }] : []),
    ].filter(() => !maybe(0.03));
    out.push({
      id: `o${seed}-${i}`,
      orderId: `LM-${i}`,
      createdAt: new Date(created).toISOString(),
      paidAt: paymentStatus === "paid" ? new Date(created + 60_000).toISOString() : undefined,
      paymentStatus,
      fulfillmentStatus,
      // Sending an order (Orders › Ship, the inventory app, tracking) also completes it.
      status: leftShop ? "completed" : pick(["open", "processing", "pending_payment", "cancelled"]),
      isTest: maybe(0.05) || undefined,
      items,
      fulfillmentSelection: { method: pick(["shipping", "shipping", "pickup", "local_delivery"]) },
      customer: { name: "A", email: "a@example.com", address: { street: "1 Main", city: "Toronto", state: "ON", zip: "M5V 1A1", country: "CA" } },
      stripePaymentIntentId: maybe(0.5) ? "pi_1" : undefined,
      paymentMismatch: maybe(0.03) ? { provider: "stripe", at: "2020-01-01", paidAfterCancel: maybe(0.5), resolvedAt: maybe(0.5) ? "2029-01-01" : null } : undefined,
      giftCardConflict: maybe(0.02) ? { provider: "stripe", reason: "balance", resolvedAt: maybe(0.5) ? "2029-01-01" : null } : undefined,
      reconciliationPending: maybe(0.03) ? { provider: "stripe", providerStatus: "paid" } : maybe(0.5) ? null : undefined,
      customerRequest: maybe(0.05) ? { status: pick(["open", "handled", "declined"]), type: pick(["cancel", "return"]) } : undefined,
      disputeStatus: maybe(0.03) ? pick(["needs_response", "warning_needs_response", "under_review", "won", "lost"]) : undefined,
      refund: maybe(0.05) ? { status: pick(["failed", "succeeded", "pending"]) } : undefined,
      duplicatePayments: maybe(0.02) ? [{ provider: "stripe" }] : undefined,
      inventoryConflict: maybe(0.02) ? { provider: "stripe", reason: "hold" } : undefined,
      partiallyRefunded: maybe(0.03) || undefined,
      oversold: maybe(0.03) || undefined,
      discountOverLimit: maybe(0.02) || undefined,
      giftCardsIssuedAt: maybe(0.5) ? "2029-01-01" : undefined,
      archivedAt: maybe(0.05) ? "2029-01-01" : undefined,
      operations: {
        ...(maybe(0.05) ? { hold: "Check" } : {}),
        ...(maybe(0.02) ? { labelPurchasePending: true } : {}),
        ...(maybe(0.03) ? (() => {
          const state = pick(["pending", "rejected", "refunded"]);
          // The server writes labelRefundOpen with every label refund row (shippingLabels.js, the 15-minute follow-up).
          return { labelRefunds: [{ state, requestedAt: new Date(NOW - 40 * DAY).toISOString(), settledAt: new Date(NOW - 5 * DAY).toISOString() }], labelRefundOpen: state === "pending" };
        })() : {}),
      },
    });
  }
  return out;
}

/** Everything that asks the owner about an order: a work queue, the desk's Open tab (not parcels on the way), or an admin alert. */
function asksTheOwner(o: any): string[] {
  const why: string[] = [];
  const q = deskQueue(o);
  if (ACTION_QUEUES.includes(q)) why.push(`queue ${q}`);
  if (queueOf(o) === "Awaiting release") why.push("awaiting release");
  if (gridTabOf(o) === "open" && queueOf(o) !== "In transit") why.push("open tab");
  // One known exception: "gift card not issued" on an order that also had books and has since been sent. Firestore
  // can't ask for a missing giftCardsIssuedAt, and by then the alert has shown on every admin page for six months
  // (gift-card-only orders stay "paid" and so stay in the window).
  for (const a of buildAdminAlerts([o], null, NOW)) if (a.orderIds.includes(o.id) && a.id !== "gift-cards-not-issued") why.push(`alert ${a.id}`);
  return why;
}

describe("orders window", () => {
  it("reads a clause the way Firestore does", () => {
    expect(clauseHolds({ a: 1 }, { field: "b", op: "!=", value: null })).toBe(false); // missing never matches
    expect(clauseHolds({ b: null }, { field: "b", op: "!=", value: null })).toBe(false);
    expect(clauseHolds({ b: false }, { field: "b", op: "!=", value: null })).toBe(true);
    expect(clauseHolds({ x: { s: "open" } }, { field: "x.s", op: "==", value: "open" })).toBe(true);
    expect(clauseHolds({}, { field: "f", op: "not-in", value: LEFT_THE_SHOP })).toBe(false);
    expect(clauseHolds({ f: "paid" }, { field: "f", op: "not-in", value: LEFT_THE_SHOP })).toBe(true);
    expect(clauseHolds({ f: "delivered" }, { field: "f", op: "not-in", value: LEFT_THE_SHOP })).toBe(false);
  });

  it("takes every recent order, and older ones only when they may need the owner", () => {
    expect(inRecentWindow({ createdAt: new Date(NOW - 10 * DAY).toISOString(), paymentStatus: "refunded" }, since)).toBe(true);
    expect(inRecentWindow({ createdAt: "2020-01-01T00:00:00.000Z", paymentStatus: "paid", fulfillmentStatus: "delivered" }, since)).toBe(false);
    expect(inRecentWindow({ createdAt: "2020-01-01T00:00:00.000Z", paymentStatus: "paid", fulfillmentStatus: "paid" }, since)).toBe(true);
    expect(inRecentWindow({ createdAt: "2020-01-01T00:00:00.000Z", operations: { labelPurchasePending: true } }, since)).toBe(true);
  });

  it("keeps a long pre-order that shipped lately (In transit, overdue-parcel flag), and lets an old parcel go", () => {
    const old = { createdAt: new Date(NOW - 220 * DAY).toISOString(), paymentStatus: "paid", fulfillmentStatus: "shipped", status: "completed" };
    expect(inRecentWindow({ ...old, shippedAt: new Date(NOW - 20 * DAY).toISOString() }, since)).toBe(true);
    expect(inRecentWindow({ ...old, shippedAt: new Date(NOW - 90 * DAY).toISOString() }, since)).toBe(false);
  });

  it("never leaves out an old order that a queue, the Open tab or an alert asks about (10,000 orders)", () => {
    const old = makeOrders(10_000, 7, (r) => WINDOW_DAYS + 1 + r() * 1500);
    const missed = old.filter((o) => !inRecentWindow(o, since)).map((o) => ({ o, why: asksTheOwner(o) })).filter((x) => x.why.length);
    expect(missed.map((x) => `${x.o.id}: ${x.why.join(", ")} (${x.o.paymentStatus}/${x.o.fulfillmentStatus}/${x.o.status})`)).toEqual([]);
    // The check is not empty: plenty of old orders do ask for the owner, and every one is in the window.
    expect(old.filter((o) => asksTheOwner(o).length).length).toBeGreaterThan(1000);
  });

  it("keeps a five-year shop's everyday read small, and does the work fast", () => {
    // Five years of orders at an even pace, where (as in a real shop) almost every older order is finished.
    const r = rng(11);
    const orders = makeOrders(10_000, 3, (rr) => rr() * 5 * 365).map((o) => {
      if (o.createdAt >= since || r() < 0.03) return o;
      return { ...o, paymentStatus: "paid", fulfillmentStatus: "delivered", status: "completed", paymentMismatch: undefined, giftCardConflict: undefined,
        reconciliationPending: undefined, customerRequest: undefined, disputeStatus: undefined, refund: undefined, duplicatePayments: undefined,
        inventoryConflict: undefined, operations: {} };
    });
    const start = performance.now();
    // What the window's reads would return: the recent query and each action query, merged.
    const reads = [orders.filter((o) => o.createdAt >= since),
      ...ACTION_QUERIES.map((q) => orders.filter((o) => q.where.every((c) => clauseHolds(q.on === "orders" ? o : o.operations, c))))];
    const windowed = mergeWindowReads(reads);
    const kept = mergeIntoHistory(orders, windowed, [], []);
    const ms = performance.now() - start;
    expect(kept.length).toBe(orders.length);
    expect(windowed.length).toBeLessThan(orders.length * 0.2);
    expect(windowed.every((o) => inRecentWindow(o, since))).toBe(true);
    expect(ms).toBeLessThan(2000);
  });

  it("re-reads an order that left the window since the copy on hand, and drops one that is gone", () => {
    const old = "2020-01-01T00:00:00.000Z";
    const prev = [
      { id: "a", createdAt: old, paymentStatus: "paid", fulfillmentStatus: "paid" },     // was waiting to ship
      { id: "b", createdAt: old, paymentStatus: "paid", fulfillmentStatus: "delivered" }, // finished long ago: kept as is
      { id: "c", createdAt: old, paymentStatus: "pending" },                              // deleted since
    ];
    const fresh: any[] = [];
    expect(leftTheWindow(prev, fresh, since)).toEqual(["a", "c"]);
    const reread = [{ id: "a", createdAt: old, paymentStatus: "paid", fulfillmentStatus: "shipped" }];
    expect(mergeIntoHistory(prev, fresh, reread, ["c"]).map((o) => `${o.id}:${o.fulfillmentStatus}`).sort()).toEqual(["a:shipped", "b:delivered"]);
  });

  it("merges reads newest first, one copy per order", () => {
    const merged = mergeWindowReads([[{ id: "x", createdAt: "2029-01-01" }], [{ id: "y", createdAt: "2029-02-01" }, { id: "x", createdAt: "2029-01-01", v: 2 }]]);
    expect(merged.map((o) => o.id)).toEqual(["y", "x"]);
    expect(merged[1].v).toBe(2);
  });
});
