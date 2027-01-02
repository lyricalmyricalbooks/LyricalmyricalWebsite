// Visitors › Changes: each change on the shop (the diary functions/shopDiary.js keeps by itself) with the days before it
// beside the days after, and a plain verdict. Pure; useShopChanges.ts reads, OverviewChangesTab.tsx (computer) and
// phone/VisitorsChanges.tsx draw it.
import { saleWindowOpen } from "../../../shared/promotions";
import { analyticsKey } from "../../lib/analyticsKeys";
import { addDays, type Book } from "./overviewInsights";
import { daysBetween } from "./overviewRange";
import { recordedSince, sumMap, type Daily } from "./overviewTraffic";

export type ChangeKind = "price" | "photo" | "title" | "delivery" | "order";
type Values = Record<string, string | number | null>;
export interface DiaryEntry { id: string; kind: ChangeKind; name: string; bookId: string | null; was: Values; now: Values; labels: Record<string, string>; day: string }
export type VerdictKind = "better" | "worse" | "same" | "few" | "early" | "uncounted";
export interface ChangeBox { label: string; before: number; after: number }
export interface ChangeRow { id: string; name: string; what: string; day: string; verdict: { kind: VerdictKind; say: string }; boxes: ChangeBox[]; note: string | null; bookId: string | null }

/** Days on each side of a change. */
export const SIDE = 14;
const KINDS = new Set<string>(["price", "photo", "title", "delivery", "order"]);
const SAY: Record<VerdictKind, string> = { better: "Looks better", worse: "Looks worse", same: "No real change", few: "Too few to say", early: "Too early to say", uncounted: "Not counted back then" };
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const isObject = (v: unknown): v is Record<string, any> => !!v && typeof v === "object" && !Array.isArray(v);
export const priceWords = (v: unknown) => (v === null || v === undefined ? "none" : `$${num(v).toLocaleString("en-CA", { minimumFractionDigits: num(v) % 1 ? 2 : 0, maximumFractionDigits: 2 })}`);

/** What the diary holds, with anything unreadable, or put back the same day, left out. */
export function cleanDiary(rows: unknown): DiaryEntry[] {
  return (Array.isArray(rows) ? rows : []).filter(r => isObject(r) && KINDS.has(r.kind) && /^\d{4}-\d{2}-\d{2}$/.test(String(r.day)) && r.name)
    .map((r: any) => ({ id: String(r.id), kind: r.kind, name: String(r.name), bookId: r.bookId ? String(r.bookId) : null, was: isObject(r.was) ? r.was : {}, now: isObject(r.now) ? r.now : {}, labels: isObject(r.labels) ? r.labels : {}, day: String(r.day) }))
    .map(r => { const moved = (v: Values) => Object.fromEntries(Object.entries(v).filter(([k]) => (r.was[k] ?? null) !== (r.now[k] ?? null))); return { ...r, was: moved(r.was), now: moved(r.now), back: r.kind !== "order" && Object.keys(r.now).length > 0 && !Object.keys(moved(r.now)).length }; })
    .filter(r => !r.back).map(({ back: _, ...r }) => r);
}

/** A dated sale starts and ends with nobody saving the book, so those two days are read from its dates. */
export function saleDays(books: Book[], diary: DiaryEntry[], today: string): DiaryEntry[] {
  const noted = new Set(diary.filter(d => d.kind === "price").map(d => `${d.bookId}:${d.day}`));
  return books.flatMap((b: any): DiaryEntry[] => {
    // Only what shoppers could see: never a draft, an archived book or a test one.
    if (b?.status !== "published" || b.isTest === true || !b.isOnSale || !(num(b.salePrice) > 0) || (Array.isArray(b.variants) && b.variants.length)) return [];
    const full = num(b.retailPrice), sale = num(b.salePrice), start = String(b.saleStartsAt || "").slice(0, 10), end = String(b.saleEndsAt || "").slice(0, 10);
    const one = (day: string, was: number, now: number): DiaryEntry[] => (/^\d{4}-\d{2}-\d{2}$/.test(day) && day <= today && !noted.has(`${b.id}:${day}`) ? [{ id: `sale:${b.id}:${day}`, kind: "price", name: String(b.title || "Untitled"), bookId: String(b.id), was: { book: was }, now: { book: now }, labels: {}, day }] : []);
    return [...one(start, full, sale), ...(end && !saleWindowOpen(b, new Date(`${today}T17:00:00Z`)) ? one(addDays(end, 1), sale, full) : [])];
  });
}

/** What changed, in a few words: "Price, $42 to $38". */
export function changeWords(e: Pick<DiaryEntry, "kind" | "was" | "now" | "labels">): string {
  const keys = Object.keys(e.now), words = (k: string, v: unknown) => (k.endsWith("_percent") ? `${num(v)}%` : priceWords(v)), move = (k: string) => `${words(k, e.was[k])} to ${words(k, e.now[k])}`;
  if (e.kind === "price") return keys.length === 1 ? `${keys[0] === "book" ? "Price" : e.labels[keys[0]] || "Price"}, ${move(keys[0])}` : `Prices of ${keys.length} editions`;
  if (e.kind === "delivery") return keys.length === 1 ? `${e.labels[keys[0]] || "Delivery"}, ${move(keys[0])}` : `${keys.length} delivery prices`;
  if (e.kind === "photo") return "first" in e.now ? "New first photo" : "New photos";
  return e.kind === "title" ? `Title, was “${e.was.title ?? ""}”` : "New order of books";
}

/** Whether `after` is more than chance beside `before`, when `share` of everything fell after. */
export function judge(before: number, after: number, share = 0.5): VerdictKind {
  const n = before + after, p = Math.min(0.8, Math.max(0.2, share));
  if (n < 8) return "few";
  const z = (after - n * p) / Math.sqrt(n * p * (1 - p));
  return z >= 1.64 ? "better" : z <= -1.64 ? "worse" : "same";
}

/** The days a list of changes needs from the shop's own count: 14 before the first to 14 after the last. */
export function changeWindow(entries: Array<Pick<DiaryEntry, "day">>, today: string): { from: string; to: string } | null {
  const days = entries.map(e => e.day).sort();
  if (!days.length) return null;
  const last = addDays(days[days.length - 1], SIDE);
  return { from: addDays(days[0], -SIDE), to: last < today ? last : today };
}

const within = (daily: Daily[], from: string, to: string) => daily.filter(d => { const k = String(d.date || d.id || "").slice(0, 10); return k >= from && k <= to; });
const sumAll = (rows: Daily[], field: string) => Object.values(sumMap(rows, field)).reduce((a, b) => a + num(b), 0);
const sumIn = (rows: Daily[], field: string, key: string) => rows.reduce((n, d) => n + num(d?.[field]?.[key]), 0);

/**
 * Each change, newest first. `daily` holds the days round them, `today` is the count's own (UTC) day. The day of the
 * change itself belongs to neither side, and a change still young is set beside as many days as it has had.
 */
export function changeRows(i: { entries: DiaryEntry[]; daily: Daily[]; today: string; firstDay: string | null }): ChangeRow[] {
  const since = { bookViews: recordedSince(i.daily, "bookViews"), bookAdds: recordedSince(i.daily, "bookAdds"), checkout: recordedSince(i.daily, "checkout") };
  return [...i.entries].sort((a, b) => b.day.localeCompare(a.day) || a.name.localeCompare(b.name)).map(e => {
    const n = Math.max(0, Math.min(SIDE, daysBetween(e.day, i.today) - 1)), start = addDays(e.day, -(n || SIDE));
    const before = within(i.daily, start, addDays(e.day, -1)), after = n ? within(i.daily, addDays(e.day, 1), addDays(e.day, n)) : [], sides = [before, after];
    const key = e.bookId ? analyticsKey(e.bookId) : "";
    const of = (pick: (rows: Daily[]) => number) => sides.map(pick) as [number, number];
    const box = (label: string, pick: (rows: Daily[]) => number): ChangeBox => { const [a, b] = of(pick); return { label, before: a, after: b }; };
    // What the change should move, what came before that step, and how the rest of the shop did in the same days.
    const [first, second, rest] = e.bookId
      ? [box("Opened", r => sumIn(r, "bookViews", key)), box("Put in the bag", r => sumIn(r, "bookAdds", key)), of(r => sumAll(r, "bookViews") - sumIn(r, "bookViews", key))]
      : e.kind === "delivery"
        ? [box("Saw the delivery price", r => sumIn(r, "checkout", "delivery")), box("Went on to pay", r => sumIn(r, "checkout", "pay")), of(r => sumIn(r, "checkout", "delivery"))]
        : [box("Opened a book", r => sumIn(r, "funnel", "view")), box("Put in the bag", r => sumIn(r, "funnel", "add_to_cart")), of(r => r.reduce((s, d) => s + num(d.visits), 0))];
    const share = rest[0] + rest[1] >= 20 ? rest[1] / (rest[0] + rest[1]) : 0.5;
    // A book nobody opened, or put in a bag, is a real nothing, as long as the shop was counting those at all: the
    // steps of the whole shop are the older count, and say when a newer one is empty only because it hadn't begun.
    const kept = (field: keyof typeof since) => sumAll(before, field) > 0 || (since[field] !== null && since[field]! <= start), none = (step: string) => sumIn(before, "funnel", step) === 0;
    const counted = !!i.firstDay && i.firstDay <= start && (e.bookId ? kept("bookViews") && (kept("bookAdds") || none("add_to_cart")) : e.kind !== "delivery" || kept("checkout") || none("checkout_start"));
    const kind: VerdictKind = !counted ? "uncounted" : n < SIDE ? "early" : judge(second.before, second.after, share);
    const near = i.entries.filter(o => o.id !== e.id && Math.abs(daysBetween(e.day, o.day)) <= SIDE && (e.bookId ? o.bookId === e.bookId : o.kind === e.kind)).sort((a, b) => a.day.localeCompare(b.day))[0];
    // Two figures far apart and "no real change" need the reason said: the rest of the shop moved the same way.
    const alone = judge(second.before, second.after), rode = kind === "same" && (alone === "better" || alone === "worse") ? `The whole shop was ${alone === "better" ? "busier" : "quieter"} too.` : "";
    const note = [rode, n < SIDE && counted ? (n ? `Day ${n} of ${SIDE}, beside the ${n === 1 ? "day" : `${n} days`} before.` : "The days after start tomorrow.") : "", near ? `Also changed close by: ${changeWords(near).replace(/^\w/, c => c.toLowerCase())}.` : ""].filter(Boolean).join(" ") || null;
    return { id: e.id, name: e.name, what: changeWords(e), day: e.day, verdict: { kind, say: SAY[kind] }, boxes: counted ? [first, second] : [], note, bookId: e.bookId };
  });
}
