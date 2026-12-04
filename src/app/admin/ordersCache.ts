// One shared copy of the orders (each with its private fulfillment record) for the admin screens that only read
// orders: Overview, Customers, global search and the shell's alert check. A load already on its way is shared, never
// started twice, and a copy is reused for a minute. Call invalidateOrders() after changing an order.
//
// Two sizes (reliability round 3, 4 December 2026): "recent" is the Orders desk's window (ordersWindow.ts: the last
// six months plus every older order that may still need the owner), which the alert check and the desk read every few
// minutes; "all" is the whole history, read only by screens that need it (Overview's returning customers, Customers,
// Discounts, Reviews, Inventory, search). A copy of the whole history also answers "recent", and a recent refresh is
// folded into it, so it stays whole for the session.
import { adminApi } from "./api";
import { mergeOrder } from "./ordersDesk";

export const ORDERS_CACHE_MS = 60_000;

export type OrdersScope = "recent" | "all";
type Loader = (scope: OrdersScope, previous: any[] | null) => Promise<any[]>;
const defaultLoader: Loader = (scope, previous) =>
  scope === "all" ? adminApi.getFulfillmentOrders() : adminApi.getRecentWindowOrders({ previous });

let loader: Loader = defaultLoader;
let cached: { orders: any[]; at: number; complete: boolean } | null = null;
const inFlight: Record<OrdersScope, Promise<any[]> | null> = { recent: null, all: null };
let generation = 0;

/**
 * The orders, newest first: the recent window (default) or, with `scope: "all"`, every order. Reuses a copy younger
 * than `maxAgeMs` (default ORDERS_CACHE_MS) unless `force` is set; `maxAgeMs: 0` reads again like `force`.
 */
export function getOrdersCached({ force = false, maxAgeMs = ORDERS_CACHE_MS, now = Date.now(), scope = "recent" }: { force?: boolean; maxAgeMs?: number; now?: number; scope?: OrdersScope } = {}): Promise<any[]> {
  if (maxAgeMs <= 0) force = true;
  const fits = !!cached && (scope === "recent" || cached.complete);
  if (!force && fits && cached && now - cached.at < maxAgeMs) return Promise.resolve(cached.orders);
  // A whole-history load on its way also answers a recent request.
  const waiting = inFlight[scope] || (scope === "recent" ? inFlight.all : null);
  if (!force && waiting) return waiting;
  // A whole-history copy is refreshed with the recent window, folded into it, so it stays whole. Only "all" without
  // a whole copy, or "all" with `force` (the Refresh button), reads everything.
  const readAll = scope === "all" && (force || !cached?.complete);
  const previous = readAll ? null : cached?.orders || null;
  const complete = readAll || !!cached?.complete;
  const gen = ++generation;
  const p = loader(readAll ? "all" : "recent", previous).then((orders) => {
    // A later load (forced, or after invalidate) wins; an older answer never overwrites it.
    if (gen === generation) cached = { orders, at: Date.now(), complete };
    return orders;
  }).finally(() => { if (inFlight[scope] === p) inFlight[scope] = null; });
  inFlight[scope] = p;
  return p;
}

/** Forget the copy so the next read loads fresh orders (call after any order change). */
export function invalidateOrders() {
  cached = null;
  inFlight.recent = null;
  inFlight.all = null;
  generation++;
}

/** One order just reloaded on its own page: keep the shared copy in step, so nothing re-reads every order. */
export function patchCachedOrder(order: any) {
  if (cached && order?.id) cached = { ...cached, orders: mergeOrder(cached.orders, order) || cached.orders };
}

/** Orders just loaded outside this module (the Orders desk's refresh): they become the shared copy, so the shell and
 *  the other screens reuse them instead of reading again. `complete`: they are the whole history. */
export function noteLoadedOrders(orders: any[], now = Date.now(), complete = false) {
  if (Array.isArray(orders)) cached = { orders, at: now, complete };
}

/** The copy on hand right now, without loading (null when none). */
export function peekOrders(): any[] | null {
  return cached ? cached.orders : null;
}

/** Whether the copy on hand is the whole history (false: the recent window, or nothing yet). */
export function ordersComplete(): boolean {
  return !!cached?.complete;
}

/** Use a different loader (the shell routes loads through the Orders list memory). Tests reset with no argument. */
export function setOrdersLoader(next?: Loader) {
  loader = next || defaultLoader;
  invalidateOrders();
}
