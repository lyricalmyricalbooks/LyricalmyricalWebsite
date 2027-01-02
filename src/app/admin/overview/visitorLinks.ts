// Visitors › Links: links the owner makes for one post, poster or newsletter, and what each one brought. Pure;
// visitorLinksStore.ts keeps the list, OverviewLinks.tsx (computer) and phone/VisitorsLinks.tsx draw it.
import { sourceName } from "../../../shared/visitSources";
import { correctedSource, sourceLabel } from "../../../shared/sourceWords";
import { releaseDateOf } from "../../../shared/preorder";
import { analyticsKey } from "../../lib/analyticsKeys";
import type { Ga4Report } from "../googleAnalytics";
import { orderCameFrom } from "../orderSource";
import { addDays, isBookshopOrder, orderDay, refundedAmount, type Book, type Order } from "./overviewInsights";
import type { SalesNote } from "./overviewNewLive";
import { recordedSince, sumMap, type Daily } from "./overviewTraffic";
import { groupOfSource, orderSource } from "./visitorsPage";
import { pageLabel } from "./overviewVisitors";

/** One place to a line: what the owner calls it, then how a visit from it is named and how it came. */
export const LINK_PLACES = [
  { id: "story", name: "Instagram story", source: "instagram", medium: "social" },
  { id: "post", name: "Instagram post", source: "instagram", medium: "social" },
  { id: "bio", name: "Instagram bio", source: "instagram", medium: "social" },
  { id: "newsletter", name: "Newsletter", source: "newsletter", medium: "email" },
  { id: "email", name: "An email", source: "email", medium: "email" },
  { id: "facebook", name: "Facebook", source: "facebook", medium: "social" },
  { id: "tiktok", name: "TikTok", source: "tiktok", medium: "social" },
  { id: "pinterest", name: "Pinterest", source: "pinterest", medium: "social" },
  { id: "youtube", name: "YouTube", source: "youtube", medium: "social" },
  { id: "ad", name: "A paid ad", source: "ad", medium: "cpc" },
  { id: "print", name: "A card or poster", source: "print", medium: "print" },
  { id: "fair", name: "A fair or event", source: "event", medium: "event" },
  { id: "press", name: "Press or a blog", source: "press", medium: "referral" },
  { id: "friend", name: "An artist or bookshop", source: "partner", medium: "referral" },
] as const;
export type LinkPlaceId = (typeof LINK_PLACES)[number]["id"];
export const placeOf = (id: string) => LINK_PLACES.find(p => p.id === id) || LINK_PLACES[0];

export interface VisitorLink {
  id: string; name: string; place: LinkPlaceId;
  /** The page it opens, as a path on the shop. */
  path: string;
  /** The name a visit carries (`utm_campaign`): never changes, or its past visits would be lost. */
  campaign: string;
  /** The day it was made, or the day it went out. */
  day: string;
  /** Shown on the visitors chart. */
  mark: boolean;
  /** What the ad, print or table cost, in dollars. */
  cost: number | null;
}
export const MAX_LINKS = 300;
export const MAX_LINK_NAME = 60;
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const tidyName = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_LINK_NAME);

export interface SavedLinks { links: VisitorLink[]; /** The visit names of deleted links, never given out again. */ gone: string[] }
const MAX_GONE = 1500;
export const cleanGone = (raw: unknown): string[] => [...new Set((Array.isArray(raw) ? raw : []).map(r => String(r?.gone || "")).filter(g => /^[a-z0-9-]{1,40}$/.test(g)))].slice(0, MAX_GONE);
/** Keeps only well-formed links, newest first. */
export function cleanLinks(raw: unknown): VisitorLink[] {
  if (!Array.isArray(raw)) return [];
  const ids = new Set<string>(), campaigns = new Set<string>(), out: VisitorLink[] = [];
  for (const r of raw) {
    const id = String(r?.id || "").slice(0, 40), name = tidyName(r?.name), campaign = String(r?.campaign || "").slice(0, 40), path = String(r?.path || ""), day = String(r?.day || "");
    if (!id || !name || !/^[a-z0-9-]+$/.test(campaign) || !path.startsWith("/") || path.startsWith("//") || !DAY_KEY.test(day) || ids.has(id) || campaigns.has(campaign)) continue;
    ids.add(id); campaigns.add(campaign);
    const cost = r.cost === null || r.cost === undefined || r.cost === "" ? null : num(r.cost);
    out.push({ id, name, place: placeOf(String(r.place)).id, path: path.slice(0, 300), campaign, day, mark: r.mark === true, cost: cost !== null && cost >= 0 ? cost : null });
  }
  return out.sort((a, b) => b.day.localeCompare(a.day) || a.name.localeCompare(b.name)).slice(0, MAX_LINKS);
}

/** The shop's own emails tag themselves; their names read as words, and no link may take one. */
const EMAILS: Record<string, string> = { back_in_stock: "Back in stock", bag_reminder: "Bag reminder", review_request: "Review request", launch: "Launch email", welcome: "Welcome email" };
/** "Low Tide story, January" → "low-tide-story-january", with a number when it is taken. */
export function campaignFor(name: string, taken: Iterable<string>): string {
  const used = new Set([...Object.keys(EMAILS), ...taken]), base = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 34).replace(/-+$/, "") || "link";
  for (let i = 1; ; i++) { const campaign = i === 1 ? base : `${base}-${i}`; if (!used.has(campaign)) return campaign; }
}
export function linkAddress(link: Pick<VisitorLink, "path" | "place" | "campaign">, site: string): string {
  const u = new URL(link.path, site), place = placeOf(link.place);
  u.searchParams.set("utm_source", place.source);
  u.searchParams.set("utm_medium", place.medium);
  u.searchParams.set("utm_campaign", link.campaign);
  return u.toString();
}
/** A name to start from: "Low Tide, Instagram story, January". */
export const suggestedName = (page: string, place: string, day: string) => tidyName(`${page}, ${place.replace(/^An? /, "").toLowerCase().replace("instagram", "Instagram").replace("facebook", "Facebook").replace("tiktok", "TikTok").replace("pinterest", "Pinterest").replace("youtube", "YouTube")}, ${new Date(`${day}T12:00:00Z`).toLocaleDateString("en-CA", { month: "long", timeZone: "UTC" })}`);

// ── What each one brought ───────────────────────────────────────────────────────────────────────────────────────
export interface LinkRow {
  key: string; name: string; at: string; tint: string;
  /** Null when its visits were never counted (the shop began on FIRST_LINK_DAY, and Google isn't connected). */
  came: number | null; orders: Order[]; money: number;
  link: VisitorLink | null;
}
const worth = (o: Order) => Math.max(0, num(o.total) - refundedAmount(o));
const keyOf = (campaign: unknown) => analyticsKey(String(campaign ?? "").toLowerCase());
const ofCampaign = (orders: Order[]) => {
  const m = new Map<string, Order[]>();
  orders.forEach(o => { if (isBookshopOrder(o)) return; const k = keyOf(orderCameFrom(o)?.campaign); if (k) m.set(k, [...(m.get(k) || []), o]); });
  return m;
};

/** Every name a visit or an order has ever carried: a deleted link's name is not free again, or the next one would inherit its past. */
export const takenNames = (saved: SavedLinks, dailyAll: Daily[], paid: Order[]): string[] => [...saved.links.map(l => l.campaign), ...saved.gone, ...Object.keys(sumMap(dailyAll, "links")), ...paid.map(o => keyOf(orderCameFrom(o)?.campaign)).filter(Boolean)];

/** Every link the owner made, and every other tagged link that brought someone in these days; most visitors first. */
export function linkRows(i: { links: VisitorLink[]; daily: Daily[]; dailyAll: Daily[]; report?: Ga4Report | null; orders: Order[]; /** The first day shown. */ from: string }): LinkRow[] {
  const shop = new Map(Object.entries(sumMap(i.daily, "links")).map(([k, n]) => [keyOf(k), n])), google = new Map<string, { n: number; source: string }>();
  (i.report?.campaigns || []).forEach((r: any) => {
    const name = String(r.sessionCampaignName || "");
    if (!name || /^\(.*\)$/.test(name)) return;
    const k = keyOf(name), was = google.get(k);
    google.set(k, { n: (was?.n || 0) + num(r.sessions), source: was?.source || String(r.sessionSource || "") });
  });
  // A none is only said for days that were all counted.
  const since = recordedSince(i.dailyAll, "links"), counted = !!i.report?.campaigns || (since !== null && since <= i.from), orders = ofCampaign(i.orders), mine = new Map(i.links.map(l => [l.campaign, l]));
  const keys = new Set([...mine.keys(), ...shop.keys(), ...google.keys(), ...orders.keys()].filter(Boolean));
  return [...keys].map((key): LinkRow => {
    const link = mine.get(key) || null, bought = orders.get(key) || [], source = link ? placeOf(link.place).source : google.get(key)?.source || (bought[0] ? orderSource(bought[0]) : "");
    const ours = Object.hasOwn(EMAILS, key) ? EMAILS[key] : null, group = groupOfSource(link || source ? source : ours ? "shop_email" : "");
    return {
      key, link, name: link?.name || ours || key.replace(/[_-]+/g, " ").replace(/^./, c => c.toUpperCase()), at: link ? placeOf(link.place).name : ours ? "Your shop's emails" : source ? sourceLabel(correctedSource(sourceName(source))) : "",
      tint: group.tint,
      // Google answers a day late and the shop at once, so the larger of the two is the nearer one.
      came: Math.max(shop.get(key) || 0, google.get(key)?.n || 0) || (counted ? 0 : null),
      orders: bought, money: bought.reduce((n, o) => n + worth(o), 0),
    };
  }).sort((a, b) => (b.came || 0) - (a.came || 0) || b.money - a.money || a.name.localeCompare(b.name));
}

/** What a link has brought since it was made, for "it cost $40, it brought $104". */
export function linkEver(link: Pick<VisitorLink, "campaign">, paid: Order[]): { orders: Order[]; money: number } {
  const orders = ofCampaign(paid).get(link.campaign) || [];
  return { orders, money: orders.reduce((n, o) => n + worth(o), 0) };
}

/** What was typed as a cost: dollars, null for nothing, undefined when it can't be read. */
export function costOf(typed: string): number | null | undefined {
  const t = typed.replace(/[$,\s]/g, "");
  return !t ? null : /^\d{1,6}(\.\d{1,2})?$/.test(t) ? Number(t) : undefined;
}

/** What is wrong with the day a link went out, if anything. */
export const dayProblem = (day: string, today: string): string | undefined => (!DAY_KEY.test(day) || day < "2020-01-01" ? "Choose a full date." : day > today ? "Choose today or an earlier day." : undefined);
/** Said when a link was copied and its save failed. */
export const NOT_KEPT = "Copied, but not saved. Press Copy link again before you post it.";

// ── A post's report: the week before against the week after ─────────────────────────────────────────────────────
export interface PostReport {
  /** Whole days compared on each side: 7, or fewer while the week after is still running. 0 on the day itself. */
  days: number; from: string; to: string; beforeFrom: string;
  came: [number, number] | null; bought: [number, number]; money: [number, number];
  /** Books whose sales or openings moved most, biggest gain first. */
  books: Array<{ id: string; title: string; sold: [number, number]; opened: [number, number] | null }>;
}
/** The days a report needs, so they can be read before it is worked out. */
export function postWindow(day: string, today: string): { days: number; from: string; to: string; beforeFrom: string } {
  const gone = Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${day}T12:00:00Z`)) / 86_400_000), days = Math.max(0, Math.min(7, gone));
  return { days, from: day, to: addDays(day, Math.max(0, days - 1)), beforeFrom: addDays(day, -Math.max(1, days)) };
}
/** `firstDay`: the first day the shop counted visits. A week that began before it has no visits to compare. */
export function postReport(day: string, today: string, daily: Daily[], paid: Order[], books: Book[] | null, firstDay: string | null): PostReport {
  const w = postWindow(day, today), between = (d: string, a: string, b: string) => d >= a && d <= b, dayOf = (d: Daily) => String((d as any).date || (d as any).id || "");
  const after = daily.filter(d => between(dayOf(d), w.from, w.to)), before = daily.filter(d => between(dayOf(d), w.beforeFrom, addDays(w.from, -1)));
  const web = paid.filter(o => !isBookshopOrder(o)), oAfter = web.filter(o => between(orderDay(o.createdAt), w.from, w.to)), oBefore = web.filter(o => between(orderDay(o.createdAt), w.beforeFrom, addDays(w.from, -1)));
  const visits = (rows: Daily[]) => rows.reduce((n, d) => n + num((d as any).visits), 0);
  const sold = (rows: Order[]) => { const m = new Map<string, number>(); rows.forEach(o => (o.items || []).forEach((x: any) => { const id = String(x.bookId || x.id || ""); if (id) m.set(id, (m.get(id) || 0) + num(x.quantity)); })); return m; };
  const sNow = sold(oAfter), sWas = sold(oBefore), views = recordedSince(before, "bookViews") !== null, vNow = sumMap(after, "bookViews"), vWas = sumMap(before, "bookViews");
  const title = new Map((books || []).map(b => [String(b.id), String(b.title || "Book")]));
  const moved = [...new Set([...sNow.keys(), ...Object.keys(vNow)])].filter(id => title.has(id)).map(id => ({
    id, title: title.get(id)!, sold: [sWas.get(id) || 0, sNow.get(id) || 0] as [number, number], opened: views ? [num(vWas[id]), num(vNow[id])] as [number, number] : null,
  })).filter(b => b.sold[1] > b.sold[0] || (b.opened && b.opened[1] > b.opened[0]))
    .sort((a, b) => (b.sold[1] - b.sold[0]) - (a.sold[1] - a.sold[0]) || ((b.opened?.[1] || 0) - (b.opened?.[0] || 0)) - ((a.opened?.[1] || 0) - (a.opened?.[0] || 0)) || a.title.localeCompare(b.title)).slice(0, 5);
  return { ...w, came: firstDay && firstDay <= w.beforeFrom ? [visits(before), visits(after)] : null, bought: [oBefore.length, oAfter.length], money: [oBefore.reduce((n, o) => n + worth(o), 0), oAfter.reduce((n, o) => n + worth(o), 0)], books: w.days ? moved : [] };
}

// ── Marks on the chart ──────────────────────────────────────────────────────────────────────────────────────────
/** What the shop already knows happened on a day: a marked link, a book's release, a discount's first day. Beside the owner's own notes. */
export function autoMarks(i: { links: VisitorLink[]; books: Book[] | null; discounts: any[] | null }): SalesNote[] {
  const live = (b: any) => !b?.status || ["published", "active", "live"].includes(String(b.status).toLowerCase());
  return [
    ...i.links.filter(l => l.mark).map(l => ({ id: `link-${l.id}`, day: l.day, text: l.name })),
    ...(i.books || []).filter((b: any) => live(b) && releaseDateOf(b)).map((b: any) => ({ id: `book-${b.id}`, day: releaseDateOf(b), text: `${b.title || "A book"} came out` })),
    ...(i.discounts || []).filter(d => d?.isActive !== false && DAY_KEY.test(orderDay(d?.startDate || ""))).map(d => ({ id: `code-${d.id}`, day: orderDay(d.startDate), text: `${d.code || "A discount"} started` })),
  ];
}

/** The marks inside the shown days, newest first. */
export const marksIn = (marks: SalesNote[], from: string, to: string) => marks.filter(m => m.day >= from && m.day <= to).sort((a, b) => b.day.localeCompare(a.day) || a.text.localeCompare(b.text));

// ── Sites that link to you ──────────────────────────────────────────────────────────────────────────────────────
export interface SiteRow { site: string; came: number; orders: Order[]; money: number; page: string | null; isNew: boolean }
/** Fewer earlier days than this can't say that a site is new. */
const NEW_NEEDS = 28;
/** Other websites sending readers, most first. New: nobody had come from it in the days before these, when there are four weeks of them. */
export function siteRows(i: { report?: Ga4Report | null; shopSources: Record<string, number>; dailyBefore: Daily[]; orders: Order[]; books: Book[] | null }): SiteRow[] {
  // The shop keeps "printedmatter.gallery" without its full stop, so one site is matched by that shorter form, and called by the full one when an order or Google has it.
  const rows = new Map<string, SiteRow & { first: number }>(), idOf = (s: unknown) => analyticsKey(sourceName(s)), full = new Map<string, string>();
  [...(i.report?.sources || []).map((r: any) => r.sessionSource), ...i.orders.map(orderSource)].forEach(s => { if (groupOfSource(s).key === "sites" && sourceName(s).includes(".")) full.set(idOf(s), sourceLabel(s)); });
  const isSite = (s: unknown) => full.has(idOf(s)) || groupOfSource(s).key === "sites";
  const at = (written: unknown) => { const id = idOf(written); let r = rows.get(id); if (!r) rows.set(id, r = { site: full.get(id) || sourceLabel(written), came: 0, orders: [], money: 0, page: null, isNew: false, first: 0 }); return r; };
  const counted: Array<[unknown, number]> = i.report?.sources?.length ? i.report.sources.map((r: any) => [r.sessionSource, num(r.activeUsers ?? r.sessions)]) : Object.entries(i.shopSources);
  counted.forEach(([s, n]) => { if (n > 0 && isSite(s)) at(s).came += n; });
  i.orders.forEach(o => { const s = orderSource(o); if (isBookshopOrder(o) || !isSite(s)) return; const r = at(s); r.orders.push(o); r.money += worth(o); });
  i.report?.sourcePages?.forEach(p => {
    const r = isSite(p.sessionSource) ? rows.get(idOf(p.sessionSource)) : undefined, n = num(p.activeUsers);
    if (r && p.landingPage && p.landingPage !== "(not set)" && n > r.first) { r.first = n; r.page = pageLabel(p.landingPage, i.books); }
  });
  const known = i.dailyBefore.filter(d => Object.keys((d as any).sources || {}).length).length >= NEW_NEEDS, before = new Set(Object.keys(sumMap(i.dailyBefore, "sources")).map(idOf));
  return [...rows].map(([id, { first: _first, ...r }]) => ({ ...r, isNew: known && !before.has(id) })).sort((a, b) => b.came - a.came || b.money - a.money || a.site.localeCompare(b.site));
}
