// Overview › Customers as a designed page (23 December 2026): who buys, who comes back, the bags people left, newsletter
// sign-ups and reviews. Orders, sign-ups and reviews are the board's; the saved carts share the widgets' one read.
import { useMemo } from "react";
import { Clock3, RotateCcw, Star, UserRound } from "lucide-react";
import { Avatar, ShareBar, type Tint } from "../riso/bento";
import { buildCustomers, customerStats, SEGMENT_LABELS } from "../customerInsights";
import { newVsReturningRevenue, repeatTiming } from "./overviewCohorts";
import { newsletterWeeks } from "./overviewSignals";
import { cartRecovery, cartRows } from "./overviewTraffic";
import { useSavedCarts } from "./OverviewCustomers";
import { CoverBlock, Failed, Mono, Wait } from "./OverviewPageParts";
import { moneyFigure } from "./OverviewParts";
import type { PagesInput } from "./OverviewPages";

export type PeopleInput = {
  /** Goes up on Refresh, so the carts are asked for again. */
  reloadKey: number;
  mix: { total: number; returning: number; fresh: number; returningRate: number } | null;
  startKey: string; startMs: number;
  reviews: { pending: number; approved: number; average: number | null } | null;
  subs: { total: number; added: number } | null;
  audienceFailed: boolean;
  newsletter: { subscribers: any[]; pending: any[] } | null;
};

const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
const wholeMoney = (n: number) => `CA$${Math.round(n).toLocaleString()}`;
const ago = (days: number) => (days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`);
const SEGMENT_TINT: Record<string, Tint> = { vip: "mint", "vip-lapsed": "apricot", returning: "sky", new: "lilac", "at-risk": "apricot" };

function Tile({ label, value, foot, icon: Icon, tint }: { label: string; value: string; foot: string; icon: typeof Star; tint: Tint }) {
  return (
    <article className="ovp-card ovp-kpi ovp-kpi-plain" data-tint={tint}>
      <div className="ovp-kpi-top"><Mono>{label}</Mono><span className="cb-tile-icon" aria-hidden="true"><Icon size={18} /></span></div>
      <div className="ovp-kpi-value">{value}</div>
      <p className="ovp-kpi-foot">{foot}</p>
    </article>
  );
}

export function Customers({ input }: { input: PagesInput }) {
  const { people, paid, current, money } = input;
  const go = (tab: string) => () => input.setActiveTab?.(tab);
  const customers = useMemo(() => (paid ? buildCustomers(paid) : null), [paid]);
  const stats = useMemo(() => (customers ? customerStats(customers) : null), [customers]);
  const top = useMemo(() => (customers ? customers.filter(c => c.totalSpent > 0).sort((a, b) => b.totalSpent - a.totalSpent).slice(0, 6) : null), [customers]);
  const timing = useMemo(() => (paid ? repeatTiming(paid) : null), [paid]);
  const split = useMemo(() => (paid && current ? newVsReturningRevenue(paid, current, people.startKey) : null), [paid, current, people.startKey]);
  const wait = input.ordersFailed ? "—" : "…";
  const waitFoot = input.ordersFailed ? "Orders could not be loaded" : "Loading…";
  return (
    <>
      <div className="ovp-kpis">
        <article className="ovp-card ovp-hero">
          <Mono>Spent by returning readers</Mono>
          <div>
            <div className="ovp-hero-value">{split ? moneyFigure(split.returning) : wait}</div>
            <div className="ovp-hero-delta">{split ? (split.returning + split.fresh > 0 ? `${Math.round(split.returningShare)}% of ${money(split.returning + split.fresh)} in sales` : "No sales in this period") : waitFoot}</div>
          </div>
          {split && split.returning + split.fresh > 0 && (
            <div className="ovp-ink ovp-split">
              <ShareBar parts={[{ label: "Returning", value: split.returning, tint: "mint" }, { label: "New", value: split.fresh, tint: "sky" }]} />
              <dl className="ovp-money-rows"><div data-tint="mint"><dt>Returning</dt><dd>{money(split.returning)}</dd></div><div data-tint="sky"><dt>New readers</dt><dd>{money(split.fresh)}</dd></div></dl>
            </div>
          )}
        </article>
        <Tile label="Returning readers" icon={RotateCcw} tint="mint" value={people.mix ? `${Math.round(people.mix.returningRate)}%` : wait}
          foot={people.mix ? `${people.mix.returning} came back, ${people.mix.fresh} new` : waitFoot} />
        <Tile label="Bought again" icon={Clock3} tint="sky" value={stats ? `${Math.round(stats.repeatRate * 100)}%` : wait}
          foot={!stats || !timing ? waitFoot : timing.medianDays === null ? `${stats.repeat} of ${stats.total} readers ever` : `Usually after ${count(timing.medianDays, "day")}${timing.within90Rate === null ? "" : `, ${Math.round(timing.within90Rate)}% within 90 days`}`} />
        <Tile label="Worth per reader" icon={UserRound} tint="apricot" value={stats ? wholeMoney(stats.avgLtv) : wait} foot={stats ? `Average of ${count(stats.total, "reader")}, all time` : waitFoot} />
      </div>

      <div className="ovp-row ovp-row-21">
        <section className="ovp-card" aria-label="Best readers">
          <div className="ovp-card-head"><h2 className="ovp-h2">Best readers</h2><button type="button" className="ovp-link" onClick={go("customers")}>All customers</button></div>
          {input.ordersFailed ? <Failed what="Orders" onRetry={input.onRetry} /> : !top ? <Wait /> : top.length === 0 ? <Wait>Readers appear here after their first paid order.</Wait> : (
            <ol className="ovp-people">
              {top.map(c => (
                <li key={c.key} data-tint={SEGMENT_TINT[c.segment]}>
                  <Avatar name={c.name || c.email} />
                  <span className="ovp-book-text">
                    <span className="ovp-book-title">{c.name || c.email}</span>
                    <span className="ovp-book-sub">{[c.city || c.country, count(c.orderCount, "order"), ago(c.daysSinceLast)].filter(Boolean).join(" · ")}</span>
                    <span className="ovp-people-bar" aria-hidden="true"><span style={{ width: `${Math.max(3, (c.totalSpent / top[0].totalSpent) * 100)}%` }} /></span>
                  </span>
                  <span className="ovp-people-end"><b>{money(c.totalSpent)}</b><span className="ovp-people-tag">{SEGMENT_LABELS[c.segment]}</span></span>
                </li>
              ))}
            </ol>
          )}
        </section>
        <Bags input={input} />
      </div>

      <div className="ovp-row ovp-row-21">
        <Newsletter people={people} onRetry={input.onRetry} open={go("newsletter")} />
        <article className="ovp-card ovp-reviews" data-tint="lilac">
          <div className="ovp-kpi-top"><h2 className="ovp-h2">Reviews</h2><span className="cb-tile-icon" aria-hidden="true"><Star size={18} /></span></div>
          {!people.reviews ? (people.audienceFailed ? <Failed what="Reviews" onRetry={input.onRetry} /> : <Wait />) : (
            <>
              <div className="ovp-kpi-value">{people.reviews.average === null ? "None yet" : people.reviews.average.toFixed(1)}</div>
              {people.reviews.average !== null && <Stars value={people.reviews.average} />}
              <p className="ovp-kpi-foot">{people.reviews.approved > 0 ? `From ${count(people.reviews.approved, "review")} on the shop` : "Approved reviews are averaged here"}</p>
              <button type="button" className="ovp-lead-go" onClick={go("reviews")}>{people.reviews.pending > 0 ? `Read ${people.reviews.pending} waiting` : "Open reviews"}</button>
            </>
          )}
        </article>
      </div>
    </>
  );
}

function Stars({ value }: { value: number }) {
  return (
    <span className="ovp-stars" role="img" aria-label={`${value.toFixed(1)} out of 5`}>
      {(["none", "currentColor"] as const).map(fill => (
        <span key={fill} aria-hidden="true" style={fill === "none" ? undefined : { clipPath: `inset(0 ${100 - (value / 5) * 100}% 0 0)` }}>{[1, 2, 3, 4, 5].map(n => <Star key={n} size={22} fill={fill} />)}</span>
      ))}
    </span>
  );
}

/** Bags left at checkout with an email address, started in this period: what they were worth and the newest still waiting. */
function Bags({ input }: { input: PagesInput }) {
  const { people, money, paid } = input;
  const { carts, retry } = useSavedCarts();
  const sum = useMemo(() => (carts.rows && people.startMs ? cartRecovery(carts.rows, people.startMs) : null), [carts.rows, people.startMs]);
  const waiting = useMemo(() => (carts.rows && people.startMs ? cartRows(carts.rows, people.startMs, paid || []).filter(c => !c.recovered).slice(0, 4) : []), [carts.rows, people.startMs, paid]);
  const bookOf = (title: string) => (input.books || []).find(b => b.title === title);
  return (
    <section className="ovp-card ovp-bags" aria-label="Bags left behind">
      <h2 className="ovp-h2">Bags left behind</h2>
      {carts.error ? <Failed what="Saved bags" onRetry={retry} /> : !sum ? <Wait /> : sum.total === 0 ? <Wait>Nobody left a bag in this period.</Wait> : (
        <>
          <div><div className="ovp-kpi-value">{moneyFigure(sum.openValue)}</div><p className="ovp-kpi-foot">still in {count(sum.total - sum.recovered, "bag")}</p></div>
          <ShareBar parts={[{ label: "Came back", value: sum.recovered, tint: "mint" }, { label: "Waiting", value: sum.total - sum.recovered, tint: "apricot" }]} />
          <dl className="ovp-money-rows">
            <div data-tint="mint"><dt>Came back and bought</dt><dd>{sum.recovered}</dd></div>
            <div data-tint="apricot"><dt>Still waiting</dt><dd>{sum.total - sum.recovered}</dd></div>
          </dl>
          {waiting.length > 0 && (
            <ul className="ovp-bag-list" aria-label="Newest bags still waiting">
              {waiting.map(c => {
                const first = c.books[0]?.title || "Books";
                return (
                  <li key={c.id || c.email}>
                    <CoverBlock book={bookOf(first)} title={first} size="sm" />
                    <span className="ovp-book-text"><span className="ovp-book-title">{c.name || c.email}</span><span className="ovp-book-sub">{first}{c.books.length > 1 ? ` and ${c.books.length - 1} more` : ""}</span></span>
                    <b>{money(c.value)}</b>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function Newsletter({ people, onRetry, open }: { people: PeopleInput; onRetry: () => void; open: () => void }) {
  const weeks = useMemo(() => (people.newsletter ? newsletterWeeks(people.newsletter.subscribers, people.newsletter.pending) : null), [people.newsletter]);
  const top = Math.max(1, ...(weeks || []).map(w => w.confirmed + w.waiting));
  const waiting = (weeks || []).reduce((s, w) => s + w.waiting, 0);
  const confirmed = (weeks || []).reduce((s, w) => s + w.confirmed, 0);
  return (
    <section className="ovp-card ovp-news" aria-label="Newsletter">
      <div className="ovp-card-head"><h2 className="ovp-h2">Newsletter</h2><button type="button" className="ovp-link" onClick={open}>Open newsletter</button></div>
      {people.audienceFailed && !weeks ? <Failed what="Sign-ups" onRetry={onRetry} /> : !weeks || !people.subs ? <Wait /> : (
        <>
          <div className="ovp-trend-big"><span className="ovp-kpi-value">{people.subs.total.toLocaleString()}</span><span className="ovp-news-words">{people.subs.total === 1 ? "subscriber" : "subscribers"}, {people.subs.added} new in this period</span></div>
          <ol className="ovp-weeks" aria-label="Sign-ups by week">
            {weeks.map(w => (
              <li key={w.week}>
                <span className="ovp-weeks-n">{w.confirmed + w.waiting || ""}</span>
                <span className="ovp-weeks-col" aria-hidden="true">
                  {w.waiting > 0 && <span data-part="waiting" style={{ height: `${(w.waiting / top) * 100}%` }} />}
                  {w.confirmed > 0 && <span style={{ height: `${(w.confirmed / top) * 100}%` }} />}
                </span>
                <span className="ovp-weeks-label">{w.label}</span>
                <span className="sr-only">{w.confirmed} confirmed, {w.waiting} waiting to confirm</span>
              </li>
            ))}
          </ol>
          {waiting > 0 && <p className="ovp-weeks-key" data-warn={waiting > confirmed || undefined}><i aria-hidden="true" />{waiting > confirmed ? `${waiting} have not confirmed. The confirmation email may be landing in spam.` : `${waiting} still to confirm by email`}</p>}
        </>
      )}
    </section>
  );
}
