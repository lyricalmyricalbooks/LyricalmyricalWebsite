// Visitors › "Can I trust these?": the separate counts side by side (Google's visitors, the shop's own count, orders
// paid on the website, bookshop orders) and one verdict. The shop's own count is watched every hour by the server
// (functions/healthWatch.js "counting"); Google's is judged here from its own daily figures. Pure.
import { countingStopped } from "../../../shared/counting";
import type { Ga4Report } from "../googleAnalytics";
import type { HealthCheck } from "../connections";
import type { TrafficGap } from "./overviewSources";

/** The evening exact site names replaced the old rule that took any address holding "t.co" for Twitter. */
export const NAMES_RIGHT_SINCE = "2027-01-02";

export interface TrustInput {
  google: { status: "loading" | "off" | "error" | "connected"; visitors?: number; on?: (day: string) => number };
  /** The shop's own count, null while it loads. */
  shop: number | null;
  /** What could not be read, so a failure never looks like loading. */
  failed?: { shop?: boolean; orders?: boolean };
  orders: { web: number; bookshop: number } | null;
  /** The server's hourly check of the shop's own count. */
  counting?: HealthCheck | null;
  gap?: TrafficGap | null;
  startKey: string; endKey: string; today: string;
  /** The shop counter's visits by source in the period. */
  shopSources?: Record<string, number>;
}
export interface Trust {
  tone: "mint" | "amber" | "flat";
  chip: string;
  rows: Array<{ label: string; value: string }>;
  /** What to know, or do, in one line. */
  note: string | null;
  /** Whether the fix is in Settings › General › Visitors. */
  fix: boolean;
}

/** Google's people on a day, from its last eight weeks. Undefined when it didn't send them: a short period can't say a count has stopped. */
export function latelyOn(report?: Pick<Ga4Report, "lately"> | null): ((day: string) => number) | undefined {
  if (!report?.lately) return undefined;
  const days = new Map(report.lately.map(r => [r.date, Number(r.activeUsers) || 0]));
  return day => days.get(day.replace(/-/g, "")) || 0;
}

const dayWords = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString("en-CA", { day: "numeric", month: "long", timeZone: "UTC" });
const count = (n: number) => n.toLocaleString("en-CA");

export function trafficTrust(i: TrustInput): Trust {
  const g = i.google;
  const googleValue = g.status === "connected" ? count(g.visitors || 0) : g.status === "loading" ? "…" : g.status === "off" ? "Not connected" : "Couldn't be read";
  const waiting = (failed?: boolean) => failed ? "Couldn't be read" : "…";
  const rows = [
    { label: "Google counted", value: googleValue },
    { label: "The shop counted", value: i.shop === null ? waiting(i.failed?.shop) : count(i.shop) },
    { label: "Paid orders on the website", value: i.orders ? count(i.orders.web) : waiting(i.failed?.orders) },
    { label: "Bookshop orders, kept apart", value: i.orders ? count(i.orders.bookshop) : waiting(i.failed?.orders) },
  ];
  const say = (tone: Trust["tone"], chip: string, note: string | null = null, fix = false): Trust => ({ tone, chip, rows, note, fix });

  if (i.counting?.state === "problem") return say("amber", "The shop stopped counting", i.counting.detail || null, true);
  // Google can only be seen to stop while the period runs up to today.
  const stopped = g.status === "connected" && g.on && i.endKey >= i.today ? countingStopped(g.on, i.today) : null;
  if (stopped) return say("amber", "Google stopped counting", `Google has counted nobody since ${dayWords(stopped.lastDay)}.`, true);
  if (g.status === "connected" && (i.gap?.kind === "fallback" || i.gap?.mismatch)) {
    return say("amber", "Google is missing visitors", i.gap.mismatch ? "The Google number you connected belongs to another site." : "Google counted nobody here, so this page shows the shop's count.", true);
  }
  if (i.gap?.kind === "empty") return say("flat", "Nobody counted yet");
  if (i.shop === null && i.failed?.shop) return say("amber", "The shop's count didn't load", "Refresh to try again.");
  if (g.status === "loading" || i.shop === null) return say("flat", "Checking");
  if (g.status === "error") return say("amber", "Google didn't answer", "This page shows the shop's own count meanwhile.");
  // The shop's count has no page of its own for the past, so only it carries the old mix-up.
  const old = g.status === "off" && i.startKey < NAMES_RIGHT_SINCE && (i.shopSources?.twitter || 0) > 0
    ? `Before ${dayWords(NAMES_RIGHT_SINCE)}, ChatGPT and Pinterest visits were counted as X.` : null;
  return say("mint", g.status === "off" ? "The shop is counting" : "All counting", old);
}
