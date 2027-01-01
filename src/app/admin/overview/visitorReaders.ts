// Visitors › Readers: new and returning people, where they are, how long they take to buy, and searches that found nothing.
// Pure; useVisitorReaders.ts reads, OverviewReadersTab.tsx (computer) and phone/VisitorsReaders.tsx draw it.
import { cleanAcquisition } from "../../lib/visitSource";
import { shopDayKey } from "../../lib/shopDay";
import { matchesSearch } from "../../features/site/bookSearch";
import type { Ga4Report } from "../googleAnalytics";
import { countryName } from "./countryName";
import { isBookshopOrder, orderDay, type Book, type Order } from "./overviewInsights";
import { sumMap, type Daily } from "./overviewTraffic";
import { FIRST_VISIT_SINCE } from "./visitorsPage";

const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const webOf = (orders: Order[]) => orders.filter(o => !isBookshopOrder(o));
const emailOf = (o: Order) => String(o.customer?.email || "").trim().toLowerCase();

// ── First time, or back again ───────────────────────────────────────────────────────────────────────────────────
export interface Buyers { first: number; again: number; firstOrders: Order[]; againOrders: Order[] }
/** Who bought in these days for the first time, and who had bought before them. People, not orders; bookshops left out. */
export function buyersOf(paid: Order[], current: Order[], startKey: string): Buyers {
  const before = new Set(webOf(paid).filter(o => orderDay(o.createdAt) < startKey).map(emailOf).filter(Boolean)), mine = webOf(current).filter(emailOf);
  const firstOrders = mine.filter(o => !before.has(emailOf(o))), againOrders = mine.filter(o => before.has(emailOf(o))), people = (rows: Order[]) => new Set(rows.map(emailOf)).size;
  return { first: people(firstOrders), again: people(againOrders), firstOrders, againOrders };
}

// ── Where they are ──────────────────────────────────────────────────────────────────────────────────────────────
export interface CountryRow { country: string; /** Null when nothing counts people by country (Google isn't connected). */ came: number | null; orders: Order[] }
export const ELSEWHERE = "Everywhere else";
export function countryRows(report: Ga4Report | null | undefined, orders: Order[], show = 7): CountryRow[] {
  const google = report?.countries, rows = new Map<string, CountryRow>();
  const at = (name: string) => { let r = rows.get(name); if (!r) rows.set(name, r = { country: name, came: google ? 0 : null, orders: [] }); return r; };
  google?.forEach((r: any) => { const n = num(r.activeUsers); if (n > 0) { const row = at(countryName(r.country)); row.came = (row.came || 0) + n; } });
  webOf(orders).forEach(o => at(countryName(o.customer?.address?.country)).orders.push(o));
  const all = [...rows.values()].sort((a, b) => (b.came || 0) - (a.came || 0) || b.orders.length - a.orders.length || a.country.localeCompare(b.country)), rest = all.slice(show);
  return rest.length < 2 ? all : [...all.slice(0, show), { country: ELSEWHERE, came: google ? rest.reduce((n, r) => n + (r.came || 0), 0) : null, orders: rest.flatMap(r => r.orders) }];
}
/** Fewer people than this looking and not buying says nothing. */
const MIN_LOOKED = 15;
/** The country where most people looked and nobody bought. */
export const lookedOnly = (rows: CountryRow[]): CountryRow | null => rows.find(r => (r.came || 0) >= MIN_LOOKED && !r.orders.length && r.country !== ELSEWHERE && r.country !== "Not known") || null;

// ── From first visit to buying ──────────────────────────────────────────────────────────────────────────────────
export interface Wait { key: "day" | "week" | "longer"; name: string; orders: Order[] }
/** How long each buyer took from the first visit their order remembers. Null until an order can say (from 2 January 2027). */
export function timeToBuy(orders: Order[]): Wait[] | null {
  const rows: Wait[] = [{ key: "day", name: "The same day", orders: [] }, { key: "week", name: "Within a week", orders: [] }, { key: "longer", name: "Longer", orders: [] }];
  webOf(orders).forEach(o => {
    const a = cleanAcquisition(o.acquisition), first = Date.parse(a?.firstAt || a?.firstSeenAt || ""), day = orderDay(o.createdAt);
    if (!Number.isFinite(first) || !day || day < FIRST_VISIT_SINCE) return;
    const gone = Math.round((Date.parse(`${day}T12:00:00Z`) - Date.parse(`${shopDayKey(first)}T12:00:00Z`)) / 86_400_000);
    rows[gone <= 0 ? 0 : gone <= 7 ? 1 : 2].orders.push(o);
  });
  return rows.some(r => r.orders.length) ? rows : null;
}

// ── Searches that found nothing ─────────────────────────────────────────────────────────────────────────────────
/** Words people typed that still find no book, most asked first: one that finds a book today has been answered. */
/** Shoppers only find books that are on the shop. */
export const bookIsShown = (b: any) => !b?.status || ["published", "active", "live"].includes(String(b.status).toLowerCase());
export function missedSearches(daily: Daily[], books: Book[], limit = 8): Array<{ words: string; n: number }> {
  const shown = books.filter(bookIsShown);
  return Object.entries(sumMap(daily, "noResults")).map(([words, n]) => ({ words, n: num(n) })).filter(r => r.n > 0 && !shown.some(b => matchesSearch(b, r.words)))
    .sort((a, b) => b.n - a.n || a.words.localeCompare(b.words)).slice(0, limit);
}
/** The book's search words with this one added, or null when it already has it. */
export function withWord(book: Book, words: string): string[] | null {
  const had = Array.isArray((book as any).tags) ? (book as any).tags.map(String) : [];
  return had.some((t: string) => t.toLowerCase() === words.toLowerCase()) ? null : [...had, words];
}
