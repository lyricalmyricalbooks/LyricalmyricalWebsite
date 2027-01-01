// Visitors (Overview › Visitors), the owner's concept of 1 January 2027: what the page says, worked out from figures the
// Overview already loads. Pure; OverviewVisitorsPage.tsx (computer) and phone/VisitorsNumbers.tsx draw it.
import { mediumOfSource, sourceName } from "../../../shared/visitSources";
import { correctedSource, sourceLabel } from "../../../shared/sourceWords";
import { cleanAcquisition } from "../../lib/visitSource";
import type { Ga4Report } from "../googleAnalytics";
import { deviceFromUserAgent } from "../orderAcquisition";
import { orderCameFrom } from "../orderSource";
import { countryName } from "./countryName";
import { isBookshopOrder, orderDay, refundedAmount, type Book, type Order } from "./overviewInsights";
import { isOpenCheckout, type SalesNote } from "./overviewNewLive";
import type { Range } from "./overviewRange";
import { titleFlags, TITLE_FLAG_WORDS, type TitleFlag } from "./overviewSignals";
import { recordedSince, sumMap, type Daily } from "./overviewTraffic";
import { pageLabel } from "./overviewVisitors";
import type { Trust } from "./trafficTrust";

const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const worth = (o: Order) => Math.max(0, num(o.total) - refundedAmount(o));
const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-CA")} ${n === 1 ? one : more}`;
/** Whole dollars: cents say nothing here. */
export const dollars = (n: number) => `$${Math.round(n).toLocaleString("en-CA")}`;
const WORDS = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

// ── The period in a sentence ────────────────────────────────────────────────────────────────────────────────────
/** "people came by, 34 more than the 30 days before." after the big number. */
export function cameWords(now: number, before: number, than: string): string {
  const who = now === 1 ? "person came by" : "people came by", diff = Math.abs(now - before).toLocaleString("en-CA");
  return now === before ? `${who}, the same as ${than}.` : `${who}, ${diff} ${now > before ? "more" : "fewer"} than ${than}.`;
}
/** "Nine bought." One order is one visit that bought. */
export const boughtWords = (orders: number) => (orders === 0 ? "Nobody bought yet." : `${WORDS[orders] || orders.toLocaleString("en-CA")} bought.`);

/** The notes that fall in each bar of the chart (a bar covers its first day up to the day before the next bar's). */
export function notesPerBar(starts: string[], endKey: string, notes: SalesNote[]): string[][] {
  return starts.map((from, i) => notes.filter(n => n.day >= from && (starts[i + 1] ? n.day < starts[i + 1] : n.day <= endKey)).map(n => n.text));
}

// ── Where they came from ────────────────────────────────────────────────────────────────────────────────────────
export type SourceTint = "mint" | "apricot" | "sky" | "lilac" | "track";
export interface SourcePlace {
  key: string; name: string; hint: string; tint: SourceTint;
  came: number; orders: Order[]; money: number;
  /** The sites inside a shared row (each bookshop or assistant by name), biggest first; empty for a single site. */
  inside: Array<{ name: string; came: number }>;
  /** First pages they saw. Null when Google Analytics didn't say. */
  pages: Array<{ label: string; people: number }> | null;
  /** People who first found the shop here, however they came back. Null when unknown. */
  foundFirst: number | null;
}

type Group = { key: string; name: string; hint: string; tint: SourceTint };
const SHARED: Record<"direct" | "ai" | "email" | "links" | "sites" | "unknown", Group> = {
  direct: { key: "direct", name: "Typed or saved", hint: "Typed the address or used a bookmark", tint: "sky" },
  ai: { key: "ai", name: "ChatGPT and other AI", hint: "Assistants that suggested the shop", tint: "lilac" },
  email: { key: "email", name: "Emails", hint: "Your newsletter, shop emails and links sent by email", tint: "lilac" },
  links: { key: "links", name: "Links you named", hint: "Links with a name you gave them", tint: "apricot" },
  sites: { key: "sites", name: "Other websites", hint: "Bookshops, press and artists who link to you", tint: "track" },
  unknown: { key: "unknown", name: "Not known", hint: "Nothing said where these came from", tint: "track" },
};

/** The row a source belongs to: a big site stands alone, the small ones share a row by kind. */
export function groupOfSource(written: unknown): Group {
  const name = sourceName(written);
  if (!name || name === "(not set)" || name === "(data not available)") return SHARED.unknown;
  if (name === "direct") return SHARED.direct;
  const kind = mediumOfSource(name), label = sourceLabel(name);
  if (kind === "ai") return SHARED.ai;
  if (kind === "email") return SHARED.email;
  if (kind === "organic") return { key: name, name: label, hint: "Searched for you, a book or a subject", tint: "mint" };
  if (name === "link_page") return { key: name, name: label, hint: "Tapped a card on your link page", tint: "apricot" };
  if (kind === "social") return { key: name, name: label, hint: "Posts, and the link in your bio", tint: "apricot" };
  return label.includes(".") ? SHARED.sites : SHARED.links;
}

/** What an order is credited to. "" when it never said. */
export const orderSource = (o: Order): string => orderCameFrom(o)?.source || (o.referralSource ? correctedSource(o.referralSource) : "");
const webOnly = (orders: Order[]) => orders.filter(o => !isBookshopOrder(o));

export interface SourcesInput { report?: Ga4Report | null; shopSources: Record<string, number>; orders: Order[]; books: Book[] | null }

/** Each place people came from, biggest first, with what it sold. Google's people when it is counting, else the shop's visits. */
export function sourcePlaces({ report, shopSources, orders, books }: SourcesInput): SourcePlace[] {
  const rows = new Map<string, SourcePlace & { sites: Map<string, number>; firsts: Map<string, number> }>();
  const at = (written: unknown) => {
    const g = groupOfSource(written);
    let row = rows.get(g.key);
    if (!row) rows.set(g.key, row = { ...g, came: 0, orders: [], money: 0, inside: [], pages: null, foundFirst: null, sites: new Map(), firsts: new Map() });
    return row;
  };
  const counted: Array<[unknown, number]> = report?.sources?.length
    ? report.sources.map((r: any) => [r.sessionSource, num(r.activeUsers ?? r.sessions)]) : Object.entries(shopSources);
  counted.forEach(([site, n]) => {
    if (n <= 0) return;
    const row = at(site), label = sourceLabel(site);
    row.came += n; row.sites.set(label, (row.sites.get(label) || 0) + n);
  });
  webOnly(orders).forEach(o => { const row = at(orderSource(o)); row.orders.push(o); row.money += worth(o); });
  report?.sourcePages?.forEach(r => {
    const row = rows.get(groupOfSource(r.sessionSource).key), path = String(r.landingPage || "");
    if (!row || !path || path === "(not set)" || num(r.activeUsers) <= 0) return;
    const label = pageLabel(path, books);
    row.firsts.set(label, (row.firsts.get(label) || 0) + num(r.activeUsers));
  });
  report?.firstSources?.forEach(r => { const row = rows.get(groupOfSource(r.firstUserSource).key); if (row) row.foundFirst = (row.foundFirst || 0) + num(r.activeUsers); });
  const ranked = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return [...rows.values()].map(({ sites, firsts, ...row }) => ({
    ...row,
    inside: sites.size > 1 ? ranked(sites).map(([name, came]) => ({ name, came })) : [],
    pages: report?.sourcePages ? ranked(firsts).map(([label, people]) => ({ label, people })) : null,
  })).sort((a, b) => b.came - a.came || b.money - a.money || a.name.localeCompare(b.name));
}

/** The first `show` pages, the rest added together. */
export function topPages(pages: Array<{ label: string; people: number }>, show = 5) {
  const rest = pages.slice(show).reduce((n, p) => n + p.people, 0);
  return rest > 0 ? [...pages.slice(0, show), { label: "Other pages", people: rest }] : pages;
}

/** The day the shop began to keep a shopper's first visit beside the last one (lib/visitSource.ts). */
export const FIRST_VISIT_SINCE = "2027-01-02";
export interface FirstAndLast { orders: number; rows: Array<{ key: string; name: string; found: number; closed: number }>; changed: Order[] }
/** What first brought each buyer, beside what brought them the day they bought. Null until an order can say. */
export function firstAndLast(orders: Order[]): FirstAndLast | null {
  const rows = new Map<string, { key: string; name: string; found: number; closed: number }>(), changed: Order[] = [];
  let counted = 0;
  const add = (source: string, what: "found" | "closed") => {
    const g = groupOfSource(source), row = rows.get(g.key) || { key: g.key, name: g.name, found: 0, closed: 0 };
    row[what] += 1; rows.set(g.key, row);
  };
  webOnly(orders).forEach(o => {
    const a = orderCameFrom(o);
    if (!a || orderDay(o.createdAt) < FIRST_VISIT_SINCE) return;
    counted += 1;
    add(a.firstSource || a.source, "found"); add(a.source, "closed");
    if (a.firstSource && groupOfSource(a.firstSource).key !== groupOfSource(a.source).key) changed.push(o);
  });
  if (!counted) return null;
  return { orders: counted, changed, rows: [...rows.values()].sort((a, b) => (b.found + b.closed) - (a.found + a.closed) || a.name.localeCompare(b.name)) };
}
/** "Instagram first, then Google" under an order in the list. */
export function firstThenLast(o: Order): string | undefined {
  const a = cleanAcquisition(o.acquisition);
  if (!a?.firstSource) return undefined;
  const first = groupOfSource(a.firstSource), last = groupOfSource(orderSource(o));
  return first.key === last.key ? undefined : `${first.name} first, then ${last.name}`;
}

// ── Five steps to a sale ────────────────────────────────────────────────────────────────────────────────────────
export type StepsFilter = { by: "all" } | { by: "device" | "source" | "country"; key: string };
export interface Step { key: string; name: string; n: number; /** Gone since the step before; null on the first. */ left: number | null; worst: boolean; orders?: Order[] }
const STEPS = [["session_start", "Came by"], ["view_item", "Opened a book"], ["add_to_cart", "Put one in the bag"], ["begin_checkout", "Started to pay"], ["purchase", "Bought"]] as const;
/** Fewer people than this at the step before says nothing about it. */
const MIN_STEP = 10;

export interface StepsInput {
  filter: StepsFilter; report?: Ga4Report | null; orders: Order[];
  visitors: number; funnel: { view: number; add_to_cart: number; checkout_start: number };
}
const DEVICE: Record<string, string> = { mobile: "Phone", desktop: "Computer", tablet: "Tablet" };
const orderCountry = (o: Order) => countryName(o.customer?.address?.country);

/** The steps for everyone, or for one device, source or country. Sales are always the shop's own paid orders. Null when Google didn't send that split. */
export function buyingSteps({ filter, report, orders, visitors, funnel }: StepsInput): Step[] | null {
  const web = webOnly(orders);
  let counts: number[], bought = web;
  if (filter.by === "all") {
    // Google's own totals count every opening of a book, so the people on each kind of device are added up instead.
    const people = (event: string) => report!.deviceSteps!.reduce((n, r) => n + (r.eventName === event ? num(r.activeUsers) : 0), 0);
    counts = report?.deviceSteps?.length ? [visitors, people("view_item"), people("add_to_cart"), people("begin_checkout")] : [visitors, funnel.view, funnel.add_to_cart, funnel.checkout_start];
  }
  else {
    const rows: Array<[string, string, number]> | undefined = filter.by === "device" ? report?.deviceSteps?.map(r => [String(r.deviceCategory).toLowerCase(), r.eventName, num(r.activeUsers)])
      : filter.by === "source" ? report?.sourceSteps?.map(r => [groupOfSource(r.sessionSource).key, r.eventName, num(r.activeUsers)])
      : report?.countrySteps?.map(r => [countryName(r.country), r.eventName, num(r.activeUsers)]);
    if (!rows) return null;
    counts = STEPS.slice(0, 4).map(([event]) => rows.reduce((n, [key, name, people]) => n + (key === filter.key && name === event ? people : 0), 0));
    bought = web.filter(o => filter.by === "device" ? deviceFromUserAgent(o.metadata?.userAgent).split(" ·")[0] === DEVICE[filter.key]
      : filter.by === "source" ? groupOfSource(orderSource(o)).key === filter.key : orderCountry(o) === filter.key);
  }
  const all = [...counts, bought.length];
  let worst = -1, most = 0;
  all.forEach((n, i) => { const was = all[i - 1]; if (i && was >= MIN_STEP && (was - n) / was > most) { most = (was - n) / was; worst = i; } });
  return STEPS.map(([key, name], i) => ({ key, name, n: all[i], left: i ? Math.max(0, all[i - 1] - all[i]) : null, worst: i === worst, ...(i === 4 ? { orders: bought } : {}) }));
}

/** What the steps can be split by: only what Google sent, biggest first. */
export function stepChoices(report: Ga4Report | null | undefined, limit = 12): { devices: boolean; sources: Array<[string, string]>; countries: string[] } {
  const ranked = <T,>(rows: T[] | null | undefined, name: (r: T) => string, people: (r: T) => number) => {
    const m = new Map<string, number>();
    (rows || []).forEach(r => { const k = name(r); if (k) m.set(k, (m.get(k) || 0) + people(r)); });
    return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([k]) => k);
  };
  const came = <T extends { eventName: string; activeUsers: number }>(rows?: T[] | null) => rows?.filter(r => r.eventName === "session_start" && num(r.activeUsers) > 0);
  const names = new Map((report?.sourceSteps || []).map(r => { const g = groupOfSource(r.sessionSource); return [g.key, g.name]; }));
  return {
    devices: !!report?.deviceSteps?.length,
    sources: ranked(came(report?.sourceSteps), r => groupOfSource(r.sessionSource).key, r => num(r.activeUsers)).map(k => [k, names.get(k) || k]),
    countries: ranked(came(report?.countrySteps), r => countryName(r.country), r => num(r.activeUsers)).filter(c => c !== "Not known"),
  };
}

// ── Checkout trouble ────────────────────────────────────────────────────────────────────────────────────────────
export interface CheckoutTrouble {
  /** False when checkout was never counted: say so, never a zero. */
  recorded: boolean;
  missing: number; declined: number; failed: number;
  /** Checkouts started and never paid, one for each shopper, newest first; those who came back and paid are left out. */
  unpaid: Order[]; atStake: number;
}
const email = (o: Order) => String(o.customer?.email || "").trim().toLowerCase();
const time = (v: unknown) => Date.parse(String((v as any)?.toDate?.()?.toISOString?.() ?? v ?? "")) || 0;
/** A checkout this fresh may still be paying. */
const STILL_PAYING = 30 * 60_000;

export function checkoutTrouble(daily: Daily[], dailyAll: Daily[], allOrders: Order[], range: Pick<Range, "startKey" | "endKey">, now = Date.now()): CheckoutTrouble {
  const steps = sumMap(daily, "checkout"), lastPaid = new Map<string, number>(), seen = new Set<string>();
  // Paid and later refunded is still a shopper who came back and paid.
  allOrders.forEach(o => { const who = o.paymentStatus === "paid" || o.paymentStatus === "refunded" ? email(o) : ""; if (who) lastPaid.set(who, Math.max(lastPaid.get(who) || 0, time(o.paidAt || o.createdAt))); });
  const unpaid = webOnly(allOrders).filter(o => {
    const day = orderDay(o.createdAt);
    return isOpenCheckout(o) && day >= range.startKey && day <= range.endKey && now - time(o.createdAt) > STILL_PAYING;
  }).sort((a, b) => time(b.createdAt) - time(a.createdAt)).filter(o => {
    const who = email(o);
    if (!who) return true;
    if (seen.has(who) || (lastPaid.get(who) || 0) >= time(o.createdAt)) return false;
    seen.add(who);
    return true;
  });
  return {
    recorded: recordedSince(dailyAll, "checkout") !== null,
    missing: num(steps.fields), declined: num(steps.declined), failed: num(steps.failed),
    unpaid, atStake: unpaid.reduce((n, o) => n + num(o.total), 0),
  };
}

// ── Put off by delivery ─────────────────────────────────────────────────────────────────────────────────────────
export interface DeliveryRow { country: string; saw: number; paid: number; left: number }
/** Who saw the delivery price and went no further, by country. Null until the shop has counted any (from 2 January 2027). */
export function deliveryPutOff(daily: Daily[], dailyAll: Daily[]): DeliveryRow[] | null {
  if (!recordedSince(dailyAll, "deliveryTo")) return null;
  const rows = new Map<string, DeliveryRow>();
  Object.entries(sumMap(daily, "deliveryTo")).forEach(([key, n]) => {
    const m = /^(.+)_(seen|pay)$/.exec(key);
    if (!m) return;
    const country = countryName(m[1]), row = rows.get(country) || { country, saw: 0, paid: 0, left: 0 };
    row[m[2] === "seen" ? "saw" : "paid"] += n;
    rows.set(country, row);
  });
  return [...rows.values()].filter(r => r.saw > 0).map(r => ({ ...r, left: Math.max(0, r.saw - r.paid) })).sort((a, b) => b.left - a.left || b.saw - a.saw || a.country.localeCompare(b.country));
}

// ── Books people open ───────────────────────────────────────────────────────────────────────────────────────────
export interface OpenedBook { id: string; title: string; opened: number; bagged: number | null; sold: number; flag: TitleFlag; badge: string | null }
export function openedBooks(titles: Array<{ id: string; title: string; views: number | null; adds: number | null; units: number }>, limit = 6): OpenedBook[] {
  const flags = titleFlags(titles);
  return titles.filter(t => (t.views || 0) > 0).sort((a, b) => (b.views || 0) - (a.views || 0) || a.title.localeCompare(b.title)).slice(0, limit)
    .map(t => { const flag = flags.get(t.id) || null; return { id: t.id, title: t.title, opened: t.views || 0, bagged: t.adds, sold: t.units, flag, badge: flag ? TITLE_FLAG_WORDS[flag].badge : null }; });
}

// ── Worth doing ─────────────────────────────────────────────────────────────────────────────────────────────────
export type DoGo = { to: "book"; id: string } | { to: "steps"; device?: "mobile" } | { to: "source"; key: string } | { to: "settings" } | { to: "delivery" } | { to: "checkout" };
export interface WorthDoing { key: string; title: string; why: string; button: string; go: DoGo }
export interface WorthInput {
  trust: Trust; places: SourcePlace[]; trouble: CheckoutTrouble | null; delivery: DeliveryRow[] | null; report?: Ga4Report | null; orders: Order[];
  titles: Array<{ id: string; title: string; views: number | null; adds: number | null; units: number }>;
}
const PHONE_GAP = [["", ""], ["Few phones open a book", "came by on a phone", "opened a book"], ["Few phones put a book in the bag", "opened a book on a phone", "put one in the bag"],
  ["Few phones get to paying", "put a book in the bag on a phone", "started to pay"]].map(w => w as string[]);

/** At most three things, the surest loss first. Each needs enough people behind it to mean something. */
export function worthDoing(i: WorthInput, limit = 3): WorthDoing[] {
  const out: WorthDoing[] = [];
  if (i.trust.tone === "amber" && i.trust.fix) out.push({ key: "trust", title: i.trust.chip, why: i.trust.note || "The numbers below may be short.", button: "Open settings", go: { to: "settings" } });
  const t = i.trouble;
  if (t && t.declined + t.failed >= 3) out.push({ key: "checkout", title: "Some payments didn't go through", why: [t.declined && many(t.declined, "card was declined", "cards were declined"), t.failed && many(t.failed, "payment failed", "payments failed")].filter(Boolean).join(", ") + ".", button: "See what happened", go: { to: "checkout" } });
  const put = i.delivery?.find(r => r.saw >= 5 && r.paid / r.saw < 0.4);
  if (put) out.push({ key: "delivery", title: `Delivery puts people off in ${put.country}`, why: `${many(put.saw, "person", "people")} saw the price, ${put.paid || "none"} went on to pay.`, button: "See delivery", go: { to: "delivery" } });
  const flags = titleFlags(i.titles), flagged = [...flags].map(([id, flag]) => ({ flag, t: i.titles.find(x => x.id === id)! }));
  const browsed = flagged.find(f => f.flag === "browsed"), bagged = flagged.find(f => f.flag === "abandoned");
  if (browsed) out.push({ key: "browsed", title: `${browsed.t.title} is opened, then left`, why: `Opened ${many(browsed.t.views || 0, "time")}, put in the bag ${browsed.t.adds ? many(browsed.t.adds, "time") : "never"}. Look at its price and first photo.`, button: "Open the book", go: { to: "book", id: browsed.t.id } });
  const gap = phoneGap(i.report);
  if (gap) out.push({ key: "phones", title: PHONE_GAP[gap.step][0], why: `${gap.from.toLocaleString("en-CA")} ${PHONE_GAP[gap.step][1]}, ${gap.to || "none"} ${PHONE_GAP[gap.step][2]}.`, button: "See the steps", go: { to: "steps", device: "mobile" } });
  if (bagged) out.push({ key: "abandoned", title: `${bagged.t.title} is left in the bag`, why: `Put in the bag ${many(bagged.t.adds || 0, "time")}, sold ${bagged.t.units || "none"}. Check its price with delivery.`, button: "Open the book", go: { to: "book", id: bagged.t.id } });
  const idle = i.places.find(p => p.came >= 30 && !p.orders.length && !["direct", "unknown"].includes(p.key));
  if (idle && webOnly(i.orders).length) out.push({ key: "source", title: `${idle.name}: many look, none buy`, why: `${many(idle.came, "person", "people")} came. See which page they land on first.`, button: "See where they land", go: { to: "source", key: idle.key } });
  return out.slice(0, limit);
}

/** The step where phones fall furthest behind computers: at least 10 people on each, and phones at under two thirds of the rate. */
function phoneGap(report?: Ga4Report | null): { step: number; from: number; to: number } | null {
  const count = (device: string, event: string) => (report?.deviceSteps || []).reduce((n, r) => n + (String(r.deviceCategory).toLowerCase() === device && r.eventName === event ? num(r.activeUsers) : 0), 0);
  let best: { step: number; from: number; to: number; missed: number } | null = null;
  for (let step = 1; step < 4; step++) {
    const [from, to, wideFrom, wideTo] = [count("mobile", STEPS[step - 1][0]), count("mobile", STEPS[step][0]), count("desktop", STEPS[step - 1][0]), count("desktop", STEPS[step][0])];
    if (from < MIN_STEP || wideFrom < MIN_STEP || to / from >= (wideTo / wideFrom) * (2 / 3)) continue;
    const missed = (wideTo / wideFrom - to / from);
    if (!best || missed > best.missed) best = { step, from, to, missed };
  }
  return best;
}
