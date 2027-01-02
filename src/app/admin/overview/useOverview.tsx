// Everything the Overview shows, read and worked out once: orders, books, visits, Google, reviews, costs and the to-dos,
// for the chosen days. The board on a computer (AnalyticsDashboard) and the phone's Numbers both draw from it, so a figure
// is the same on each.
import type { BookTab } from "../BookEditor";
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { adminApi } from "../api";
import { inventoryApi } from "../inventoryApi";
import { getOrdersCached, peekOrders } from "../ordersCache";
import { salesReportCsv } from "./salesReport";
import { launchReadiness } from "../launchReadiness";
import toast from "react-hot-toast";
import { bestSellers, customerMix, dormantStock, isBookshopOrder, newestSales, newsletterSummary, orderTodos, reprintWatch, reviewSummary, splitRange, stockValue, titleStock, toFulfil, totals, type Order } from "./overviewInsights";
import { recordedSince, sumMap, visitorsWhoBuy, type Daily } from "./overviewTraffic";
import { PRESETS, resolveRange, trafficShift, trafficWindow, type CompareMode, type Preset } from "./overviewRange";
import { monthPace } from "./overviewSeries";
import { mergeNewestPage } from "../ordersDesk";
import { googleTraffic, pickTraffic, shopRowsIn, shopTraffic } from "./overviewSources";
import { latelyOn, trafficTrust } from "./trafficTrust";
import { whatChanged } from "./overviewChanges";
import { profitSummary, titlePerformance } from "./overviewProfit";
import { forgetReports, googleAnalyticsApi } from "../googleAnalytics";
import { addDays, shopDayKey } from "../../lib/shopDay";
import { isOwnOrder } from "../../lib/ownerDevice";
import { Trend, TrendWords, money, moneyFigure, percent } from "./OverviewParts";
import { leadStory } from "./overviewStory";
import type { GaState } from "./OverviewMarketing";
import { figureSeries, figureSpark } from "./OverviewFiguresViz";
import type { PagesInput } from "./OverviewPages";
import { sourceRows } from "./overviewPages";
import { lowStockThreshold } from "../inventoryInsights";
import { lowestInStock, orderNeeds } from "./needsStrip";
import { healthNeed, type HealthRecord } from "../connections";
import type { FigureId } from "./overviewBoard";
import { clearShared, sharedLoad } from "./overviewShared";
import { headsUps } from "./headsUps";
import { readLinks } from "./visitorLinksStore";

const PREFS_KEY = "lm:overview-view";
type Prefs = { preset?: Preset; compare?: CompareMode; from?: string; to?: string };
const readPrefs = (): Prefs => { try { return JSON.parse(window.localStorage.getItem(PREFS_KEY) || "{}") || {}; } catch { return {}; } };
const writePrefs = (p: Prefs) => { try { window.localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch { /* per-browser convenience only */ } };
/** How often the board quietly re-reads the newest orders, the to-do counts and today's visits while it is on screen. */
export const AUTO_REFRESH_MS = 5 * 60_000;
/** The period buttons in plain words; `title` says each in full. The other periods, and what to compare with, are one pick away in "More". */
export const PERIOD_BUTTONS: Array<{ id: Preset; label: string; title: string }> = [
  { id: "7d", label: "Week", title: "The last 7 days" }, { id: "30d", label: "Month", title: "The last 30 days" },
  { id: "90d", label: "3 months", title: "The last 90 days" }, { id: "365d", label: "Year", title: "The last 12 months" },
];
export const MORE_PERIODS: Array<{ id: Preset; label: string }> = [
  { id: "today", label: "Today" }, { id: "mtd", label: "This month so far" }, { id: "lastMonth", label: "Last month" },
  { id: "ytd", label: "This year so far" }, { id: "custom", label: "Pick your own dates" },
];
export const COMPARE: Array<{ id: CompareMode; label: string }> = [{ id: "previous", label: "The period before" }, { id: "lastYear", label: "The same days last year" }];
export function useOverview({ setActiveTab, onEditBook, booksSaved = 0 }: { setActiveTab?: (tab: string) => void; onEditBook?: (book: any, startTab?: BookTab) => void; /** Goes up each time the book editor opened from here saves. */ booksSaved?: number }) {
  const saved = useMemo(readPrefs, []);
  const [preset, setPreset] = useState<Preset>(saved.preset && PRESETS.some(p => p.id === saved.preset) ? saved.preset : "30d");
  const [compareMode, setCompareMode] = useState<CompareMode>(saved.compare === "lastYear" ? "lastYear" : "previous");
  const [custom, setCustom] = useState({ from: saved.from || "", to: saved.to || "" });
  const [fetchingBookId, setFetchingBookId] = useState<string | null>(null);
  const [loadedAt, setLoadedAt] = useState<Date | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  // Every source loads on its own so one failure never blanks the page.
  const [daily, setDaily] = useState<{ rows: any[] | null; error: boolean }>({ rows: null, error: false });
  const [allOrders, setAllOrders] = useState<{ orders: any[] | null; error: boolean }>({ orders: null, error: false });
  const [stock, setStock] = useState<{ books: any[] | null; error: boolean }>({ books: null, error: false });
  const [audience, setAudience] = useState<{ data: { reviews: any[]; subscribers: any[]; pendingSubscribers?: any[]; pendingReviews?: number | null; approvedReviews?: { count: number; average: number | null } | null } | null; error: boolean }>({ data: null, error: false });
  // The hourly health watch (systemStatus/health): its problems lead Needs you, in place of the old alert email.
  const [health, setHealth] = useState<HealthRecord | undefined>(undefined);
  const [counts, setCounts] = useState<{ pendingReviews?: number | null; unreadMessages: number | null; openPrivacyRequests: number | null } | null>(null);
  const [launch, setLaunch] = useState<{ parts: any | null; error: boolean }>({ parts: null, error: false });
  const [costs, setCosts] = useState<Record<string, number>>({});
  const [ga, setGa] = useState<GaState>({ status: "loading" });
  const [lastReset, setLastReset] = useState<{ at: string; removedDays: number } | null>(null);
  const [firstTrafficDay, setFirstTrafficDay] = useState<string | null>(null);

  // The last nine weeks of visits and the links' names, whatever days are picked: heads-ups and the month's goals.
  const [watch, setWatch] = useState<{ day: string; days: Daily[]; links: Array<{ name: string; campaign: string }> } | null>(null), [watchFailed, setWatchFailed] = useState(false);
  const loadWatch = useCallback(() => {
    const day = new Date().toISOString().slice(0, 10);
    return Promise.all([sharedLoad(`watch:${day}`, () => adminApi.getDailyAnalyticsBetween(addDays(day, -63), day)), sharedLoad("visitorLinks", readLinks).then(s => s.links).catch(() => [])])
      .then(([days, links]) => { setWatch({ day, days: days as Daily[], links }); setWatchFailed(false); }).catch(() => setWatchFailed(true));
  }, []);
  const watchDay = useRef("");
  watchDay.current = watch?.day || "";

  const [tick, setTick] = useState(0);
  const range = useMemo(() => resolveRange(preset, { custom, compare: compareMode }), [preset, custom, compareMode, reloadKey, tick]);
  useEffect(() => { writePrefs({ preset, compare: compareMode, from: custom.from, to: custom.to }); }, [preset, compareMode, custom]);

  // Every daily traffic doc of the range AND its comparison window, however long ago (a year-on-year view needs ~2 years).
  const { fromKey: trafficFrom, toKey: trafficTo } = trafficWindow(range);
  // Only the newest read lands: switching 7 days → 12 months while the short read is still out
  // must not leave the 12-month figures counting 7 days of visits.
  const dailyRequest = useRef(0);
  const loadDaily = useCallback(() => {
    const request = ++dailyRequest.current;
    setDaily(d => ({ rows: d.rows, error: false }));
    adminApi.getDailyAnalyticsBetween(trafficFrom, trafficTo).then((rows: any[]) => { if (request === dailyRequest.current) setDaily({ rows, error: false }); })
      .catch((err: unknown) => {
        if (request !== dailyRequest.current) return;
        console.error(err); setDaily({ rows: null, error: true }); toast.error("Traffic figures could not be loaded");
      });
  }, [trafficFrom, trafficTo]);
  useEffect(() => { loadDaily(); }, [reloadKey, loadDaily]);

  // Google Analytics for exactly this range (and its comparison window), read by the shop's server.
  useEffect(() => {
    let live = true;
    setGa(g => ({ status: "loading", answer: g.answer }));
    googleAnalyticsApi.report({ startDate: range.startKey, endDate: range.endKey, prevStartDate: range.prevStartKey, prevEndDate: range.prevEndKey })
      .then(answer => { if (live) setGa(answer.connected ? { status: "connected", answer } : answer.code === "no_property" ? { status: "off", answer } : { status: "error", answer, message: answer.error }); })
      .catch((err: any) => { if (live) setGa({ status: "error", message: err?.message || "Google Analytics couldn't be read." }); });
    return () => { live = false; };
  }, [range.startKey, range.endKey, range.prevStartKey, range.prevEndKey, reloadKey]);

  useEffect(() => {
    Promise.all([
      adminApi.getSettings(),
      adminApi.getShippingProfiles(),
      adminApi.getRecentEmailLog(5),
    ]).then(([settings, shippingProfiles, emailLog]) => setLaunch({ parts: { settings, shippingProfiles, emailLog }, error: false }))
      .catch(() => setLaunch({ parts: null, error: true }));
    // The whole catalogue and every order, so 1-year and year-on-year figures are never cut off.
    getOrdersCached({ force: reloadKey > 0, scope: "all" }).then((o: any[]) => { seenShared.current = o; setAllOrders({ orders: o, error: false }); setLoadedAt(new Date()); })
      .catch(() => setAllOrders({ orders: null, error: true }));
    adminApi.getAllBooks().then((b: any[]) => setStock({ books: b, error: false }))
      .catch(() => setStock({ books: null, error: true }));
    adminApi.getAudienceSnapshot().then((d: any) => setAudience({ data: d, error: false }))
      .catch(() => setAudience({ data: null, error: true }));
    adminApi.getAdminBadgeCounts().then(setCounts).catch(() => setCounts({ unreadMessages: null, openPrivacyRequests: null }));
    adminApi.getHealthStatus().then(setHealth).catch(() => setHealth(null));
    // Cost prices are admin-only (Inventory); without them profit says "add cost prices", never a guess.
    inventoryApi.costs().then(setCosts).catch(() => setCosts({}));
    googleAnalyticsApi.lastReset().then(setLastReset).catch(() => setLastReset(null));
    void loadWatch();
    adminApi.getFirstAnalyticsDay().then(setFirstTrafficDay).catch(() => setFirstTrafficDay(null));
  }, [reloadKey, loadWatch]);

  // Every 5 minutes while the Overview is on screen (and on coming back to the tab after that long): the newest
  // 50 orders, the to-do counts and the last two days of visits. Cheap reads only; Refresh reads everything again.
  // The admin shell's own 5-minute check (and the Orders desk) refresh the shared orders copy: when it is newer than
  // the one this board last took, the board takes it and reads no orders itself.
  const quiet = useRef({ busy: false, at: Date.now() });
  const seenShared = useRef<any[] | null>(null);
  const quietRefresh = useCallback(() => {
    if (quiet.current.busy) return;
    quiet.current = { busy: true, at: Date.now() };
    const utcToday = new Date().toISOString().slice(0, 10);
    const utcYesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    Promise.allSettled([
      (() => {
        const shared = peekOrders();
        if (!shared || shared === seenShared.current) return null;
        seenShared.current = shared;
        setAllOrders(a => (a.orders ? { orders: mergeNewestPage(a.orders, shared), error: false } : a));
        setLoadedAt(new Date());
        return Promise.resolve();
      // With each order's private record, like the shared copy: queue and hold states read it.
      })() ?? adminApi.getRecentFulfillmentOrders(50).then((page: any[]) => {
        const clean = page.map(({ _lastDoc, ...o }: any) => o);
        setAllOrders(a => (a.orders ? { orders: mergeNewestPage(a.orders, clean), error: false } : a));
        setLoadedAt(new Date());
      }),
      adminApi.getAdminBadgeCounts().then(setCounts),
      adminApi.getHealthStatus().then(setHealth),
      adminApi.getDailyAnalyticsBetween(utcYesterday, utcToday).then((fresh: any[]) => {
        const ids = new Set(fresh.map(r => r.id)), joined = (rows: any[]) => [...rows.filter(r => !ids.has(r.id)), ...fresh].sort((a, b) => String(a.date).localeCompare(String(b.date)));
        setDaily(d => (d.rows ? { rows: joined(d.rows), error: false } : d));
        // A new day since the last whole read: days in between may be missing, so read them all again.
        if (watchDay.current === utcToday) setWatch(w => (w ? { ...w, days: joined(w.days) } : w));
        else return loadWatch();
      }),
    ]).finally(() => { quiet.current.busy = false; setTick(t => t + 1); });
  }, [loadWatch]);
  useEffect(() => {
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") quietRefresh(); }, AUTO_REFRESH_MS);
    const back = () => { if (document.visibilityState === "visible" && Date.now() - quiet.current.at >= AUTO_REFRESH_MS) quietRefresh(); };
    document.addEventListener("visibilitychange", back);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", back); };
  }, [quietRefresh]);

  const refresh = () => {
    setAllOrders({ orders: null, error: false }); setStock({ books: null, error: false });
    setAudience({ data: null, error: false }); setLaunch({ parts: null, error: false }); setDaily({ rows: null, error: false });
    // Panels that load their own extra data (carts, stock sign-ups, Search Console) remount via their key and read again.
    clearShared(); forgetReports();
    setReloadKey(k => k + 1);
  };

  // A book saved in the editor over this page: read the books again quietly, so stock and "Climb higher on Google" follow.
  const savedSeen = useRef(booksSaved);
  useEffect(() => {
    if (savedSeen.current === booksSaved) return;
    savedSeen.current = booksSaved;
    let live = true;
    adminApi.getAllBooks().then((b: any[]) => { if (live) setStock({ books: b, error: false }); }).catch(() => { /* the books already shown stay */ });
    return () => { live = false; };
  }, [booksSaved]);

  // Only the latest Edit click may open the editor: a slower earlier read is ignored.
  const editRequest = useRef(0);
  const handleEditClick = async (id: string, startTab?: BookTab) => {
    if (!onEditBook) return;
    const request = ++editRequest.current;
    setFetchingBookId(id);
    try {
      const book = await adminApi.getBook(id);
      if (request !== editRequest.current) return;
      if (book) onEditBook(book, startTab); else toast.error("Could not find book records");
    } catch {
      if (request === editRequest.current) toast.error("Failed to load book records");
    } finally {
      if (request === editRequest.current) setFetchingBookId(null);
    }
  };

  const books = stock.books || [];

  // Everything sales-related comes from paid, real orders — one source of truth for revenue, orders and conversion.
  // Orders the owner placed themselves (with the shop's own email) stay in Orders and
  // in today's to-dos, but are left out of every figure below so they never look like customers.
  const shopOrders = useMemo(() => (allOrders.orders ? allOrders.orders.filter(o => !isOwnOrder(o)) : null), [allOrders.orders]);
  const periods = useMemo(() => (shopOrders ? splitRange(shopOrders, range) : null), [shopOrders, range]);
  const ownOrderCount = useMemo(() => splitRange((allOrders.orders || []).filter(o => isOwnOrder(o)), range).current.length, [allOrders.orders, range]);
  const insights = useMemo(() => {
    if (!periods || !allOrders.orders) return null;
    const rows = titleStock(periods.paid, books);
    return {
      top: bestSellers(periods.current, 1)[0] ?? null,
      cur: totals(periods.current), prev: totals(periods.previous),
      mix: customerMix(periods.paid, periods.current, periods.start),
      shelf: stockValue(books), stockRows: rows, reprint: reprintWatch(rows), dormant: dormantStock(rows).slice(0, 5),
      fulfil: toFulfil(allOrders.orders),
      profit: profitSummary(periods.current, books, costs),
      pace: monthPace(periods.paid, shopDayKey(Date.now())),
    };
  }, [periods, allOrders.orders, books, costs]);

  const readiness = useMemo(() => {
    if (!launch.parts || !allOrders.orders || !stock.books) return null;
    return launchReadiness({ ...launch.parts, books: stock.books, orders: allOrders.orders });
  }, [launch.parts, allOrders.orders, stock.books]);

  // Traffic: Google Analytics when connected, else the shop's own counters (UTC-keyed, shifted onto shop days).
  const shift = trafficShift(range);
  const gaReport = ga.status === "connected" ? ga.answer?.report : undefined;
  const shopTag = launch.parts?.settings?.analytics?.ga4MeasurementId;
  // Google's figures, unless Google recorded nobody for these days while the shop's own counter did (then the counter,
  // with a note); a property that doesn't hold the storefront's tag is flagged either way.
  const shopCount = useMemo(() => (daily.rows ? shopTraffic(daily.rows, range, shift) : null), [daily.rows, range, shift]);
  const { traffic, gap: trafficGap } = useMemo(
    () => pickTraffic(gaReport, shopCount, { streamIds: ga.answer?.streamIds, shopTag }),
    [gaReport, shopCount, ga.answer?.streamIds, shopTag]);
  // Google's answer waits for the shop's counter too, so a silent Google can fall back to it.
  const trafficReady = ga.status !== "loading" && traffic !== null && !(gaReport && !daily.rows && !daily.error);
  const trafficFailed = !gaReport && daily.error;
  const dailyCurrent = useMemo(() => shopRowsIn(daily.rows || [], range.startKey, range.endKey, shift), [daily.rows, range, shift]);
  const dailyPrevious = useMemo(() => shopRowsIn(daily.rows || [], range.prevStartKey, range.prevEndKey, shift), [daily.rows, range, shift]);
  const visits = traffic ? traffic.visitors : { cur: 0, prev: 0 };
  const lines = useMemo(() => (periods ? figureSeries(periods.paid, range, traffic?.visitsOn) : null), [periods, range, traffic]);
  const conv = insights && trafficReady ? visitorsWhoBuy(visits, insights.cur, insights.prev) : null;
  const funnel = traffic?.funnel;
  const sourceName = traffic?.source === "google" ? "Google Analytics" : "shop counter";

  const reviews = useMemo(() => {
    if (!audience.data) return null;
    const s = reviewSummary(audience.data.reviews);
    // The to-do counts are re-read every 5 minutes, so their pending-review count is the freshest.
    const pending = typeof counts?.pendingReviews === "number" ? counts.pendingReviews : audience.data.pendingReviews;
    const server = {
      ...(typeof pending === "number" ? { pending } : {}),
      ...(audience.data.approvedReviews ? { approved: audience.data.approvedReviews.count, average: audience.data.approvedReviews.average } : {}),
    };
    return { ...s, ...server };
  }, [audience.data, counts?.pendingReviews]);
  const todos = useMemo(() => (allOrders.orders ? orderTodos(allOrders.orders) : null), [allOrders.orders]);
  const subs = audience.data && periods ? newsletterSummary(audience.data.subscribers, periods.start) : null;

  const changes = useMemo(() => (insights && periods ? whatChanged({
    cur: insights.cur, prev: insights.prev, current: periods.current, previous: periods.previous,
    visits: trafficReady ? visits : null, before: range.before, money,
  }) : null), [insights, periods, trafficReady, visits.cur, visits.prev, range.before]);

  const titlesOf = (orders: Order[]) => (periods ? titlePerformance({
    current: orders, previous: periods.previous, books, costs,
    viewsById: recordedSince(daily.rows || [], "bookViews") ? sumMap(dailyCurrent, "bookViews") : null,
    addsById: recordedSince(daily.rows || [], "bookAdds") ? sumMap(dailyCurrent, "bookAdds") : null,
    stock: insights?.stockRows || [],
  }) : []);
  const titleDeps = [periods, books, costs, daily.rows, dailyCurrent, insights];
  const titleRows = useMemo(() => titlesOf(periods?.current || []), titleDeps);
  // Visitors sets sales beside openings and bags, so a bookshop's order of thirty stays out of it.
  const webTitles = useMemo(() => titlesOf((periods?.current || []).filter(o => !isBookshopOrder(o))), titleDeps);

  // Real sales only: abandoned/unpaid card attempts and test orders are not orders to look at here.
  const recentOrders = useMemo(() => newestSales(allOrders.orders || []), [allOrders.orders]);

  const downloadReport = () => {
    if (!periods) return;
    const csv = salesReportCsv(periods.current, periods.startKey, periods.endKey);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = `sales-report-${periods.startKey}-to-${periods.endKey}.csv`; a.click();
    URL.revokeObjectURL(url);
  };
  const resetTraffic = async () => {
    const result = await googleAnalyticsApi.resetTraffic();
    setLastReset({ at: result.at, removedDays: result.removedDays });
    setFirstTrafficDay(null);
    toast.success(`Traffic counts reset — ${result.removedDays} day${result.removedDays === 1 ? "" : "s"} cleared. Counting starts now.`);
    loadDaily();
  };

  const ordersLoading = !insights && !allOrders.error;
  const stockLoading = stock.books === null && !stock.error;
  const KPI_WAIT = "Loading…";
  const trafficFooter = (text: string) => (trafficFailed ? "Traffic unavailable" : !trafficReady ? KPI_WAIT : text);
  const refreshLabel = loadedAt ? `Updated ${loadedAt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} · auto every 5 min` : "Loading…";

  const story = insights ? leadStory({ cur: insights.cur, prev: insights.prev, top: insights.top, days: range.preset === "today" ? 1 : Math.max(2, range.days), phrase: range.phrase, money, before: range.before }) : null;
  // Problems the hourly watch found (only while its record is fresh, like the alert bar); null while it is read.
  const healthDown = health === undefined ? null : healthNeed(health) ? (health?.checks || []).filter(c => c.state === "problem") : [];
  const openTodos = insights && reviews && todos ? (healthDown?.length || 0) + insights.fulfil.length + reviews.pending + insights.reprint.length + insights.shelf.soldOut
    + todos.requests.length + todos.giftCardsMissing.length + todos.awaitingRelease.length
    + (counts?.unreadMessages || 0) + (counts?.openPrivacyRequests || 0) : null;
  const heads = useMemo(() => (watch && periods ? headsUps({ daily: watch.days, paid: periods.paid, links: watch.links, today: watch.day, shopToday: shopDayKey(Date.now()) }) : []), [watch, periods]);
  // The "Needs you" strip: live counts (all orders, not the period), the order ones by the Orders tabs' own rule.
  const needsInput = {
    ...orderNeeds(allOrders.orders),
    reviews: reviews ? (typeof reviews.pending === "number" ? reviews.pending : null) : counts ? counts.pendingReviews ?? null : null,
    messages: counts ? counts.unreadMessages : null,
    health: health ? healthNeed(health) : null, heads,
    // Stock lines stay unknown until the books are read: an empty list must never read as "nothing running low".
    lowest: insights && stock.books ? lowestInStock(insights.reprint) : null,
    soldOut: insights && stock.books ? insights.shelf.soldOut : null,
    failed: !!(watchFailed || allOrders.error || stock.error || (counts && counts.unreadMessages === null) || (audience.error && !(typeof counts?.pendingReviews === "number"))),
  };
  const cartStep = funnel && funnel.add_to_cart > 0 ? (funnel.checkout_start / funnel.add_to_cart) * 100 : null;
  const profit = insights?.profit;

  const viewsRecorded = !!recordedSince(daily.rows || [], "bookViews");
  const addsRecorded = !!recordedSince(daily.rows || [], "bookAdds");
  const discountRate = insights && insights.cur.subtotal > 0 ? (insights.cur.discounts / insights.cur.subtotal) * 100 : 0;
  const prevDiscountRate = insights && insights.prev.subtotal > 0 ? (insights.prev.discounts / insights.prev.subtotal) * 100 : 0;

  // Every number a "Key figures" widget can show, worked out once for all of them.
  const figure = (id: FigureId) => {
    const wait = { value: "…", foot: KPI_WAIT };
    switch (id) {
      case "revenue": return insights ? { spark: figureSpark(lines?.revenue, insights.cur.net, insights.prev.net), value: moneyFigure(insights.cur.net), foot: <TrendWords now={insights.cur.net} before={insights.prev.net} kind="money" than={range.before} /> } : wait;
      case "orders": return insights ? { spark: figureSpark(lines?.orders, insights.cur.orders, insights.prev.orders), value: insights.cur.orders.toLocaleString(), foot: <TrendWords now={insights.cur.orders} before={insights.prev.orders} kind="count" than={range.before} /> } : wait;
      case "units": return insights ? { spark: figureSpark(lines?.units, insights.cur.units, insights.prev.units), value: insights.cur.units.toLocaleString(), foot: <TrendWords now={insights.cur.units} before={insights.prev.units} kind="count" than={range.before} /> } : wait;
      case "aov": return insights ? { spark: figureSpark(lines?.aov, insights.cur.aov, insights.prev.aov), value: moneyFigure(insights.cur.aov), foot: <TrendWords now={insights.cur.aov} before={insights.prev.aov} kind="money" than={range.before} /> } : wait;
      case "visitors": return trafficReady ? { spark: figureSpark(lines?.visitors, visits.cur, visits.prev), value: visits.cur.toLocaleString(), foot: <TrendWords now={visits.cur} before={visits.prev} kind="count" than={range.before} /> } : { value: trafficFailed ? "—" : "…", foot: trafficFooter(KPI_WAIT) };
      case "conversion": return conv ? { spark: figureSpark(lines?.conversion, conv.cur, conv.prev), value: percent(conv.cur), foot: <TrendWords now={conv.cur} before={conv.prev} kind="percent" than={range.before} /> } : { value: trafficFailed ? "—" : "…", foot: trafficFooter(KPI_WAIT) };
      case "cartStep": return trafficReady
        ? { value: cartStep !== null ? percent(cartStep, 0) : "—", foot: funnel && funnel.add_to_cart > 0 ? `${funnel.checkout_start.toLocaleString()} checkouts from ${funnel.add_to_cart.toLocaleString()} bag adds` : "no bag adds recorded yet" }
        : { value: "…", foot: trafficFooter(KPI_WAIT) };
      case "profit": return profit
        ? { value: profit.costedUnits > 0 ? moneyFigure(profit.profit) : "—", foot: profit.costedUnits > 0 ? `${profit.margin === null ? "—" : percent(profit.margin, 0)} margin · cost known for ${percent(profit.coverage, 0)} of copies` : "add cost prices in Inventory to see profit" }
        : wait;
      case "returning": return insights ? { value: percent(insights.mix.returningRate, 0), foot: `${insights.mix.returning} returning · ${insights.mix.fresh} new` } : wait;
      case "refunds": return insights ? { value: moneyFigure(insights.cur.refunded + insights.cur.discounts), foot: `${money(insights.cur.refunded)} refunded · ${money(insights.cur.discounts)} in codes`, tone: insights.cur.refunded > 0 ? "warn" as const : undefined } : wait;
      case "shipping": return insights ? { value: moneyFigure(insights.cur.shipping), foot: <><Trend now={insights.cur.shipping} before={insights.prev.shipping} goodWhen="neutral" /> charged to customers</> } : wait;
      case "discounts": return insights ? { value: percent(discountRate), foot: `${percent(prevDiscountRate)} before · share of list price given in codes` } : wait;
    }
  };

  const shopSources = useMemo(() => sumMap(dailyCurrent, "sources"), [dailyCurrent]);
  const trust = useMemo(() => {
    const google = gaReport ? googleTraffic(gaReport) : null;
    return trafficTrust({
      google: { status: ga.status, visitors: google?.visitors.cur, on: latelyOn(gaReport) },
      shop: shopCount ? shopCount.visitors.cur : null,
      orders: insights ? { web: insights.cur.webOrders, bookshop: insights.cur.orders - insights.cur.webOrders } : null,
      failed: { shop: !!daily.error, orders: !!allOrders.error },
      counting: health?.checks?.find(c => c.id === "counting"), gap: trafficGap,
      startKey: range.startKey, endKey: range.endKey, today: shopDayKey(Date.now()), shopSources,
    });
  }, [ga.status, gaReport, shopCount, daily.error, allOrders.error, insights, health, trafficGap, range, shopSources]);
  const pagesInput: Omit<PagesInput, "openPage"> = {
    trust,
    visits: { report: gaReport || null, shopSources, daily: dailyCurrent, dailyAll: daily.rows, dailyFailed: !!daily.error && !daily.rows, allOrders: allOrders.orders ? allOrders.orders.filter(o => !isOwnOrder(o)) : null, titles: webTitles, setCompare: setCompareMode, watch: watch?.days || null, watchFailed, heads },
    range, money,
    paid: periods ? periods.paid : null, current: periods ? periods.current : null,
    cur: insights ? insights.cur : null, prev: insights ? insights.prev : null, ordersFailed: allOrders.error,
    visitors: trafficReady ? visits : null, trafficFailed: !!trafficFailed && ga.status !== "loading",
    visitsOn: traffic?.visitsOn, trafficSource: traffic?.source, visitsSince: traffic?.source === "shop" ? firstTrafficDay : null,
    funnel: trafficReady && funnel ? funnel : null,
    sources: trafficReady ? sourceRows({ gaSources: gaReport && traffic?.source === "google" ? gaReport.sources : null, shopSources }) : null,
    story: story ? { headline: story.headline, dek: story.dek } : null,
    needs: needsInput,
    books: stock.books, booksFailed: stock.error, lowAt: lowStockThreshold(launch.parts?.settings),
    recentOrders: allOrders.orders ? newestSales(allOrders.orders, 6) : null,
    people: {
      reloadKey, mix: insights ? insights.mix : null, startKey: range.startKey, startMs: periods ? periods.start : 0, reviews, subs, audienceFailed: !!audience.error,
      newsletter: audience.data ? { subscribers: audience.data.subscribers, pending: audience.data.pendingSubscribers || [] } : null,
    },
    search: { daily: daily.rows ? dailyCurrent : null, dailyAll: daily.rows || [], failed: !!daily.error },
    setActiveTab, onEditBook: onEditBook ? (id: string, startTab?: BookTab) => { void handleEditClick(id, startTab); } : undefined, onRetry: refresh,
  };

  return { preset, setPreset, compareMode, setCompareMode, custom, setCustom, fetchingBookId, reloadKey, daily, allOrders, stock, audience, counts, launch, ga, lastReset, firstTrafficDay, range, loadDaily, refresh, handleEditClick, books, periods, ownOrderCount, insights, readiness, gaReport, traffic, trafficGap, trafficReady, trafficFailed, dailyCurrent, dailyPrevious, sourceName, reviews, todos, subs, changes, titleRows, recentOrders, downloadReport, resetTraffic, ordersLoading, stockLoading, refreshLabel, story, healthDown, openTodos, needsInput, profit, viewsRecorded, addsRecorded, figure, pagesInput };
}
