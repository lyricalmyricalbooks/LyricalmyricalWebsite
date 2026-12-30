// Promote › SEO (30 December 2026): what the page works out from Google's figures, the shop's books, pages and orders.
// Pure. "Climb higher on Google" keeps its own rules (overview/searchClimb.ts), which also name every page.
import { canonicalUrl } from "../../lib/canonicalUrl";
import { cleanAcquisition } from "../../lib/visitSource";
import { isOwnOrder } from "../../lib/ownerDevice";
import { addDays, shopDayKey } from "../../lib/shopDay";
import { artistDirectory } from "../../features/site/artistPages.mjs";
import { bookInCategory, categoryNames, normalizeCategories } from "../../features/site/categoryMembership.mjs";
import { collectionSlug } from "../../features/site/collectionPath";
import { isLiveBook } from "../../features/site/liveBook";
import { resolveProductRoutes } from "../../features/site/productRoutes";
import { findRedirect, normalizePath, type Redirect } from "../../features/site/redirects";
import { auditBookSeo, auditPageSeo, type SeoFault } from "../seoAudit";
import { otherCanonical, type Inspection } from "../googleIndex";
import type { Ga4Range, Ga4Report, PageVisits, SearchConsoleAnswer, SearchDay } from "../googleAnalytics";
import { isRealPaidOrder, orderDay, refundedAmount, type Order } from "../overview/overviewInsights";
import { missingPages } from "../overview/overviewVisitorEvents";
import type { TrendPoint } from "../overview/overviewPages";
import { pageFinder, type ClimbOpen, type ClimbShop, type Found } from "../overview/searchClimb";
import { SPAN, type WordsChange } from "./seoWords";

type Report = NonNullable<SearchConsoleAnswer["report"]>;
export const SITE = "https://lyricalmyricalbooks.com";
/** Google finishes counting a day two to three days later. */
export const LAG = 3;

// ── The period ───────────────────────────────────────────────────────────────────────────────────────────────────
export const PERIODS = [
  { days: 7, label: "Last 7 days", before: "The 7 days before" },
  { days: 28, label: "Last 28 days", before: "The 28 days before" },
  { days: 91, label: "Last 3 months", before: "The 3 months before" },
  { days: 182, label: "Last 6 months", before: "The 6 months before" },
] as const;
export function seoRange(days: number, now = Date.now(), lag = LAG): Ga4Range {
  const end = addDays(shopDayKey(now), -lag);
  return { startDate: addDays(end, 1 - days), endDate: end, prevStartDate: addDays(end, 1 - days * 2), prevEndDate: addDays(end, -days) };
}

const dayName = new Intl.DateTimeFormat("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });
export const dayWords = (key: string) => dayName.format(new Date(`${key}T12:00:00Z`));

export type Figure = "opened" | "seen" | "rate";
type Pins = { at: number; text: string }[];
/** The chart: a point for each day, or for each week once the period is longer than a month. A day Google leaves out had
 *  nobody; "of 100 who saw it" has no value then. */
export function figurePoints(days: SearchDay[], range: Ga4Range, figure: Figure, changes: WordsChange[] = []): { points: TrendPoint[]; pins: Pins } {
  const by = new Map(days.map(d => [d.day, d])), length = Math.round((Date.parse(range.endDate) - Date.parse(range.startDate)) / 864e5) + 1;
  const span = length > 31 ? 7 : 1, count = Math.floor(length / span);
  const first = days.reduce((a, d) => (d.day < a ? d.day : a), "9999");
  const value = (last: string) => {
    let clicks = 0, seen = 0;
    for (let i = 0; i < span; i++) { const d = by.get(addDays(last, -i)); clicks += d?.clicks || 0; seen += d?.impressions || 0; }
    return figure === "opened" ? clicks : figure === "seen" ? seen : seen ? (clicks / seen) * 100 : null;
  };
  const name = (last: string) => (span === 1 ? dayWords(last) : `${dayWords(addDays(last, 1 - span))} to ${dayWords(last)}`);
  const ends = Array.from({ length: count }, (_, i) => addDays(range.endDate, -(count - 1 - i) * span));
  // Before the first day Google ever counted there is nothing to compare with, not a zero.
  const points = ends.map((end): TrendPoint => { const was = addDays(end, -length); return { label: name(end), prevLabel: name(was), cur: value(end), prev: was < first ? null : value(was), days: span }; });
  const pinned = new Map<number, string[]>();
  for (const c of changes) {
    const at = ends.findIndex(end => c.day <= end && c.day > addDays(end, -span));
    if (at >= 0) pinned.set(at, [...(pinned.get(at) || []), c.name]);
  }
  return { points, pins: [...pinned].sort((a, b) => a[0] - b[0]).map(([at, names]) => ({ at, text: names.length === 1 ? `New words: ${names[0]}` : `New words on ${names.length} pages` })) };
}

// ── The pages ────────────────────────────────────────────────────────────────────────────────────────────────────
type Fix = { /** The row's words. */ says: string; button: string; tab: "seo" | "details" | "media"; /** What Google shows is at fault. */ words?: true };
const FIXES: Record<SeoFault | "press" | "rare", Fix> = {
  press: { says: "Its Google words start with a press credit", button: "Fix words", tab: "seo", words: true },
  rare: { says: "Often seen on Google, seldom opened", button: "Fix words", tab: "seo", words: true },
  noTitle: { says: "It has no title for Google", button: "Add a title", tab: "seo", words: true },
  shortTitle: { says: "Its Google title is very short", button: "Fix words", tab: "seo", words: true },
  longTitle: { says: "Its Google title is too long, so the end is cut off", button: "Fix words", tab: "seo", words: true },
  shortDescription: { says: "Its Google description is very short", button: "Fix words", tab: "seo", words: true },
  longDescription: { says: "Its Google description is too long, so the end is cut off", button: "Fix words", tab: "seo", words: true },
  thin: { says: "It says very little about itself", button: "Write more", tab: "details" },
  noCover: { says: "It has no cover photo", button: "Add a photo", tab: "media" },
  photoWords: { says: "Some of its photos have no description", button: "Describe photos", tab: "media" },
  isbn: { says: "No ISBN, so Google Shopping may skip it", button: "Add ISBN", tab: "details" },
  artistLink: { says: "No link to the artist’s own website", button: "Add a link", tab: "seo" },
};
export type SeoRow = {
  key: string; name: string; kind: Found["page"]["kind"]; book?: any; url: string; found: Found;
  /** Null while Google isn't connected. */ seen: number | null; opened: number | null;
  fixes: Fix[]; open: ClimbOpen;
};

/** Every page the shop asks Google to list, as the site map does (scripts/sitemapData.mjs). */
export function shopAddresses({ books, pages, design }: ClimbShop, now = new Date().toISOString()): string[] {
  const live = resolveProductRoutes(books.filter(b => isLiveBook(b, now))) as any[], categories = normalizeCategories(Array.isArray(design?.categories) ? design.categories : []);
  const hidden = (c: any) => c?.showInNav === false || categories.some((p: any) => p?.id && p.id === c?.parentId && p.showInNav === false);
  const at = (path: string, slug: string) => `${SITE}/${path}/${encodeURIComponent(slug)}`;
  return [...new Set([`${SITE}/`,
    ...live.filter(b => b.seoNoindex !== true && b.productType !== "giftCard").map(b => at("books", b.slug)),
    ...categories.filter((c: any) => !hidden(c) && live.some(b => bookInCategory(b, c, categories))).map((c: any) => at("collections", collectionSlug(categoryNames(c)[0]))),
    ...[...artistDirectory(live).values()].map((a: any) => at("artists", a.slug)),
    ...pages.filter(p => p?.status === "published" && p.slug && p.seoNoindex !== true).map(p => at("page", p.slug))])];
}

const MIN_SEEN = 30, HARDLY = 0.02, PAGE_TWO = 20;
/** Every page with Google's figures and what it lacks: the ones to fix first, the most missed visits before the rest. */
export function seoRows(shop: ClimbShop, report: Pick<Report, "pages"> | null, changes: WordsChange[] = [], now = Date.now()): SeoRow[] {
  const find = pageFinder(shop, new URL(SITE).host), counted = new Map<string, { seen: number; opened: number; places: number }>();
  for (const r of report?.pages || []) {
    const key = find(r.key)?.page.key, had = key && (counted.get(key) || { seen: 0, opened: 0, places: 0 });
    if (key && had) counted.set(key, { seen: had.seen + r.impressions, opened: had.opened + r.clicks, places: had.places + r.position * r.impressions });
  }
  const today = shopDayKey(now), resting = new Set(changes.filter(c => addDays(c.day, SPAN + LAG) >= today).map(c => c.key));
  const rows = shopAddresses(shop, new Date(now).toISOString()).flatMap((url): SeoRow[] => {
    const found = find(url);
    if (!found) return [];
    const { page } = found, n = counted.get(page.key), faults: (keyof typeof FIXES)[] = [];
    if (/^press\s*:/i.test(found.description)) faults.push("press");
    // New words need about four weeks before Google's figures are about them.
    if (n && page.kind !== "artist" && !resting.has(page.key) && n.seen >= MIN_SEEN && n.opened / n.seen < HARDLY && n.places / n.seen <= PAGE_TWO) faults.push("rare");
    if (page.kind === "book") faults.push(...auditBookSeo(page.book).codes);
    if (page.kind === "page") { const saved = shop.pages.find(p => `page:${p.slug}` === page.key); if (saved) faults.push(...auditPageSeo(saved).codes); }
    const fixes = faults.map(f => FIXES[f]), to = found.open("words");
    return [{ key: page.key, name: page.name, kind: page.kind, book: page.book, url, found, seen: report ? n?.seen || 0 : null, opened: report ? n?.opened || 0 : null, fixes, open: "bookId" in to && fixes[0] ? { ...to, tab: fixes[0].tab } : to }];
  });
  const rank = (r: SeoRow) => (r.fixes[0]?.words ? 2 : r.fixes.length ? 1 : 0), missed = (r: SeoRow) => (r.seen || 0) - (r.opened || 0);
  return rows.sort((a, b) => rank(b) - rank(a) || (rank(a) ? missed(b) - missed(a) : (b.seen || 0) - (a.seen || 0)) || Number(b.kind === "home") - Number(a.kind === "home") || a.name.localeCompare(b.name));
}

/** The one thing to do next, in a sentence. */
export function whyNext(row: SeoRow): string {
  const fix = row.fixes[0], count = row.seen ? `Seen ${row.seen.toLocaleString()} ${row.seen === 1 ? "time" : "times"} on Google, opened ${(row.opened || 0).toLocaleString()}. ` : "";
  if (fix === FIXES.press) return `${count}Google’s words for it start with a press credit, not the book.`;
  if (fix === FIXES.rare) return `${count}People see it and pass it by. A clearer title and description help.`;
  return `${count}${fix.says}.`;
}
/** The press credit at the start of a description, to mark in the preview; "" without one. */
export function pressLead(row: SeoRow): string {
  const text = row.found.description, head = text.match(/^press\s*:\s*/i)?.[0];
  if (!head) return "";
  // The credit runs up to where the book's own name begins.
  const book = text.indexOf(row.name, head.length);
  return book > head.length && book < 90 ? text.slice(0, book).trimEnd() : head.trimEnd();
}

// ── Can Google find you? ─────────────────────────────────────────────────────────────────────────────────────────
/** Google's reason for leaving a page out, in plain words. */
export function whyLeftOut(result: Inspection): string {
  const said = (result.coverageState || "").toLowerCase();
  if (/duplicate|alternate/.test(said)) return "Google thinks it’s the same as another page";
  if (/crawled/.test(said)) return "Google has read it but not listed it yet";
  if (/discovered/.test(said)) return "Google knows about it but hasn’t visited yet";
  if (/noindex/.test(said)) return "It asked not to be shown when Google last looked";
  if (!said || /unknown/.test(said)) return "Google hasn’t come across it yet";
  return "Google couldn’t open it when it last looked";
}
export type OnGoogle = { on: number; of: number; out: { row: SeoRow; why: string }[] };
/** Which pages Google lists; pages it couldn't be asked about are left out of the count. */
export function onGoogle(rows: SeoRow[], results: Inspection[]): OnGoogle {
  const by = new Map(results.map(r => [r.url, r])), out: OnGoogle["out"] = [];
  let on = 0;
  for (const row of rows) {
    const r = by.get(row.url);
    if (!r || r.error || r.verdict === "UNKNOWN") continue;
    const other = otherCanonical(r);
    if (r.verdict === "PASS" || r.verdict === "PARTIAL" || (other && rows.some(x => x.key === row.key && x.url === other))) on += 1;
    else out.push({ row, why: whyLeftOut(r) });
  }
  return { on, of: on + out.length, out };
}
/** Pages no menu, page or book leads to. Books always have the shop itself. */
export const unlinked = (rows: SeoRow[]) => rows.filter(r => r.kind === "page" && r.found.linked === false);

export type LostAddress = { path: string; times: number; /** The page it most likely meant. */ to?: string };
const pathOf = (url: string) => decodeURI(new URL(url).pathname);
const parts = (path: string) => path.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 2 && !["books", "book", "shop", "page", "pages", "product", "products", "the", "and"].includes(w));
/** Old addresses people opened that show "page not found", without the ones already sent on. Once is as likely a slip. */
export function lostAddresses(report: Ga4Report | undefined, rows: SeoRow[], redirects: Redirect[], hosts: string[]): LostAddress[] | null {
  if (!report || !Array.isArray(report.notFound)) return null;
  const pages = rows.map(r => ({ path: pathOf(r.url), words: parts(pathOf(r.url)) })), live = new Set(pages.map(p => p.path.toLowerCase()));
  return (missingPages(report, rows.flatMap(r => (r.kind === "book" ? [r.book] : [])), hosts)?.pages || [])
    .filter(p => p.count >= 2 && !live.has(normalizePath(p.path).toLowerCase()) && !findRedirect(redirects, p.path) && !p.path.startsWith("/admin"))
    .map(p => {
      const words = parts(p.path), best = pages.map(page => ({ page, hits: page.words.filter(w => words.includes(w)).length })).sort((a, b) => b.hits - a.hits)[0];
      return { path: p.path, times: p.count, ...(best?.hits ? { to: best.page.path } : {}) };
    });
}

// ── Sales from Google ────────────────────────────────────────────────────────────────────────────────────────────
export type GoogleSales = { /** False until any order says where its visit came from. */ recorded: boolean; sold: number; orders: number; before: number; pages: { key: string; name: string; row?: SeoRow; orders: number; sold: number }[] };
/** Paid orders whose visit began on Google's own results (an ad is paid for, so it isn't counted), by the page they began on. */
export function googleSales(orders: Order[], rows: SeoRow[], shop: ClimbShop, range: Ga4Range): GoogleSales {
  const find = pageFinder(shop, new URL(SITE).host), byKey = new Map(rows.map(r => [r.key, r])), pages = new Map<string, GoogleSales["pages"][number]>();
  const out: GoogleSales = { recorded: false, sold: 0, orders: 0, before: 0, pages: [] };
  for (const order of orders) {
    const from = cleanAcquisition((order as any).acquisition);
    if (from) out.recorded = true;
    if (!from || !/\bgoogle\b/i.test(from.source) || from.medium !== "organic" || !isRealPaidOrder(order) || isOwnOrder(order)) continue;
    const day = orderDay(order.createdAt), worth = Math.max(0, (Number(order.total) || 0) - refundedAmount(order));
    if (day >= range.prevStartDate && day <= range.prevEndDate) out.before += worth;
    if (day < range.startDate || day > range.endDate) continue;
    let key = "";
    try { key = find(canonicalUrl(new URL(from.landingPage || "/", SITE).href))?.page.key || ""; } catch { /* not an address */ }
    const row = byKey.get(key), at = pages.get(row ? key : "") || { key: row ? key : "", name: row?.name || "Other pages", row, orders: 0, sold: 0 };
    at.orders += 1; at.sold += worth; out.orders += 1; out.sold += worth;
    pages.set(at.key, at);
  }
  out.pages = [...pages.values()].sort((a, b) => Number(!a.key) - Number(!b.key) || b.sold - a.sold || b.orders - a.orders);
  return out;
}

// ── Did your changes help? ───────────────────────────────────────────────────────────────────────────────────────
export type ChangeResult = WordsChange & { /** Missing until four weeks have passed and Google has counted them. */ visits?: { before: number; after: number }; /** Days still to wait. */ wait: number };
/** From when Google has to be asked, for every change that is ready; null when none is. */
export function visitsFrom(changes: WordsChange[], now = Date.now()): string | null {
  const today = shopDayKey(now), ready = changes.filter(c => addDays(c.day, SPAN + LAG) <= today).map(c => c.day).sort();
  return ready.length ? addDays(ready[0], -SPAN) : null;
}
/** Four weeks of visits from Google before each change and after it. The day itself counts for neither. */
export function changeResults(changes: WordsChange[], visits: PageVisits[] | null, shop: ClimbShop, now = Date.now()): ChangeResult[] {
  const today = shopDayKey(now), find = pageFinder(shop, new URL(SITE).host), keys = new Map<string, string>();
  const keyOf = (url: string) => { if (!keys.has(url)) keys.set(url, find(url)?.page.key || ""); return keys.get(url); };
  return changes.map((c): ChangeResult => {
    const wait = Math.round((Date.parse(addDays(c.day, SPAN + LAG)) - Date.parse(today)) / 864e5);
    if (wait > 0 || !visits) return { ...c, wait: Math.max(0, wait) };
    const own = visits.filter(v => keyOf(v.page) === c.key), sum = (from: string, to: string) => own.reduce((n, v) => (v.day >= from && v.day <= to ? n + v.clicks : n), 0);
    return { ...c, wait: 0, visits: { before: sum(addDays(c.day, -SPAN), addDays(c.day, -1)), after: sum(addDays(c.day, 1), addDays(c.day, SPAN)) } };
  }).sort((a, b) => Number(!a.visits) - Number(!b.visits) || b.day.localeCompare(a.day));
}
