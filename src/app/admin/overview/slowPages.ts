// Visitors › Buying › "Slow pages that lose people": how many first pages came up slowly, and whether those people left
// more than the ones it came up quickly for. The shop counts one entry a visit in the day's `pageSpeed`
// (lib/pageSpeed.ts): "<page>:<g|o|p>:<left|on>". Pure.
import { analyticsKey } from "../../lib/analyticsKeys";
import { HOME_KEY } from "../../lib/pageSpeed";
import type { Book } from "./overviewInsights";
import { recordedSince, sumMap, type Daily } from "./overviewTraffic";
import { pageLabel } from "./overviewVisitors";

export interface SlowPage { key: string; label: string; visits: number; /** Percentages. */ slow: number; slowLeft: number; quickLeft: number | null }
const pct = (n: number, of: number) => Math.round((n / of) * 100);

/** Null until the shop has counted it. Worst first: the most people lost to a slow page. */
export function slowPages(daily: Daily[], books: Book[] | null): SlowPage[] | null {
  if (!recordedSince(daily, "pageSpeed")) return null;
  const pages = new Map<string, { slow: number; slowLeft: number; quick: number; quickLeft: number }>();
  for (const [key, n] of Object.entries(sumMap(daily, "pageSpeed"))) {
    const m = /^(.+):([gop]):(left|on)$/.exec(key);
    if (!m) continue;
    const row = pages.get(m[1]) || { slow: 0, slowLeft: 0, quick: 0, quickLeft: 0 }, kind = m[2] === "g" ? "quick" : "slow";
    row[kind] += n; if (m[3] === "left") row[`${kind}Left`] += n;
    pages.set(m[1], row);
  }
  const title = new Map((books || []).map((b: any) => [analyticsKey(`/books/${b.slug || b.id}`), String(b.title || "Untitled")]));
  const label = (key: string) => title.get(key) || (key === HOME_KEY ? "Home" : pageLabel(`/${key.replace(" ", "/")}`, books));
  return [...pages].map(([key, r]) => ({ key, r, lost: r.slowLeft - (r.quick ? (r.quickLeft / r.quick) * r.slow : r.slowLeft) }))
    // Ten visits and five slow ones before it is called anything, and ten points more people lost than when it is quick.
    .filter(({ r }) => r.slow + r.quick >= 10 && r.slow >= 5 && r.quick >= 3 && r.slowLeft / r.slow - r.quickLeft / r.quick >= 0.1)
    .sort((a, b) => b.lost - a.lost).slice(0, 6)
    .map(({ key, r }) => ({ key, label: label(key), visits: r.slow + r.quick, slow: pct(r.slow, r.slow + r.quick), slowLeft: pct(r.slowLeft, r.slow), quickLeft: pct(r.quickLeft, r.quick) }));
}
