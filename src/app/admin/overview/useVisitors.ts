// The Visitors page's figures, worked out once from what useOverview has read. The computer's page and the phone's both draw these.
import { useMemo } from "react";
import type { Ga4Report } from "../googleAnalytics";
import type { PagesInput } from "./OverviewPages";
import type { SalesNote } from "./overviewNewLive";
import { chartRange, pageSeries, trendPoints } from "./overviewPages";
import type { Order } from "./overviewInsights";
import type { CompareMode } from "./overviewRange";
import type { HeadsUp } from "./headsUps";
import type { Daily } from "./overviewTraffic";
import { shopMoves } from "./shopMoves";
import { slowPages } from "./slowPages";
import { buyingSteps, checkoutTrouble, deliveryPutOff, firstAndLast, notesPerBar, openedBooks, sourcePlaces, stepChoices, worthDoing, type StepsFilter } from "./visitorsPage";

/** What only this page needs, beside the figures every page shares. */
export interface VisitorsExtra {
  report: Ga4Report | null; shopSources: Record<string, number>;
  /** The shop's own daily counts; `dailyAll` is null until they are read. */
  daily: Daily[]; dailyAll: Daily[] | null; dailyFailed: boolean; allOrders: Order[] | null;
  titles: Array<{ id: string; title: string; views: number | null; adds: number | null; units: number }>;
  setCompare: (mode: CompareMode) => void;
  /** The last nine weeks of the shop's own count, whatever days are picked: goals read it. Null until read. */
  watch?: Daily[] | null; watchFailed?: boolean;
  /** What is worth hearing about today (headsUps.ts). */
  heads?: HeadsUp[];
}

export type VisitorsInput = Omit<PagesInput, "openPage">;
/** Everything the three tabs (and the phone) read, worked out once. */
export function useVisitors(input: VisitorsInput) {
  const x = input.visits, { report, shopSources, daily, dailyAll, allOrders, titles } = x, { current, books, range, trust } = input;
  const fromGoogle = input.trafficSource === "google" ? report : null;
  const places = useMemo(() => (current && input.sources ? sourcePlaces({ report: fromGoogle, shopSources, orders: current, books }) : null), [current, input.sources, fromGoogle, shopSources, books]);
  const trouble = useMemo(() => (allOrders && dailyAll ? checkoutTrouble(daily, dailyAll, allOrders, range) : null), [allOrders, daily, dailyAll, range]);
  const delivery = useMemo(() => (dailyAll ? deliveryPutOff(daily, dailyAll) : null), [daily, dailyAll]);
  const opened = useMemo(() => openedBooks(titles), [titles]);
  const doing = useMemo(() => (places && current ? worthDoing({ trust, places, trouble, delivery, report: fromGoogle, orders: current, titles }) : null), [trust, places, trouble, delivery, fromGoogle, current, titles]);
  const first = useMemo(() => (current ? firstAndLast(current) : null), [current]);
  const choices = useMemo(() => stepChoices(fromGoogle), [fromGoogle]);
  const steps = (filter: StepsFilter) => (input.visitors && input.funnel && current ? buyingSteps({ filter, report: fromGoogle, orders: current, visitors: input.visitors.cur, funnel: input.funnel }) : null);
  const moves = useMemo(() => shopMoves(fromGoogle, books), [fromGoogle, books]);
  const slow = useMemo(() => (dailyAll ? slowPages(daily, books) : null), [daily, dailyAll, books]);
  return { places, trouble, delivery, opened, doing, first, choices, steps, moves, slow, report: fromGoogle };
}
export type VisitorFacts = ReturnType<typeof useVisitors>;
/** Visitors for each bar of the chart, with the same days before. */
export function useCameBars(input: VisitorsInput, notes: SalesNote[]) {
  const { paid, range, visitsOn, visitsSince } = input;
  return useMemo(() => {
    if (!paid || !visitsOn) return null;
    const { range: shown, grain } = chartRange(range), buckets = pageSeries(paid, range, visitsOn);
    const marks = notesPerBar(buckets.map(b => b.date), shown.endKey, notes);
    return trendPoints(buckets, "visitors", grain, visitsSince, shown.startKey).map((p, i) => ({ ...p, date: buckets[i].date, notes: marks[i] }));
  }, [paid, range, visitsOn, visitsSince, notes]);
}
export type CameBars = NonNullable<ReturnType<typeof useCameBars>>;
