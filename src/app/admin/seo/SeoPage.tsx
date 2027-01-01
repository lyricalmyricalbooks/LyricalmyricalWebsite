// Promote › SEO (30 December 2026, owner-approved plan with pictures): everything about being found on Google in one
// place. This file loads and lays out; the rules are in seoPages.ts and overview/searchClimb.ts, the record of changed
// Google words in seoWords.ts and seoChangesStore.ts. Nothing here changes a shop page by itself.
import "../look/overview.css";
import "../look/seo.css";
import { useCallback, useRef, useState } from "react";
import toast from "react-hot-toast";
import { adminApi } from "../api";
import type { BookTab } from "../BookEditor";
import { GoogleIndexDialog } from "../GoogleIndexDialog";
import { SeoAuditDialog } from "../SeoAuditDialog";
import { ActionMenu } from "../riso/components";
import { ClimbHigher } from "../overview/OverviewClimb";
import { Failed } from "../overview/OverviewPageParts";
import type { ClimbOpen } from "../overview/searchClimb";
import { CanGoogleFind, SalesFromGoogle } from "./SeoFound";
import { Figures, NextFix } from "./SeoFigures";
import { DidItHelp, WhatPeopleTyped, YourPages } from "./SeoLists";
import { PERIODS, type SeoRow } from "./seoPages";
import { useSeo } from "./useSeo";

export function SeoPage({ onEditBook, booksSaved, onSetUp }: { onEditBook: (book: any, tab?: BookTab) => void; /** Goes up after a book is saved. */ booksSaved: number; onSetUp: () => void }) {
  const [days, setDays] = useState(28), [tool, setTool] = useState<"audit" | "index" | null>(null);
  const { range, shopAsked, shop, loaded, google, answer, report, off, orders, visitors, redirects, changes, changed, again, visits, from, rows, listed, lost, sales, results } = useSeo(days, `shop ${booksSaved}`);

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
        <DidItHelp results={results} rows={rows || []} failed={changes.failed || visits.failed || (google.failed && !!from)} onRetry={() => { if (changes.failed) again(); else if (google.failed) google.retry(); else visits.retry(); }} />
      </div>}
      <YourPages rows={rows} onOpen={openRow} />
      <SeoAuditDialog open={tool === "audit"} onClose={() => setTool(null)} books={loaded?.books || []} onEditBook={(b: any) => { setTool(null); void editBook(b.id, "seo"); }} />
      <GoogleIndexDialog open={tool === "index"} onClose={() => setTool(null)} books={loaded?.books || []} />
    </div>
  );
}
