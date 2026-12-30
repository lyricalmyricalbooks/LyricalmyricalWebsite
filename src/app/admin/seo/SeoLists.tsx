// Promote › SEO, the lower half: the searches, whether changes helped, and every page with one thing to do.
import { useState } from "react";
import { Check, FileText, House, LayoutGrid } from "lucide-react";
import { Dialog, SecondaryButton } from "../riso/components";
import type { SearchRow } from "../googleAnalytics";
import { CoverBlock, Failed, Wait } from "../overview/OverviewPageParts";
import { dayWords, type ChangeResult, type SeoRow } from "./seoPages";

const SHOWN = 6;
const MARK = { home: House, page: FileText, collection: LayoutGrid } as const;
export const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th"}`;

export function PageMark({ row, name = "" }: { row?: SeoRow; name?: string }) {
  if (row && (row.kind === "book" || row.kind === "artist")) return <CoverBlock book={row.book} title={row.name} size="sm" />;
  const Mark = row ? MARK[row.kind as keyof typeof MARK] : FileText;
  return <span className="cb-mark" data-tint="lilac" aria-hidden="true" title={name || undefined}><Mark size={18} /></span>;
}

export function WhatPeopleTyped({ queries, failed, onRetry }: { /** Null while Google is asked. */ queries: SearchRow[] | null; failed: boolean; onRetry: () => void }) {
  const [all, setAll] = useState(false);
  const table = (rows: SearchRow[]) => (
    <table className="seo-words"><thead><tr><th scope="col">Search</th><th scope="col">Your place</th><th scope="col">Seen</th><th scope="col">Opened</th></tr></thead><tbody>
      {rows.map(q => { const place = Math.max(1, Math.round(q.position)); return <tr key={q.key}><th scope="row">{q.key}</th><td><span data-top={place <= 10 || undefined}>{nth(place)}</span></td><td>{q.impressions.toLocaleString()}</td><td>{q.clicks.toLocaleString()}</td></tr>; })}
    </tbody></table>
  );
  return (
    <section className="ovp-card" aria-label="What people typed">
      <div className="ovp-card-head"><h2 className="ovp-h2">What people typed</h2></div>
      {failed ? <Failed what="These searches" onRetry={onRetry} /> : !queries ? <Wait>Asking Google…</Wait> : !queries.length ? <Wait>Google lists searches once enough people see the shop.</Wait> : <>
        {table(queries.slice(0, SHOWN))}
        {queries.length > SHOWN && <div className="ovp-climb-foot"><SecondaryButton size="sm" onClick={() => setAll(true)}>See all {queries.length.toLocaleString()}</SecondaryButton></div>}
        <Dialog open={all} onClose={() => setAll(false)} title="What people typed" size="lg">{table(queries)}</Dialog>
      </>}
    </section>
  );
}

export function DidItHelp({ results, rows, failed, onRetry }: { /** Null while loading. */ results: ChangeResult[] | null; rows: SeoRow[]; failed: boolean; onRetry: () => void }) {
  const [all, setAll] = useState(false);
  const done = (results || []).flatMap(r => (r.visits ? [r.visits] : [])), more = done.reduce((n, v) => n + v.after - v.before, 0), most = Math.max(1, ...done.flatMap(v => [v.before, v.after]));
  const first = Math.min(...(results || []).map(r => r.wait));
  return (
    <section className="ovp-card" aria-label="Did your changes help?">
      <div className="ovp-card-head"><h2 className="ovp-h2">Did your changes help?</h2><span className="ovp-muted ovp-small">Four weeks before and after</span></div>
      {failed ? <Failed what="Your changes" onRetry={onRetry} /> : !results ? <Wait /> : !results.length ? <Wait>Change a page’s Google title or description, and four weeks later this shows whether more people came.</Wait> : <>
        <p className="seo-big">{!done.length ? (first > 0 ? `First answer in ${first} ${first === 1 ? "day" : "days"}` : "Waiting for Google’s count") : more === 0 ? "No change in visits yet" : `${Math.abs(more).toLocaleString()} ${more > 0 ? "more" : "fewer"} ${Math.abs(more) === 1 ? "visit" : "visits"} from Google`}</p>
        <ul className="seo-list seo-res">
          {(all ? results : results.slice(0, 5)).map(r => <li key={`${r.key} ${r.day}`}><PageMark row={rows.find(x => x.key === r.key)} /><span><b>{r.name}</b><small>Changed {dayWords(r.day)}</small></span>
            {r.visits ? <span className="seo-bars"><span><i data-was="" style={{ width: `${(r.visits.before / most) * 80}%` }} aria-hidden="true" /><em><span className="sr-only">Visits before: </span>{r.visits.before}</em></span><span><i style={{ width: `${(r.visits.after / most) * 80}%` }} aria-hidden="true" /><em><span className="sr-only">Visits after: </span>{r.visits.after}</em></span></span>
              : <small className="seo-wait">{r.wait > 0 ? `Ready in ${r.wait} ${r.wait === 1 ? "day" : "days"}` : "Not counted yet"}</small>}</li>)}
        </ul>
        {results.length > 5 && !all && <div className="ovp-climb-foot"><SecondaryButton size="sm" onClick={() => setAll(true)}>Show all {results.length}</SecondaryButton></div>}
      </>}
    </section>
  );
}

export function YourPages({ rows, onOpen }: { rows: SeoRow[] | null; onOpen: (row: SeoRow) => void }) {
  const [only, setOnly] = useState(false), [all, setAll] = useState(false);
  const fix = (rows || []).filter(r => r.fixes.length), list = only ? fix : rows || [], counted = !!rows?.some(r => r.seen !== null);
  return (
    <section className="ovp-card" aria-label="Your pages">
      <div className="ovp-card-head"><h2 className="ovp-h2">Your pages</h2>{rows && <span className="ovp-tabs" role="group" aria-label="Which pages"><button type="button" className="ovp-tab" aria-pressed={only} onClick={() => setOnly(true)}>To fix {fix.length}</button><button type="button" className="ovp-tab" aria-pressed={!only} onClick={() => setOnly(false)}>All {rows.length}</button></span>}</div>
      {!rows ? <Wait>Looking through your pages…</Wait> : !list.length ? <Wait>Nothing to fix. Every page has what Google looks for.</Wait> : (
        <div className="seo-pages" data-plain={!counted || undefined}>
          {counted && <div className="seo-ph" aria-hidden="true"><span /><span>Seen</span><span>Opened</span><span /></div>}
          <ul>{(all ? list : list.slice(0, SHOWN)).map(r => { const f = r.fixes[0]; return (
            <li className="seo-pr" key={r.key}>
              <span className="seo-pn"><PageMark row={r} /><span><b>{r.name}</b><small data-ok={!f || undefined}>{!f && <Check size={13} strokeWidth={3} aria-hidden="true" />}{f ? f.says : "Ready"}{r.fixes.length > 1 && `, and ${r.fixes.length - 1} more`}</small></span></span>
              {counted && <><span><span className="seo-plabel">Seen </span>{r.seen!.toLocaleString()}</span><span><span className="seo-plabel">Opened </span>{r.opened!.toLocaleString()}</span></>}
              <SecondaryButton size="sm" aria-label={`${f?.button || "Open"}: ${r.name}`} onClick={() => onOpen(r)}>{f?.button || "Open"}</SecondaryButton>
            </li>); })}</ul>
        </div>
      )}
      {list.length > SHOWN && !all && <div className="ovp-climb-foot"><SecondaryButton size="sm" onClick={() => setAll(true)}>Show all {list.length}</SecondaryButton></div>}
    </section>
  );
}
