// Heads-ups: the three things worth hearing about the day they happen (visitors drop sharply, a post takes off,
// checkouts stop ending in sales). Worked out when the admin opens, from the shop's own daily count, which is never
// behind like Google's. Shown in the admin only, never emailed (owner's call). Each goes by itself when it stops being
// true. Pure.
import { addDays, isBookshopOrder, orderDay, type Order } from "./overviewInsights";
import { analyticsKey } from "../../lib/analyticsKeys";
import type { Daily } from "./overviewTraffic";
import { groupOfSource } from "./visitorsPage";

export interface HeadsUp { key: "drop" | "takeoff" | "checkout"; tone: "up" | "down"; /** For the "Needs you" line. */ short: string; title: string; why: string; button: string; to: "sources" | "links" | "buying" }

const num = (v: unknown) => Number(v) || 0;
const mean = (of: number[]) => of.reduce((a, b) => a + b, 0) / Math.max(1, of.length);

/** `today` is the count's own (UTC) day, `shopToday` the shop's; `daily` reaches at least five weeks back. */
export function headsUps(i: { daily: Daily[]; paid: Order[]; links: Array<{ name: string; campaign: string }>; today: string; shopToday: string }): HeadsUp[] {
  const on = new Map(i.daily.map(d => [String(d.date || d.id || "").slice(0, 10), d])), first = [...on.keys()].sort()[0], out: HeadsUp[] = [];
  const total = (end: string, days: number, pick: (d: Daily) => number) => Array.from({ length: days }, (_, n) => on.get(addDays(end, -n))).reduce((s, d) => s + (d ? pick(d) : 0), 0);
  const yesterday = addDays(i.today, -1), visits = (d: Daily) => num(d.visits);

  // The last three whole days beside the same weekdays of the four weeks before. None at all is a count that stopped:
  // the hourly health check says that.
  if (first && first <= addDays(yesterday, -30)) {
    const now = total(yesterday, 3, visits), usual = mean([7, 14, 21, 28].map(n => total(addDays(yesterday, -n), 3, visits)));
    if (now > 0 && usual >= 30 && now <= usual * 0.55 && (usual - now) / Math.sqrt(usual) >= 3) {
      const less = Math.round((1 - now / usual) * 100);
      out.push({ key: "drop", tone: "down", short: `Visits down ${less}%`, title: `Visits are down ${less}%`, why: `${now} in three days, usually about ${Math.round(usual)}.`, button: "See where from", to: "sources" });
    }
  }

  // Checkouts begun this week and none paid, when by now some would have been.
  const starts = (d: Daily) => num(d.funnel?.checkout_start), web = i.paid.filter(o => !isBookshopOrder(o)), sold = (from: string, to: string) => web.filter(o => { const k = orderDay(o.createdAt) || ""; return k >= from && k <= to; }).length;
  const begun = total(i.today, 7, starts), before = total(addDays(i.today, -7), 28, starts), rate = before ? Math.min(0.95, sold(addDays(i.shopToday, -34), addDays(i.shopToday, -7)) / before) : 0;
  if (begun >= 6 && before >= 10 && rate >= 0.1 && Math.pow(1 - rate, begun) <= 0.05 && sold(addDays(i.shopToday, -6), i.shopToday) === 0)
    out.push({ key: "checkout", tone: "down", short: "No checkout ended in a sale this week", title: "Checkouts stopped ending in sales", why: `${begun} begun this week, none paid. Try buying a book yourself.`, button: "See the checkout", to: "buying" });

  // A link, or a site, that brought far more than usual in two days. The link comes first: it names the post.
  const burst = (field: "links" | "sources", skip: (key: string) => boolean) => {
    const keys = new Set([i.today, yesterday].flatMap(k => Object.keys(on.get(k)?.[field] || {})));
    return [...keys].filter(k => !skip(k)).map(k => { const of = (d: Daily) => num(d[field]?.[k]), usual = total(addDays(i.today, -2), 28, of) / 14; return { k, now: total(i.today, 2, of), usual }; })
      .filter(r => r.now >= 12 && r.now >= r.usual * 3 && (r.now - r.usual) / Math.sqrt(Math.max(1, r.usual)) >= 3).sort((a, b) => b.now - a.now)[0];
  };
  const named = new Map(i.links.map(l => [analyticsKey(l.campaign), l.name])), link = burst("links", k => !named.has(k));
  const site = link ? undefined : burst("sources", k => ["direct", "google", "bing", "duckduckgo com", "newsletter", "email"].includes(k));
  const top = link || site;
  if (top) {
    const name = link ? named.get(link.k)! : groupOfSource(top.k).name, usual = Math.round(top.usual);
    out.push({ key: "takeoff", tone: "up", short: `${name} is taking off`, title: `${name} is taking off`, why: `${top.now} people in two days${usual ? `, usually about ${usual}` : ""}. Answer it while it's busy.`, button: link ? "See the link" : "See where from", to: link ? "links" : "sources" });
  }
  return out;
}
