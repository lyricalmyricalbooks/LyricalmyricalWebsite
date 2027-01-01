// What the SEO page works from: the shop's books and pages, Google's figures, the searches, what changed and whether it
// helped. The page on a computer (SeoPage) and the phone's On Google both use it, so each says the same.
import { useEffect, useMemo, useRef, useState } from "react";
import { adminApi } from "../api";
import { MAX_INSPECT, type Inspection } from "../googleIndex";
import { googleAnalyticsApi } from "../googleAnalytics";
import { getOrdersCached } from "../ordersCache";
import { OWN_HOSTS } from "../overview/overviewVisitorEvents";
import type { ClimbShop } from "../overview/searchClimb";
import { redirectProblem } from "../../features/site/redirects";
import { noteWords } from "./seoChangesStore";
import { changeResults, googleSales, lostAddresses, seoRange, seoRows, visitsFrom, type LostAddress } from "./seoPages";
import { bookMark, pageMark, shopMarks, type WordsChange } from "./seoWords";

const KEY = "seoFound", FRESH_MS = 20 * 3600_000;
type Kept = { at: number; results: Inspection[] };
const kept = (): Kept | null => { try { const k = JSON.parse(localStorage.getItem(KEY) || "null"); return Array.isArray(k?.results) ? k : null; } catch { return null; } };

/** Google's answer for each page, asked once a day at most: the answers change slowly and Google limits how many it gives. */
export function useOnGoogle(urls: string[] | null) {
  const [state, setState] = useState<{ kept: Kept | null; busy: boolean; failed: boolean; off: boolean }>(() => ({ kept: kept(), busy: false, failed: false, off: false }));
  const [again, setAgain] = useState(0);
  const key = urls?.join(" ") || "";
  useEffect(() => {
    if (!key) return;
    let live = true;
    const all = key.split(" "), had = kept(), fresh = !again && !!had && Date.now() - had.at < FRESH_MS;
    const ask = fresh ? all.filter(u => !had.results.some(r => r.url === u)) : all;
    if (!ask.length) { setState({ kept: had, busy: false, failed: false, off: false }); return; }
    setState(s => ({ ...s, busy: true, failed: false }));
    void (async () => {
      const results = fresh ? [...had.results] : [];
      try {
        for (let i = 0; i < ask.length; i += MAX_INSPECT) {
          const a = await googleAnalyticsApi.searchConsoleInspect(ask.slice(i, i + MAX_INSPECT));
          if (!a.connected) { if (live) setState({ kept: null, busy: false, failed: false, off: true }); return; }
          if (!a.results) throw new Error(a.error || "No answer");
          results.push(...a.results);
        }
        const next = { at: fresh ? had.at : Date.now(), results };
        // A page Google didn't answer for is asked about again next time.
        try { localStorage.setItem(KEY, JSON.stringify({ ...next, results: results.filter(r => !r.error) })); } catch { /* private mode */ }
        if (live) setState({ kept: next, busy: false, failed: false, off: false });
      } catch { if (live) setState(s => ({ ...s, busy: false, failed: true })); }
    })();
    return () => { live = false; };
  }, [key, again]);
  return { ...state, check: () => setAgain(n => n + 1) };
}
export type OnGoogleState = ReturnType<typeof useOnGoogle>;

export const checked = (at: number) => {
  const day = (t: number) => new Date(t).toDateString();
  return day(at) === day(Date.now()) ? "Checked today" : day(at) === day(Date.now() - 864e5) ? "Checked yesterday" : `Checked ${new Date(at).toLocaleDateString("en-CA", { month: "short", day: "numeric" })}`;
};

/** Sends an address that shows "page not found" to a page. A message when it can't be. */
export async function sendAddress(lost: LostAddress, to: string): Promise<string> {
  try {
    // Read again: Settings may have changed the list since this page opened, and saving replaces all of it.
    const saved = await adminApi.getRedirects(), problem = redirectProblem({ from: lost.path, to }, saved);
    if (problem) return problem;
    await adminApi.saveRedirects([...saved, { from: lost.path, to }]);
    return "";
  } catch { return "That couldn’t be saved. Check your connection and try again."; }
}

type Asked<T> = { data: T | null; failed: boolean; retry: () => void };
/** Loads once per `key` (nothing while it is null) and keeps the last answer on screen until the next one is in. */
function useAsked<T>(key: string | null, load: () => Promise<T>, clear = false): Asked<T> {
  const [state, setState] = useState<{ data: T | null; failed: boolean }>({ data: null, failed: false });
  const [attempt, setAttempt] = useState(0);
  const latest = useRef(load);
  latest.current = load;
  useEffect(() => {
    if (key === null) return;
    let live = true;
    setState(s => ({ data: clear ? null : s.data, failed: false }));
    latest.current().then(data => { if (live) setState({ data, failed: false }); }, () => { if (live) setState(s => ({ data: s.data, failed: true })); });
    return () => { live = false; };
  }, [key, attempt, clear]);
  return { ...state, retry: () => setAttempt(n => n + 1) };
}

/** `days`: how far back. `shopKey` changes when the books should be read again. */
export function useSeo(days: number, shopKey: string) {
  const range = useMemo(() => seoRange(days), [days]), soldIn = useMemo(() => seoRange(days, Date.now(), 0), [days]);

  // Books, pages and the shop's own words: read fresh, so a page edited in Studio counts on the way back.
  const shopAsked = useAsked(shopKey, async () => {
    const [books, pages, settings] = await Promise.all([adminApi.getAllBooks(), adminApi.getPages(), adminApi.getSettings()]);
    return { books, pages, settings };
  });
  const loaded = shopAsked.data;
  const shop = useMemo<ClimbShop | null>(() => (loaded ? { books: loaded.books, pages: loaded.pages, design: loaded.settings?.design || {}, about: loaded.settings?.info?.description } : null), [loaded]);

  const google = useAsked(`google ${days}`, () => googleAnalyticsApi.searchConsoleDays(range), true);
  const answer = google.data, report = answer?.connected ? answer.report : undefined, off = !!answer && !report;
  const orders = useAsked("orders", () => getOrdersCached({ scope: "all" }));
  const visitors = useAsked(`visitors ${days}`, () => googleAnalyticsApi.report(soldIn));
  const redirects = useAsked("redirects", () => adminApi.getRedirects());

  // Each opening looks at every page's Google words, so a change made anywhere is noted; the first look only starts the watch.
  const [changes, setChanges] = useState<{ list: WordsChange[] | null; failed: boolean }>({ list: null, failed: false });
  const [noteAgain, setNoteAgain] = useState(0);
  useEffect(() => {
    if (!loaded) return;
    let live = true;
    noteWords([...shopMarks(loaded.settings), ...loaded.books.map((b: any) => bookMark(b)), ...loaded.pages.map((p: any) => pageMark(p))])
      .then(r => { if (live) setChanges({ list: r.changes, failed: false }); }, () => { if (live) setChanges({ list: null, failed: true }); });
    return () => { live = false; };
  }, [loaded, noteAgain]);
  const changed = useMemo(() => changes.list || [], [changes.list]);
  const from = off ? null : visitsFrom(changed);
  const visits = useAsked(from && report ? `visits ${from}` : null, async () => (await googleAnalyticsApi.searchConsoleVisits(from!, seoRange(1).endDate)).visits || Promise.reject(new Error("No answer")));

  const rows = useMemo(() => (shop && (report || off || google.failed) ? seoRows(shop, report || null, changed) : null), [shop, report, off, google.failed, changed]);
  const urls = useMemo(() => (rows ? rows.map(r => r.url).sort() : null), [rows]);
  const listed = useOnGoogle(off ? null : urls);
  const lost = useMemo(() => (rows && redirects.data ? lostAddresses(visitors.data?.report, rows, redirects.data, [...OWN_HOSTS, window.location.host]) : null), [rows, redirects.data, visitors.data]);
  const sales = useMemo(() => (orders.data && shop && rows ? googleSales(orders.data, rows, shop, soldIn) : null), [orders.data, shop, rows, soldIn]);
  const results = useMemo(() => (shop && changes.list && (!from || visits.data || off) ? changeResults(changes.list, visits.data, shop) : null), [shop, changes.list, from, visits.data, off]);

  return { range, shopAsked, shop, loaded, google, answer, report, off, orders, visitors, redirects, changes, changed, again: () => setNoteAgain(n => n + 1), visits, from, rows, listed, lost, sales, results };
}
