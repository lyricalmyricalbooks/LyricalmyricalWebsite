// What the shop says about its visitors, in one place: the sentence, and the things worth doing with their rules. The
// admin's Visitors page and Today draw them, and the Monday email and the month report say the same words.
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
export const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-CA")} ${n === 1 ? one : more}`;
/** Whole dollars: cents say nothing here. */
export const dollars = (n: number) => `$${Math.round(n).toLocaleString("en-CA")}`;
const WORDS = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

// ── The period in a sentence ────────────────────────────────────────────────────────────────────────────────────
/** "people came by, 34 more than the 30 days before." after the big number. Nobody counted before: no comparison. */
export function cameWords(now: number, before: number | null, than: string): string {
  const who = now === 1 ? "person came by" : "people came by";
  if (!before) return `${who}.`;
  const diff = Math.abs(now - before).toLocaleString("en-CA");
  return now === before ? `${who}, the same as ${than}.` : `${who}, ${diff} ${now > before ? "more" : "fewer"} than ${than}.`;
}
/** "Nine bought." One order is one visit that bought. `none` is for days that are over. */
export const boughtWords = (orders: number, none = "Nobody bought yet.") => (orders === 0 ? none : `${WORDS[orders] || orders.toLocaleString("en-CA")} bought.`);

// ── Put off by delivery ─────────────────────────────────────────────────────────────────────────────────────────
const names = new Intl.DisplayNames(["en-CA"], { type: "region", fallback: "code" });
const ALSO: Record<string, string> = { usa: "United States", "united states of america": "United States", uk: "United Kingdom", turkey: "Türkiye", "turkiye": "Türkiye", "czech republic": "Czechia" };
/** One name for a country, however it was saved: a code ("IT", on orders sent to a courier), checkout's own name or Google's. */
export function countryName(written: unknown): string {
  const text = String(written ?? "").trim();
  if (!text || text === "(not set)") return "Not known";
  if (ALSO[text.toLowerCase()]) return ALSO[text.toLowerCase()];
  if (/^[A-Za-z]{2}$/.test(text)) { try { return names.of(text.toUpperCase()) || text; } catch { return text; } }
  return text;
}

export interface DeliveryRow { country: string; saw: number; paid: number; left: number }
/** A day count's `deliveryTo` ("Italy_seen", "Italy_pay") as one row a country, most lost first. */
export function deliveryRows(counts: Record<string, number>): DeliveryRow[] {
  const rows = new Map<string, DeliveryRow>();
  Object.entries(counts).forEach(([key, n]) => {
    const m = /^(.+)_(seen|pay)$/.exec(key);
    if (!m) return;
    const country = countryName(m[1]), row = rows.get(country) || { country, saw: 0, paid: 0, left: 0 };
    row[m[2] === "seen" ? "saw" : "paid"] += num(n);
    rows.set(country, row);
  });
  return [...rows.values()].filter(r => r.saw > 0).map(r => ({ ...r, left: Math.max(0, r.saw - r.paid) })).sort((a, b) => b.left - a.left || b.saw - a.saw || a.country.localeCompare(b.country));
}

// ── Book by book: opened, bagged, bought ────────────────────────────────────────────────────────────────────────
export type TitleFlagKind = "browsed" | "abandoned";
/** At most this many titles are flagged at once, so a flag stays worth reading. */
export const MAX_TITLE_FLAGS = 3;

/**
 * Flags measured against the shop's own rates instead of fixed ones (a quiet shop where every title is "rarely
 * bought" says nothing about one title). A title is flagged when its rate is below half the shop's:
 * - "browsed": 20+ views, nothing sold, added to the bag less than half as often as the shop's titles on average;
 * - "abandoned": 10+ bag adds, bought less than half as often per add as the shop's titles on average.
 * Only the `limit` titles with the most missed sales (expected at the shop's rate minus what happened) keep a flag.
 * Returns id → flag for flagged titles only.
 */
export function titleFlags(rows: Array<{ id: string; views: number | null; adds: number | null; units: number }>, limit = MAX_TITLE_FLAGS): Map<string, TitleFlagKind> {
  const withAdds = rows.filter(r => r.adds !== null);
  const viewed = withAdds.filter(r => r.views !== null && r.views > 0);
  const views = viewed.reduce((s, r) => s + (r.views as number), 0);
  const addRate = views > 0 ? viewed.reduce((s, r) => s + (r.adds as number), 0) / views : 0;
  const added = withAdds.filter(r => (r.adds as number) > 0);
  const adds = added.reduce((s, r) => s + (r.adds as number), 0);
  const buyRate = adds > 0 ? added.reduce((s, r) => s + Math.min(r.units, r.adds as number), 0) / adds : 0;
  const found: Array<{ id: string; flag: TitleFlagKind; missed: number }> = [];
  for (const r of withAdds) {
    const a = r.adds as number;
    if (addRate > 0 && r.views !== null && r.views >= 20 && r.units === 0 && a / r.views < addRate / 2) {
      found.push({ id: r.id, flag: "browsed", missed: r.views * addRate - a });
    } else if (buyRate > 0 && a >= 10 && r.units / a < buyRate / 2) {
      found.push({ id: r.id, flag: "abandoned", missed: a * buyRate - r.units });
    }
  }
  found.sort((x, y) => y.missed - x.missed);
  return new Map(found.slice(0, Math.max(0, limit)).map(f => [f.id, f.flag]));
}

// ── Worth doing ─────────────────────────────────────────────────────────────────────────────────────────────────
export type DoGo = { to: "book"; id: string } | { to: "steps"; device?: "mobile" } | { to: "source"; key: string } | { to: "settings" } | { to: "delivery" } | { to: "checkout" };
export interface WorthDoing { key: string; title: string; why: string; button: string; go: DoGo }
export interface WorthFacts {
  /** The count itself needs looking at. */
  trust?: { title: string; why: string } | null;
  declined: number; failed: number; delivery: DeliveryRow[];
  titles: Array<{ id: string; title: string; views: number | null; adds: number | null; units: number }>;
  /** The step where phones fall behind (Google's count only). */
  phones?: { step: number; from: number; to: number } | null;
  places?: Array<{ key: string; name: string; came: number; orders: number }>; webOrders?: number;
}
const PHONE_GAP = [["", "", ""], ["Few phones open a book", "came by on a phone", "opened a book"], ["Few phones put a book in the bag", "opened a book on a phone", "put one in the bag"],
  ["Few phones get to paying", "put a book in the bag on a phone", "started to pay"]];

/** At most three things, the surest loss first. Each needs enough people behind it to mean something. */
export function worthRows(i: WorthFacts, limit = 3): WorthDoing[] {
  const out: WorthDoing[] = [];
  if (i.trust) out.push({ key: "trust", ...i.trust, button: "Open settings", go: { to: "settings" } });
  if (i.declined + i.failed >= 3) out.push({ key: "checkout", title: "Some payments didn't go through", why: [i.declined && many(i.declined, "card was declined", "cards were declined"), i.failed && many(i.failed, "payment failed", "payments failed")].filter(Boolean).join(", ") + ".", button: "See what happened", go: { to: "checkout" } });
  const put = i.delivery.find(r => r.saw >= 5 && r.paid / r.saw < 0.4);
  if (put) out.push({ key: "delivery", title: `Delivery puts people off in ${put.country}`, why: `${many(put.saw, "person", "people")} saw the price, ${put.paid || "none"} went on to pay.`, button: "See delivery", go: { to: "delivery" } });
  const flagged = [...titleFlags(i.titles)].map(([id, flag]) => ({ flag, t: i.titles.find(x => x.id === id)! })), browsed = flagged.find(f => f.flag === "browsed"), bagged = flagged.find(f => f.flag === "abandoned");
  if (browsed) out.push({ key: "browsed", title: `${browsed.t.title} is opened, then left`, why: `Opened ${many(browsed.t.views || 0, "time")}, put in the bag ${browsed.t.adds ? many(browsed.t.adds, "time") : "never"}. Look at its price and first photo.`, button: "Open the book", go: { to: "book", id: browsed.t.id } });
  if (i.phones) out.push({ key: "phones", title: PHONE_GAP[i.phones.step][0], why: `${i.phones.from.toLocaleString("en-CA")} ${PHONE_GAP[i.phones.step][1]}, ${i.phones.to || "none"} ${PHONE_GAP[i.phones.step][2]}.`, button: "See the steps", go: { to: "steps", device: "mobile" } });
  if (bagged) out.push({ key: "abandoned", title: `${bagged.t.title} is left in the bag`, why: `Put in the bag ${many(bagged.t.adds || 0, "time")}, sold ${bagged.t.units || "none"}. Check its price with delivery.`, button: "Open the book", go: { to: "book", id: bagged.t.id } });
  const idle = i.places?.find(p => p.came >= 30 && !p.orders && !["direct", "unknown"].includes(p.key));
  if (idle && i.webOrders) out.push({ key: "source", title: `${idle.name}: many look, none buy`, why: `${many(idle.came, "person", "people")} came. See which page they land on first.`, button: "See where they land", go: { to: "source", key: idle.key } });
  return out.slice(0, limit);
}
