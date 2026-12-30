// Promote › SEO (30 December 2026, owner-approved plan with pictures): everything about being found on Google in one
// place. This file loads and lays out; the rules are in seoPages.ts and overview/searchClimb.ts, the record of changed
// Google words in seoWords.ts and seoChangesStore.ts. Nothing here changes a shop page by itself.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { adminApi } from "../api";
import type { BookTab } from "../BookEditor";
import { GoogleIndexDialog } from "../GoogleIndexDialog";
import { SeoAuditDialog } from "../SeoAuditDialog";
import { googleAnalyticsApi } from "../googleAnalytics";
import { getOrdersCached } from "../ordersCache";
import { ActionMenu } from "../riso/components";
import { ClimbHigher } from "../overview/OverviewClimb";
import { Failed } from "../overview/OverviewPageParts";
import { OWN_HOSTS } from "../overview/overviewVisitorEvents";
import type { ClimbOpen, ClimbShop } from "../overview/searchClimb";
import { CanGoogleFind, SalesFromGoogle, useOnGoogle } from "./SeoFound";
import { Figures, NextFix } from "./SeoFigures";
import { DidItHelp, WhatPeopleTyped, YourPages } from "./SeoLists";
import { noteWords } from "./seoChangesStore";
import { changeResults, googleSales, lostAddresses, PERIODS, seoRange, seoRows, visitsFrom, type SeoRow } from "./seoPages";
import { bookMark, pageMark, shopMarks, type WordsChange } from "./seoWords";
import "../overview/overviewPages.css";
import "./seoPage.css";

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

export function SeoPage({ onEditBook, booksSaved, onSetUp }: { onEditBook: (book: any, tab?: BookTab) => void; /** Goes up after a book is saved. */ booksSaved: number; onSetUp: () => void }) {
  const [days, setDays] = useState(28), [tool, setTool] = useState<"audit" | "index" | null>(null);
  const range = useMemo(() => seoRange(days), [days]), soldIn = useMemo(() => seoRange(days, Date.now(), 0), [days]);

  // Books, pages and the shop's own words: read fresh, so a page edited in Studio counts on the way back.
  const shopAsked = useAsked(`shop ${booksSaved}`, async () => {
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

  const request = useRef(0);
  const editBook = useCallback(async (id: string, tab?: BookTab) => {
    const mine = ++request.current;
    try {
      const book = await adminApi.getBook(id);
      if (mine !== request.current) return;
      if (book) onEditBook(book, tab); else toast.error("That book isn’t on the website any more.");
    } catch { if (mine === request.current) toast.error("That book couldn’t be opened. Try again."); }
  }, [onEditBook]);
  const open = (to: ClimbOpen) => { if ("hash" in to) window.location.hash = to.hash; else void editBook(to.bookId, to.tab); };
  const openRow = (row: SeoRow) => open(row.open);

  if (shopAsked.failed && !loaded) return <div className="ovp-page seo"><section className="ovp-card"><Failed what="Your books and pages" onRetry={shopAsked.retry} /></section></div>;
  return (
    <div className="ovp-page seo">
      <div className="seo-bar">
        <select className="seo-period" aria-label="Period" value={days} onChange={e => setDays(Number(e.target.value))}>{PERIODS.map(p => <option key={p.days} value={p.days}>{p.label}</option>)}</select>
        {!off && <span className="ovp-muted ovp-small">Google runs two to three days behind</span>}
        <ActionMenu label="More SEO tools" actions={[
          { label: "SEO audit", onSelect: () => setTool("audit") },
          { label: "Google indexing", onSelect: () => setTool("index") },
          ...(off ? [] : [{ label: "Check Google’s list again", onSelect: listed.check }]),
        ]} />
      </div>
      <div className="ovp-row ovp-row-21">
        <Figures answer={answer} failed={google.failed} range={range} days={days} changes={changed} onRetry={google.retry} onSetUp={onSetUp} />
        <NextFix row={rows ? (rows[0]?.fixes.length ? rows[0] : undefined) : null} onOpen={openRow} />
      </div>
      <div className="ovp-row ovp-row-11">
        <CanGoogleFind rows={rows} google={off ? { ...listed, kept: null, busy: false, off: true } : listed} lost={lost} lostFailed={visitors.failed || redirects.failed} onSent={() => { redirects.retry(); toast.success("Saved. People who open that address land on the page."); }} />
        <SalesFromGoogle sales={sales} failed={orders.failed && !orders.data} days={days} onRetry={orders.retry} />
      </div>
      <ClimbHigher shop={shop} shopFailed={false} onRetry={shopAsked.retry} onOpen={open} />
      {!off && <div className="ovp-row ovp-row-11">
        <WhatPeopleTyped queries={report?.queries || null} failed={google.failed} onRetry={google.retry} />
        <DidItHelp results={results} rows={rows || []} failed={changes.failed || visits.failed || (google.failed && !!from)} onRetry={() => { if (changes.failed) setNoteAgain(n => n + 1); else if (google.failed) google.retry(); else visits.retry(); }} />
      </div>}
      <YourPages rows={rows} onOpen={openRow} />
      <SeoAuditDialog open={tool === "audit"} onClose={() => setTool(null)} books={loaded?.books || []} onEditBook={(b: any) => { setTool(null); void editBook(b.id, "seo"); }} />
      <GoogleIndexDialog open={tool === "index"} onClose={() => setTool(null)} books={loaded?.books || []} />
    </div>
  );
}
