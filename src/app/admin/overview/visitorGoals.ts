// Visitors › Your goals: what the owner hopes for each calendar month (sales, visits, newsletter sign-ups), how far the
// month is, and where it will likely land. Pure; visitorGoalsStore.ts keeps the three numbers.
import { addDays, orderDay, refundedAmount, type Order } from "./overviewInsights";
import type { Daily } from "./overviewTraffic";
import type { SourceTint } from "./visitorsPage";

export type GoalKey = "sales" | "visits" | "signups";
export type Goals = Record<GoalKey, number | null>;
export const NO_GOALS: Goals = { sales: null, visits: null, signups: null };
export const GOALS: Array<{ key: GoalKey; name: string; tint: SourceTint; money?: boolean }> = [
  { key: "sales", name: "Sales", tint: "mint", money: true }, { key: "visits", name: "Visits", tint: "sky" }, { key: "signups", name: "Newsletter sign-ups", tint: "lilac" },
];
export interface GoalRow { key: GoalKey; name: string; tint: SourceTint; money: boolean; now: number; goal: number | null; /** 0 to 1. */ part: number; land: { low: number; high: number } | null }

const net = (o: Order) => Math.max(0, (Number(o.total) || 0) - refundedAmount(o));
const HISTORY = 56;
const MIN_DAYS_WITH = 8;
/** A goal typed by the owner: a whole number above zero, null for none, undefined when it can't be read. */
export function goalOf(typed: unknown): number | null | undefined {
  const s = String(typed ?? "").replace(/[$,\s]/g, "");
  if (!s) return null;
  const n = Math.round(Number(s));
  return Number.isFinite(n) && n > 0 && n <= 10_000_000 ? n : undefined;
}
export const cleanGoals = (raw: any): Goals => ({ sales: goalOf(raw?.sales) ?? null, visits: goalOf(raw?.visits) ?? null, signups: goalOf(raw?.signups) ?? null });

/**
 * Where the month will likely end, as a range it lands in about four times out of five: what is in, plus the usual day
 * of the last eight weeks for each day left. Null on the last day, or when too few days had anything to go by.
 */
export function landing(days: number[], soFar: number, left: number, step: number): { low: number; high: number } | null {
  if (left <= 0 || days.length < 28 || days.filter(n => n > 0).length < MIN_DAYS_WITH) return null;
  const mean = days.reduce((a, b) => a + b, 0) / days.length, spread = 1.28 * Math.sqrt((left * days.reduce((a, b) => a + (b - mean) ** 2, 0)) / (days.length - 1));
  const low = Math.max(soFar, Math.floor((soFar + left * mean - spread) / step) * step), high = Math.ceil((soFar + left * mean + spread) / step) * step;
  return high > low ? { low, high } : null;
}
/** Round numbers that suit the size: $5 steps for a small month, $100 for a big one. */
const stepFor = (size: number) => (size < 100 ? 1 : size < 500 ? 5 : size < 2000 ? 10 : size < 10_000 ? 50 : 100);

export function goalRows(i: { goals: Goals; paid: Order[] | null; daily: Daily[] | null; subscribers: any[] | null; today: string; /** The visit count's own day: ahead of the shop's from the evening on. */ utcToday?: string }): GoalRow[] {
  const first = `${i.today.slice(0, 7)}-01`, [y, m] = i.today.split("-").map(Number), left = new Date(Date.UTC(y, m, 0)).getUTCDate() - Number(i.today.slice(8, 10));
  const perDay: Record<GoalKey, Map<string, number> | null> = { sales: null, visits: null, signups: null };
  const count = (into: Map<string, number>, day: string, n: number) => { if (day) into.set(day, (into.get(day) || 0) + n); };
  if (i.paid) { const map = perDay.sales = new Map(); i.paid.forEach(o => count(map, orderDay(o.createdAt) || "", net(o))); }
  if (i.daily) { const map = perDay.visits = new Map(); i.daily.forEach(d => count(map, String(d.date || d.id || "").slice(0, 10), Number(d.visits) || 0)); }
  if (i.subscribers) { const map = perDay.signups = new Map(); i.subscribers.forEach(s => count(map, orderDay(s.subscribedAt) || "", 1)); }
  const past = Array.from({ length: HISTORY }, (_, n) => addDays(i.today, -(n + 1)));
  return GOALS.flatMap(g => {
    const map = perDay[g.key];
    if (!map) return [];
    let now = 0;
    const end = g.key === "visits" && i.utcToday && i.utcToday > i.today ? i.utcToday : i.today;
    map.forEach((n, day) => { if (day >= first && day <= end) now += n; });
    const goal = i.goals[g.key], began = [...map.keys()].sort()[0], days = began ? past.filter(d => d >= began).map(d => map.get(d) || 0) : [], usual = days.reduce((a, b) => a + b, 0) / Math.max(1, days.length);
    return [{ key: g.key, name: g.name, tint: g.tint, money: !!g.money, now, goal, part: goal ? Math.min(1, now / goal) : 0, land: landing(days, now, left, stepFor(now + usual * left)) }];
  });
}
