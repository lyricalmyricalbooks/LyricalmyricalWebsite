// The Overview's "Needs you" strip (Pressroom refreshed, 9 November 2026): one ink line under the title that lists
// the jobs waiting right now, each a link to the page that does it, and one flare button for the biggest job.
// Pure and tested; NeedsStrip.tsx draws it. Counts are live (not tied to the Overview's period).
import { tabCountsFor } from "../ordersTable";
import { isArchived } from "../orderListHelpers";
import { CONNECTIONS_HASH } from "../connections";

export type NeedsInput = {
  /** Orders in the "Ready to pack" queue. */ toPack: number | null;
  /** Orders in the "Ready to ship" queue. */ toShip: number | null;
  /** Open cancel or return requests. */ requests: number | null;
  /** Reviews waiting for moderation. */ reviews: number | null;
  /** Unread contact-form messages. */ messages: number | null;
  /** The title closest to selling out (first of the reprint watch). */ lowest: { title: string; stock: number } | null;
  /** Print books or editions with no copies left. */ soldOut: number | null;
  /** The hourly health watch's problems in a few words ("PayPal stopped working"), from `healthNeed`. */ health?: string | null;
  /** Heads-ups from the visits (headsUps.ts), in a few words each. */ heads?: Array<{ key: string; tone: "up" | "down"; short: string; to: string }>;
  /** A read behind these counts failed, so a missing count is unknown, not zero. */ failed?: boolean;
};

/**
 * The order counts, by the same rule as the Orders tabs a click opens (real orders, archived left out), so the strip
 * never promises "1 order to pack" on a tab that shows none. Null while orders are not loaded.
 */
export function orderNeeds(orders: any[] | null): Pick<NeedsInput, "toPack" | "toShip" | "requests"> {
  if (!orders) return { toPack: null, toShip: null, requests: null };
  const tabs = tabCountsFor(orders, { orderType: "production", range: "all", query: "" });
  const requests = orders.filter(o => o && o.isTest !== true && !isArchived(o) && o.customerRequest?.status === "open").length;
  return { toPack: tabs["Ready to pack"] ?? 0, toShip: tabs["Ready to ship"] ?? 0, requests };
}

/** The book closest to selling out that still has copies (a sold-out one is counted under "sold out"). */
export const lowestInStock = (rows: Array<{ title: string; stock: number }>) => {
  const r = rows.find(x => x.stock > 0);
  return r ? { title: r.title, stock: r.stock } : null;
};

/** `hash` opens an exact admin address (a settings sub tab) instead of the tab alone. */
export type NeedsLink = { tab: string; queue?: string; hash?: string };
export type NeedsItem = { id: string; count: number; text: string; warn?: boolean; to: NeedsLink };
export type NeedsAction = { label: string; to: NeedsLink };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function needsItems(i: NeedsInput): NeedsItem[] {
  const out: NeedsItem[] = [];
  const add = (id: string, count: number | null, text: (n: number) => string, to: NeedsLink, warn?: boolean) => {
    if (count && count > 0) out.push({ id, count, text: text(count), to, ...(warn ? { warn } : {}) });
  };
  // The shop's own health first: it replaced the alert email (owner's call, 8 December 2026).
  if (i.health) out.push({ id: "health", count: 1, text: i.health, warn: true, to: { tab: "settings", hash: CONNECTIONS_HASH } });
  (i.heads || []).forEach(h => out.push({ id: `visits-${h.key}`, count: 1, text: h.short, ...(h.tone === "down" ? { warn: true } : {}), to: { tab: "overview", hash: `#overview/visitors/${h.to}` } }));
  add("pack", i.toPack, n => `${n} to pack`, { tab: "orders", queue: "Ready to pack" });
  add("ship", i.toShip, n => `${n} to ship`, { tab: "orders", queue: "Ready to ship" });
  add("requests", i.requests, n => plural(n, "request", "requests"), { tab: "orders", queue: "Needs attention" }, true);
  add("reviews", i.reviews, n => plural(n, "review", "reviews"), { tab: "reviews" });
  add("messages", i.messages, n => plural(n, "message", "messages"), { tab: "messages" });
  if (i.lowest) out.push({ id: "lowest", count: i.lowest.stock, text: `${i.lowest.title}: ${i.lowest.stock} left`, warn: true, to: { tab: "inventory" } });
  add("soldOut", i.soldOut, n => `${n} sold out`, { tab: "inventory" }, true);
  return out;
}

/** The one flare button: pack first, then ship; nothing when no parcel is waiting. */
export function needsAction(i: NeedsInput): NeedsAction | null {
  if (i.toPack && i.toPack > 0) return { label: "Start packing", to: { tab: "orders", queue: "Ready to pack" } };
  if (i.toShip && i.toShip > 0) return { label: "Ship orders", to: { tab: "orders", queue: "Ready to ship" } };
  return null;
}

/** What the strip says when no job is listed: still counting, a read failed, or truly nothing. */
export function needsCalm(i: NeedsInput): string {
  if (i.failed) return "Some counts could not be loaded. Refresh to try again.";
  const loading = i.toPack === null || i.toShip === null || i.reviews === null || i.messages === null;
  return loading ? "Counting…" : "Nothing needs you right now.";
}
