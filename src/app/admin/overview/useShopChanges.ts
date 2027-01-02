// Visitors › Changes and Your goals, read once for the computer's page and the phone's.
import { useCallback, useEffect, useMemo, useState } from "react";
import { shopDayKey } from "../../lib/shopDay";
import { adminApi } from "../api";
import { sharedLoad } from "./overviewShared";
import type { Daily } from "./overviewTraffic";
import type { VisitorsInput } from "./useVisitors";
import { changeRows, changeWindow, cleanDiary, saleDays, type DiaryEntry } from "./visitorChanges";
import { goalRows, type Goals } from "./visitorGoals";
import { readGoals, saveGoals } from "./visitorGoalsStore";

const utcDay = () => new Date().toISOString().slice(0, 10);

/** The changes of the days picked, newest first: null while they load. */
export function useShopChanges(input: VisitorsInput) {
  const { books, range } = input, { reloadKey } = input.people, [diary, setDiary] = useState<{ key: string; rows: DiaryEntry[] } | null>(null), [days, setDays] = useState<{ key: string; rows: Daily[]; firstDay: string | null } | null>(null), [failed, setFailed] = useState(false), [turn, setTurn] = useState(0), today = shopDayKey(Date.now());
  const key = `shopChanges:${range.startKey}:${range.endKey}`;
  useEffect(() => {
    let on = true;
    setFailed(false);
    sharedLoad(key, () => adminApi.getShopChanges(range.startKey, range.endKey)).then(rows => { if (on) setDiary({ key, rows: cleanDiary(rows) }); }).catch(() => { if (on) setFailed(true); });
    return () => { on = false; };
  }, [key, range.startKey, range.endKey, turn, reloadKey]);
  const entries = useMemo(() => (diary?.key === key && books ? [...diary.rows, ...saleDays(books, diary.rows, today).filter(e => e.day >= range.startKey && e.day <= range.endKey)] : null), [diary, key, books, today, range.startKey, range.endKey]);
  const w = useMemo(() => (entries ? changeWindow(entries, utcDay()) : null), [entries]), span = w ? `changeDays:${w.from}:${w.to}` : "";
  useEffect(() => {
    if (!w) return;
    let on = true;
    Promise.all([sharedLoad(span, () => adminApi.getDailyAnalyticsBetween(w.from, w.to)), sharedLoad("firstAnalyticsDay", () => adminApi.getFirstAnalyticsDay())])
      .then(([rows, firstDay]) => { if (on) setDays({ key: span, rows: rows as Daily[], firstDay }); }).catch(() => { if (on) setFailed(true); });
    return () => { on = false; };
  }, [span, w, turn]);
  const rows = useMemo(() => (!entries ? null : !entries.length ? [] : days?.key === span ? changeRows({ entries, daily: days.rows, today: utcDay(), firstDay: days.firstDay }) : null), [entries, days, span]);
  return { rows, failed: failed && !rows, retry: () => setTurn(t => t + 1) };
}

/** The month's three goals, and `save` for all of them at once. */
export function useGoals(input: VisitorsInput) {
  const [goals, setGoals] = useState<Goals | null>(null), [failed, setFailed] = useState(false), [turn, setTurn] = useState(0), today = shopDayKey(Date.now());
  useEffect(() => {
    let on = true;
    sharedLoad("visitorGoals", readGoals, turn > 0).then(g => { if (on) { setGoals(g); setFailed(false); } }).catch(() => { if (on) setFailed(true); });
    return () => { on = false; };
  }, [turn, input.people.reloadKey]);
  const save = useCallback(async (next: Goals) => { const kept = await saveGoals(next); void sharedLoad("visitorGoals", async () => kept, true); setGoals(kept); }, []);
  const { paid } = input, watch = input.visits.watch || null, subscribers = input.people.newsletter?.subscribers || null;
  const rows = useMemo(() => (goals ? goalRows({ goals, paid, daily: watch, subscribers, today, utcToday: utcDay() }) : null), [goals, paid, watch, subscribers, today]);
  // A goal whose figures could not be read is missing above: say so.
  const missing = !!(goals && (input.visits.watchFailed || input.ordersFailed || input.people.audienceFailed));
  return { goals, rows, missing, failed, retry: () => setTurn(t => t + 1), save };
}
