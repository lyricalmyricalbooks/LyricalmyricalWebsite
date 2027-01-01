// Visitors › Books: how each book does on its page, what sells together, what people want and can't buy, and a new
// book's first month. Pure; useVisitorBooks.ts reads, OverviewBooksTab.tsx (computer) and phone/VisitorsBooks.tsx draw it.
import { quickAddChoice } from "../../features/site/buyable";
import { releaseDateOf } from "../../../shared/preorder";
import { analyticsKey } from "../../lib/analyticsKeys";
import type { Ga4Report } from "../googleAnalytics";
import { addDays, isBookshopOrder, orderDay, type Book, type Order } from "./overviewInsights";
import { soldLines } from "./overviewProfit";
import { wantedButUnavailable, type WantedRow } from "./overviewSignals";
import { recordedSince, sumMap, type Daily } from "./overviewTraffic";
import { bookForPath } from "./overviewVisitors";
import { groupOfSource, orderSource, type SourceTint } from "./visitorsPage";

const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const byName = (a: { title: string }, b: { title: string }) => a.title.localeCompare(b.title);

/** The books on a web order: gift cards left out, each book once. */
const booksOn = (o: Order): string[] => [...new Set((o.items || []).filter((x: any) => x?.id && x.giftCard !== true && num(x.quantity) > 0).map((x: any) => String(x.id)))] as string[];
const webOf = (orders: Order[]) => orders.filter(o => !isBookshopOrder(o));

// ── One line about each book ────────────────────────────────────────────────────────────────────────────────────
/** What the button under a verdict does. */
export type BookDo = "open" | "link";
export type BookKind = "wanted" | "few" | "browsed" | "top" | "gem" | "left" | "fine" | "uncounted";
export interface BookVerdict { kind: BookKind; say: string; next: string; button: BookDo | null }
export interface BookTitle { id: string; title: string; views: number | null; adds: number | null; units: number }
export interface BookLine extends BookTitle { verdict: BookVerdict }

const SAID: Record<BookKind, [say: string, next: string, button: BookDo | null]> = {
  uncounted: ["Its page isn't counted yet", "Openings show here from the day the shop counts them.", null],
  wanted: ["Wanted, but sold out", "People still open it. See who is waiting below.", "open"],
  few: ["Too few visits to judge", "Nothing to change yet. Put it in a post to see more.", "link"],
  browsed: ["Opened a lot, rarely bagged", "Look at its price and first photo.", "open"],
  top: ["Your most opened book", "Put it first on the home page.", null],
  gem: ["Few look, many bag it", "Show it to more people: a post or the next newsletter.", "link"],
  left: ["Bagged a lot, rarely bought", "Check what it costs with delivery.", "open"],
  fine: ["Doing about as well as the others", "Nothing to change.", null],
};
const MIN_VIEWS = 20;

/** Every book people opened or bought in these days, most opened first, with what its numbers say beside the others'. */
export function bookLines(titles: BookTitle[], books: Book[]): BookLine[] {
  const byId = new Map(books.map(b => [String(b.id), b])), rows = titles.filter(t => byId.has(t.id) && ((t.views || 0) > 0 || t.units > 0)).sort((a, b) => (b.views || 0) - (a.views || 0) || b.units - a.units || byName(a, b));
  const sum = (pick: (t: BookTitle) => number, of = rows) => of.reduce((n, t) => n + pick(t), 0), canBuy = new Map(rows.map(t => [t.id, quickAddChoice(byId.get(t.id)).inStock]));
  // The usual rates come from books that could be bought.
  const open = rows.filter(t => (t.views || 0) > 0 && t.adds !== null && canBuy.get(t.id)), views = sum(t => t.views || 0, open), adds = sum(t => t.adds || 0, open);
  const addRate = views ? adds / views : 0, buyRate = adds ? sum(t => Math.min(t.units, t.adds || 0), open) / adds : 0, usual = open.length ? views / open.length : 0, most = open[0];
  const kindOf = (t: BookTitle): BookKind => {
    if (t.views === null) return "uncounted";
    if (!canBuy.get(t.id)) return t.views >= 10 ? "wanted" : "few";
    if (t.adds !== null && addRate > 0) {
      const rate = t.views ? t.adds / t.views : 0;
      if (t.views >= MIN_VIEWS && rate < addRate / 2) return "browsed";
      if (t.adds >= 10 && t.units / t.adds < buyRate / 2) return "left";
      if (t.views >= 5 && t.adds >= 3 && t.views <= usual && rate >= addRate * 1.5) return "gem";
    }
    if (t.views < MIN_VIEWS) return "few";
    return t === most ? "top" : "fine";
  };
  return rows.map(t => { const kind = kindOf(t), [say, next, button] = kind === "wanted" && quickAddChoice(byId.get(t.id)).comingSoon ? ["Wanted, but not out yet", "People already open it. See who is waiting below.", "open" as const] : SAID[kind]; return { ...t, verdict: { kind, say, next, button } }; });
}

// ── One book's own page ─────────────────────────────────────────────────────────────────────────────────────────
export interface PageStep { key: string; name: string; /** Null when it was never counted. */ n: number | null; tint: SourceTint | "deep"; orders?: Order[] }
export interface SentRow { key: string; name: string; tint: SourceTint; n: number }
export interface BookReport { steps: PageStep[]; /** Null when nothing counted it. */ sent: SentRow[] | null; orders: Order[]; copies: number }
export interface BookReportInput { line: BookLine; book: Book; books: Book[]; daily: Daily[]; dailyAll: Daily[]; report?: Ga4Report | null; orders: Order[] }

/** `bookDid` in the shop's daily counts: "<book>:photos", "<book>:details", "<book>:from:<source>" (lib/commerce.ts). */
function didOf(daily: Daily[], id: string) {
  const start = `${analyticsKey(id)}:`, did = new Map<string, number>();
  Object.entries(sumMap(daily, "bookDid")).forEach(([k, n]) => { if (k.startsWith(start)) did.set(k.slice(start.length), num(n)); });
  return did;
}
const sentBy = (pairs: Array<[source: unknown, n: number]>): SentRow[] => {
  const rows = new Map<string, SentRow>();
  pairs.forEach(([source, n]) => { if (n <= 0) return; const g = groupOfSource(source), r = rows.get(g.key) || { key: g.key, name: g.name, tint: g.tint, n: 0 }; r.n += n; rows.set(g.key, r); });
  return [...rows.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
};
const fromShop = (did: Map<string, number>) => sentBy([...did].filter(([k]) => k.startsWith("from:")).map(([k, n]) => [k.slice(5), n]));

export function bookReport({ line, book, books, daily, dailyAll, report, orders }: BookReportInput): BookReport {
  const id = String(book.id), did = didOf(daily, id), since = recordedSince(dailyAll, "bookDid"), last = daily.map(d => String(d.date || d.id || "")).sort().at(-1), bought = webOf(orders).filter(o => booksOn(o).includes(id));
  // Today's count is read whatever days are picked, so days before the shop counted this stay "not counted".
  const counted = !!since && !!last && since <= last;
  const onPage = <T extends { pagePath: string }>(rows: T[]) => rows.filter(r => String(bookForPath(r.pagePath, books)?.id ?? "") === id);
  // Google counts each press and the shop each visitor, so Google's is never taken above the openings.
  const google = (actions: string[]) => (report?.pdpActions ? Math.min(line.views ?? Infinity, onPage(report.pdpActions).reduce((n, r) => n + (actions.includes(r["customEvent:action"]) ? num(r.eventCount) : 0), 0)) : null);
  const more = (shop: number | undefined, other: number | null) => (counted || other !== null ? Math.max(counted ? shop || 0 : 0, other || 0) : null);
  // A book Google hasn't reported on yet may already be in the shop's own count.
  const theirs = report?.bookSources ? sentBy(onPage(report.bookSources).map(r => [r.sessionSource, num(r.activeUsers)])) : null, sent = theirs?.length ? theirs : counted ? fromShop(did) : theirs;
  return {
    steps: [
      { key: "opened", name: "Opened", n: line.views, tint: "lilac" },
      { key: "photos", name: "Looked through photos", n: more(did.get("photos"), google(["photo_swipe", "photo_enlarge"])), tint: "lilac" },
      { key: "details", name: "Read the details", n: more(did.get("details"), google(["tab_open"])), tint: "lilac" },
      { key: "bagged", name: "Put in the bag", n: line.adds, tint: "deep" },
      { key: "bought", name: "Bought", n: bought.length, tint: "mint", orders: bought },
    ],
    sent, orders: bought, copies: line.units,
  };
}

// ── A new book's first 30 days ──────────────────────────────────────────────────────────────────────────────────
export const LAUNCH_DAYS = 30;
/** The first 30 days of a book that is out, when the shop was already counting visits the day it came out. */
export function launchWindow(book: Book | undefined, today: string, firstDay: string | null): { from: string; to: string; day: number } | null {
  const from = book ? releaseDateOf(book) : "";
  if (!from || from > today || !firstDay || firstDay > from) return null;
  const day = Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000) + 1;
  return { from, to: addDays(from, LAUNCH_DAYS - 1), day: Math.min(LAUNCH_DAYS, day) };
}
export interface LaunchReport { day: number; opened: number | null; bagged: number | null; copies: number; money: number; orders: Order[]; sent: SentRow[] | null; /** What those who bought came from. */ soldFrom: SentRow[] }
export function launchReport(w: { from: string; to: string; day: number }, book: Book, daily: Daily[], paid: Order[], books: Book[]): LaunchReport {
  const id = String(book.id), dayOf = (d: Daily) => String(d.date || d.id || ""), rows = daily.filter(d => dayOf(d) >= w.from && dayOf(d) <= w.to);
  // A pre-order counts from the day it was placed, so only the sales of these days are here.
  const orders = webOf(paid).filter(o => { const d = orderDay(o.createdAt); return d >= w.from && d <= w.to && booksOn(o).includes(id); }), lines = soldLines(orders, books, {}).filter(l => String(l.id) === id);
  const of = (field: string) => (recordedSince(rows, field) ? num(sumMap(rows, field)[analyticsKey(id)]) : null);
  return {
    day: w.day, opened: of("bookViews"), bagged: of("bookAdds"), copies: lines.reduce((n, l) => n + l.units, 0), money: lines.reduce((n, l) => n + l.revenue, 0), orders,
    sent: recordedSince(rows, "bookDid") ? fromShop(didOf(rows, id)) : null, soldFrom: sentBy(orders.map(o => [orderSource(o), 1])),
  };
}

// ── Across the shop ─────────────────────────────────────────────────────────────────────────────────────────────
export interface Pair { key: string; a: { id: string; title: string }; b: { id: string; title: string }; orders: Order[] }
/** Two books that were bought in one order at least twice, over every web order. */
export function soldTogether(paid: Order[], books: Book[], limit = 8): Pair[] {
  const byId = new Map(books.map(b => [String(b.id), { id: String(b.id), title: String(b.title || "Book") }])), pairs = new Map<string, Pair>();
  webOf(paid).forEach(o => {
    const on = booksOn(o).filter(id => byId.has(id)).sort();
    on.forEach((x, i) => on.slice(i + 1).forEach(y => { const key = `${x}|${y}`, p = pairs.get(key) || { key, a: byId.get(x)!, b: byId.get(y)!, orders: [] }; p.orders.push(o); pairs.set(key, p); }));
  });
  return [...pairs.values()].filter(p => p.orders.length > 1).sort((a, b) => b.orders.length - a.orders.length || byName(a.a, b.a)).slice(0, limit);
}

/** What people look at or wait for and can't buy today. `views` are those while it couldn't be bought. */
export const wantedNow = (daily: Daily[], books: Book[], alerts: Array<Record<string, any>> | null, limit = 8): WantedRow[] => wantedButUnavailable(daily, books, alerts).filter(r => (r.state === "sold out" || r.state === "coming soon") && r.views + r.waiting > 0).slice(0, limit);
