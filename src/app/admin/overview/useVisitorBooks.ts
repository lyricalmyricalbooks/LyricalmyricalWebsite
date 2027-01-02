// Visitors › Books, read and worked out once for the computer's page and the phone's.
import { useEffect, useMemo, useState } from "react";
import { shopDayKey } from "../../lib/shopDay";
import { adminApi } from "../api";
import { sharedLoad } from "./overviewShared";
import type { Daily } from "./overviewTraffic";
import type { VisitorsInput } from "./useVisitors";
import { bookLines, bookReport, launchReport, launchWindow, soldTogether, wantedNow } from "./visitorBooks";

export function useVisitorBooks(input: VisitorsInput, picked: string | null) {
  const { titles, daily, dailyAll, report } = input.visits, { books, current, paid } = input, google = input.trafficSource === "google" ? report : null, today = shopDayKey(Date.now());
  const [alerts, setAlerts] = useState<any[] | null>(null), [firstDay, setFirstDay] = useState<string | null>(null), [month, setMonth] = useState<{ key: string; rows: Daily[] } | null>(null);
  useEffect(() => {
    let on = true;
    // Without either, only who is waiting (or a new book's month) is missing.
    sharedLoad("stockAlerts", () => adminApi.getStockAlerts()).then(rows => { if (on) setAlerts(rows as any[]); }).catch(() => undefined);
    sharedLoad("firstAnalyticsDay", () => adminApi.getFirstAnalyticsDay()).then(day => { if (on) setFirstDay(day); }).catch(() => undefined);
    return () => { on = false; };
  }, [input.people.reloadKey]);
  const lines = useMemo(() => (books && current && dailyAll ? bookLines(titles, books) : null), [books, current, dailyAll, titles]);
  const line = lines?.find(l => l.id === picked) || lines?.[0] || null, book = useMemo(() => books?.find((b: any) => String(b.id) === line?.id), [books, line?.id]);
  const one = useMemo(() => (line && book && books && current && dailyAll ? bookReport({ line, book, books, daily, dailyAll, report: google, orders: current }) : null), [line, book, books, current, daily, dailyAll, google]);
  const w = useMemo(() => launchWindow(book, today, firstDay), [book, today, firstDay]), key = w ? `launch:${w.from}:${w.to}` : "";
  useEffect(() => {
    if (!w) return;
    let on = true;
    sharedLoad(key, () => adminApi.getDailyAnalyticsBetween(w.from, w.to)).then(rows => { if (on) setMonth({ key, rows: rows as Daily[] }); }).catch(() => undefined);
    return () => { on = false; };
  }, [key, w]);
  const launch = useMemo(() => (w && book && books && paid && month?.key === key ? launchReport(w, book, month.rows, paid, books) : null), [w, book, books, paid, month, key]);
  const pairs = useMemo(() => (paid && books ? soldTogether(paid, books) : null), [paid, books]), wanted = useMemo(() => (books && dailyAll ? wantedNow(daily, books, alerts) : null), [daily, dailyAll, books, alerts]);
  const gems = useMemo(() => lines?.filter(l => l.verdict.kind === "gem").slice(0, 6) || null, [lines]), browsed = useMemo(() => lines?.filter(l => l.verdict.kind === "browsed").slice(0, 6) || null, [lines]);
  return { lines, line, one, launch, pairs, wanted, gems, browsed, waitingKnown: !!alerts };
}
export type BooksFacts = ReturnType<typeof useVisitorBooks>;
