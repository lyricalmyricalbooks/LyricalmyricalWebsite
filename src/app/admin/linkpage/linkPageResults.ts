// Promote › Link page: what the page did over the last four weeks (pure). Visits and taps are the server's counts
// (functions/linkPageStats.js); sales are the paid orders that say they came through it (lib/visitSource.ts recordLinkTap).
import { LINK_RESULT_DAYS, type LinkPage } from "../../../shared/linkPage";
import { cleanAcquisition } from "../../lib/visitSource";
import { fromLinkPage } from "../orderAcquisition";
import { addDays, isRealPaidOrder, orderDay, refundedAmount, shopDayKey, type Order } from "../overview/overviewInsights";

export type LinkCounts = { days: { day: string; visits: number; taps: number; cards: Record<string, number>; books?: Record<string, number> }[] };
/** `id` is the card's, `book` the one tapped inside a books card; both blank = cards that have left the page. */
export type LinkLine = { id: string; book: string; taps: number; sold: number; orders: number };
export type LinkResults = { visits: number; taps: number; sold: number; orders: number; lines: LinkLine[] };

export function linkResults(counts: LinkCounts, orders: Order[] | null, page: LinkPage, now = Date.now()): LinkResults {
  const today = shopDayKey(now), start = addDays(today, -(LINK_RESULT_DAYS - 1)), within = (day: string) => day >= start && day <= today;
  const kinds = new Map(page.cards.map(c => [c.id, c.kind]));
  const booksCard = page.cards.find(c => c.kind === "products")?.id || "";
  const lines = new Map<string, LinkLine>();
  const at = (card: string, book = ""): LinkLine => {
    const id = kinds.has(card) ? card : "", key = book ? `book ${book}` : `card ${id}`;
    let one = lines.get(key);
    if (!one) { one = { id, book, taps: 0, sold: 0, orders: 0 }; lines.set(key, one); }
    return one;
  };
  let visits = 0, taps = 0, sold = 0, ordered = 0;
  for (const d of counts.days) {
    if (!within(d.day)) continue;
    visits += d.visits; taps += d.taps;
    let named = 0;
    for (const [book, n] of Object.entries(d.books || {})) { at(booksCard, book).taps += n; named += n; }
    // Each book has its own line, so the books card itself keeps only taps whose book isn't known.
    let fromCards = 0;
    for (const [id, n] of Object.entries(d.cards)) if (id.startsWith("products")) fromCards += n; else at(id).taps += n;
    if (fromCards > named) at(booksCard).taps += fromCards - named;
  }
  for (const order of orders || []) {
    const from = isRealPaidOrder(order) ? cleanAcquisition((order as Record<string, unknown>).acquisition) : null;
    if (!from || !fromLinkPage(from) || !within(orderDay(order.createdAt))) continue;
    const worth = Math.max(0, (Number(order.total) || 0) - refundedAmount(order));
    const [card, ...book] = String(from.content || "").split(".");
    ordered += 1; sold += worth;
    const one = at(card, book.join("."));
    one.orders += 1; one.sold += worth;
  }
  const busiest = [...lines.values()].filter(l => l.taps || l.orders).sort((a, b) => Number(!a.id && !a.book) - Number(!b.id && !b.book) || b.taps - a.taps || b.sold - a.sold);
  return { visits, taps, sold, orders: ordered, lines: busiest };
}
