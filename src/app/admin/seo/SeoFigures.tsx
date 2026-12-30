// Promote › SEO, the top of the page: Google's figures over time, and the one page worth fixing next.
import { useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import { PrimaryButton } from "../riso/components";
import { GhostLine } from "../riso/drawn";
import type { Ga4Range, SearchConsoleAnswer } from "../googleAnalytics";
import { CoverBlock, Failed, Pill } from "../overview/OverviewPageParts";
import { TrendChart } from "../overview/OverviewTrend";
import { percentChange } from "../overview/overviewPages";
import { figurePoints, PERIODS, pressLead, whyNext, type Figure, type SeoRow } from "./seoPages";
import type { WordsChange } from "./seoWords";

type Report = NonNullable<SearchConsoleAnswer["report"]>;
const TABS: { id: Figure; label: string }[] = [{ id: "opened", label: "Opened your shop" }, { id: "seen", label: "Seen on Google" }, { id: "rate", label: "Opened, of 100 who saw it" }];
const whole = (v: number) => Math.round(v).toLocaleString(), one = (v: number) => (+v.toFixed(1)).toLocaleString();

export function Figures({ answer, failed, range, days, changes, onRetry, onSetUp }: {
  /** Null while Google is asked. */ answer: SearchConsoleAnswer | null; failed: boolean; range: Ga4Range; days: number; changes: WordsChange[]; onRetry: () => void; onSetUp: () => void;
}) {
  const [figure, setFigure] = useState<Figure>("opened");
  const report: Report | undefined = answer?.connected ? answer.report : undefined, daily = report?.days;
  const chart = useMemo(() => (daily ? figurePoints(daily, range, figure, changes) : null), [daily, range, figure, changes]);
  if (answer && !report) {
    return (
      <section className="ovp-card seo-connect" aria-label="Connect Google">
        <span className="cb-mark" data-tint="sky" aria-hidden="true"><Search size={18} /></span>
        <h2 className="seo-big">See how people find you on Google</h2>
        <p>Connect Google Search Console to see what people type, how often your shop is seen, and how many open it. The rest of this page works without it.</p>
        <PrimaryButton onClick={onSetUp}>Set up</PrimaryButton>
      </section>
    );
  }
  const now = report?.totals.current, before = report?.totals.previous, period = PERIODS.find(p => p.days === days)!;
  const pair = (id: Figure) => (now && before ? id === "opened" ? [now.clicks, before.clicks] : id === "seen" ? [now.impressions, before.impressions] : [now.ctr, before.ctr] : null);
  const compare = !!before?.impressions, fmt = figure === "rate" ? one : whole;
  return (
    <section className="seo-fig" aria-label="Google figures over time">
      <div className="seo-tabs" role="group" aria-label="Figure on the chart">
        {TABS.map(t => {
          const p = pair(t.id), change = p && compare ? percentChange(p[0], p[1]) : null;
          return <button type="button" key={t.id} aria-pressed={figure === t.id} onClick={() => setFigure(t.id)}><span>{t.label}</span><b>{p ? (t.id === "rate" ? one : whole)(p[0]) : failed ? "" : "…"}</b>{change && <Pill d={change} />}</button>;
        })}
      </div>
      <div className="seo-plot">
        {failed ? <Failed what="Google’s figures" onRetry={onRetry} />
          : !report ? <div className="seo-ghost" role="status"><GhostLine /><span>Asking Google…</span></div>
          : !chart ? <Failed what="The chart" onRetry={onRetry} />
          : !now?.impressions && !before?.impressions ? <div className="seo-ghost"><GhostLine /><span>Google hasn’t shown the shop in these days yet.</span></div>
          : <TrendChart plain points={chart.points} pins={chart.pins} compare={compare} fmt={v => (v === null ? "None" : fmt(v))} axis={v => (v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : figure !== "rate" && v % 1 ? "" : String(+v.toFixed(1)))}
              curName={period.label} prevName={period.before} label={`${TABS.find(t => t.id === figure)!.label}, ${period.label.toLowerCase()}. Use the arrow keys to read each point.`} />}
      </div>
      {chart && !failed && <div className="seo-key"><span><i aria-hidden="true" />{period.label}</span>{compare && <span><i data-was="" aria-hidden="true" />{period.before}</span>}</div>}
    </section>
  );
}

const PREVIEW = 155;
/** How Google shows a page: its title and description, with the press credit at the front marked. */
function GooglePreview({ row }: { row: SeoRow }) {
  const { title, description } = row.found, lead = pressLead(row);
  const text = description.length > PREVIEW ? `${description.slice(0, PREVIEW).replace(/\s+\S*$/, "")}…` : description;
  const crumb = new URL(row.url).pathname.split("/")[1];
  return (
    <figure className="seo-g" aria-label="How Google shows it">
      <div className="seo-g-site"><i aria-hidden="true">L</i><span><b>Lyricalmyrical Books</b><small>lyricalmyricalbooks.com{crumb && ` › ${crumb}`}</small></span></div>
      <div className="seo-g-page"><span><strong>{title}</strong><span className="seo-g-text">{lead ? <><mark>{lead}</mark>{text.slice(lead.length)}</> : text || "No description yet. Google picks its own words from the page."}</span></span>{row.book && <CoverBlock book={row.book} title={row.name} size="md" />}</div>
    </figure>
  );
}
export function NextFix({ row, onOpen }: { /** Null while loading, undefined when nothing stands out. */ row: SeoRow | null | undefined; onOpen: (row: SeoRow) => void }) {
  return (
    <section className="ovp-card seo-next" aria-label="Worth fixing next">
      <h2 className="ovp-h2">Worth fixing next</h2>
      {row === null ? <p role="status">Looking through your pages…</p> : !row ? (
        <div className="seo-calm"><span className="cb-tile-icon" aria-hidden="true"><Check size={18} /></span><p className="seo-big">Nothing stands out</p><p>Every page has what Google looks for. The next one shows here by itself.</p></div>
      ) : <>
        <p className="seo-big">{row.name}</p>
        <p>{whyNext(row)}</p>
        <GooglePreview row={row} />
        <PrimaryButton onClick={() => onOpen(row)}>{row.fixes[0].button}</PrimaryButton>
      </>}
    </section>
  );
}
