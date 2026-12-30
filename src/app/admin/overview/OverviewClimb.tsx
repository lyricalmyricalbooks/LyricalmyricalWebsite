// Overview › Search & site health › Climb higher on Google: the searches where the shop comes 5th to 20th, and what each
// page still lacks. The rules are in searchClimb.ts; always the last 90 days, whatever period the page shows.
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { ArrowDown, ArrowUp, Check, FileText, House, LayoutGrid } from "lucide-react";
import { adminApi } from "../api";
import { Dialog, SecondaryButton } from "../riso/components";
import { useSearchConsole } from "./OverviewMarketingExtras";
import { CoverBlock, Failed, Wait } from "./OverviewPageParts";
import type { PagesInput } from "./OverviewPages";
import { climbRange, climbs, type Climb } from "./searchClimb";

const TITLE = "Climb higher on Google";
const SHOWN = 3;
const MARK = { home: House, page: FileText, collection: LayoutGrid } as const;
const nth = (n: number) => `${n}${n > 10 && n < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"}`;
/** How far along the line from 20th to 1st. */
const along = (place: number) => `${((20 - place) / 19) * 100}%`;

function usePages() {
  const [pages, setPages] = useState<any[] | null | undefined>(undefined);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setPages(undefined);
    // Never kept from an earlier visit: a page edited in Studio must tick its step on the way back.
    adminApi.getPages()
      .then(p => { if (live) setPages(p); }).catch(() => { if (live) setPages(null); });
    return () => { live = false; };
  }, [attempt]);
  return { pages, retry: () => setAttempt(a => a + 1) };
}

export function ClimbHigher({ input }: { input: PagesInput }) {
  const [range] = useState(() => climbRange());
  const { state, retry } = useSearchConsole(range, true);
  const { pages, retry: retryPages } = usePages();
  const [all, setAll] = useState(false);
  const { books, booksFailed, design, about } = input;
  const answer = state.status === "done" ? state.answer : null, report = answer?.connected ? answer.report : undefined;
  const list = useMemo(() => (report?.pageWords && books && pages && design ? climbs(report, { books, pages, design, about }) : null), [report, books, pages, design, about]);
  // Not connected: "Found on Google" just above already says so and has the button.
  if (answer && !answer.connected) return null;

  const failed = state.status === "error" || (answer && !report?.pageWords) || pages === null || booksFailed || design === null;
  const again = () => { retry(); if (pages === null) retryPages(); if (booksFailed || design === null) input.onRetry(); };
  const open = (c: Climb) => {
    setAll(false);
    if ("hash" in c.open) window.location.hash = c.open.hash; else input.onEditBook?.(c.open.bookId, c.open.tab);
  };
  const cards = (rows: Climb[]) => <ul className="ovp-climbs">{rows.map(c => <Card key={c.words} climb={c} onOpen={() => open(c)} />)}</ul>;
  return (<>
    <section className="ovp-card ovp-climb" aria-label={TITLE}>
      <div className="ovp-card-head"><h2 className="ovp-h2">{TITLE}</h2><span className="ovp-muted ovp-small">Almost on page one, or near its top. Last 90 days</span></div>
      {failed ? <Failed what="These searches" onRetry={again} /> : !list ? <Wait>Asking Google…</Wait> : !list.length ? <Wait>No search is close to the top just now. New ones appear here as more people see the shop.</Wait> : (
        <>
          {cards(list.slice(0, SHOWN))}
          {list.length > SHOWN && <div className="ovp-climb-foot"><SecondaryButton size="sm" onClick={() => setAll(true)}>See all {list.length}</SecondaryButton></div>}
        </>
      )}
    </section>
    {list && <Dialog open={all} onClose={() => setAll(false)} title={TITLE} size="lg">{cards(list)}</Dialog>}
  </>);
}

function Card({ climb: c, onOpen }: { climb: Climb; onOpen: () => void }) {
  const { page } = c, Mark = page.kind === "book" || page.kind === "artist" ? null : MARK[page.kind];
  const places = Math.abs(c.moved), label = !("hash" in c.open) ? "Open the book" : c.open.hash.startsWith("#settings") ? "Open settings" : "Open in Studio";
  return (
    <li>
      <div className="ovp-climb-top">
        <h3>{c.words}</h3>
        <span>
          <strong>{nth(c.place)}</strong>
          {c.moved !== 0 && <small data-down={c.moved < 0 || undefined}>{c.moved > 0 ? <ArrowUp size={14} strokeWidth={2.6} aria-hidden="true" /> : <ArrowDown size={14} strokeWidth={2.6} aria-hidden="true" />}{places}<span className="sr-only"> {places === 1 ? "place" : "places"} {c.moved > 0 ? "up" : "down"} on the 90 days before</span></small>}
        </span>
      </div>
      <div className="ovp-ladder" style={{ "--at": along(c.place), "--page": along(10) } as CSSProperties} aria-hidden="true"><span><i /><b /></span><p><span>20th</span><span>Page one</span><span>1st</span></p></div>
      <div className="ovp-climb-page">
        {Mark ? <span className="cb-mark" data-tint="lilac" aria-hidden="true"><Mark size={18} /></span> : <CoverBlock book={page.book} title={page.name} size="sm" />}
        <span><b>{page.name}</b><small>Seen {c.seen.toLocaleString()} times</small></span>
      </div>
      <ul className="ovp-climb-steps">
        {c.steps.map(s => <li key={s.id} data-done={s.done || undefined}><i aria-hidden="true">{s.done && <Check size={12} strokeWidth={3.2} />}</i><span>{s.done && <span className="sr-only">Done: </span>}{s.text}</span></li>)}
      </ul>
      {c.done && <p className="ovp-climb-done">All done here. A link from another website helps most now.</p>}
      <SecondaryButton size="sm" onClick={onOpen} aria-label={`${label}: ${page.name}`}>{label}</SecondaryButton>
    </li>
  );
}
