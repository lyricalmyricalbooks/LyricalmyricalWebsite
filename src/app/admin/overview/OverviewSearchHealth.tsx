// Overview › Search & site health as a designed page (23 December 2026): what shoppers search for, what found nothing,
// how Google shows the shop, and how fast it is for real shoppers. Google's figures share the widgets' one read.
import { useMemo } from "react";
import { Eye, Monitor, MousePointerClick, Search, SearchX, Smartphone } from "lucide-react";
import { PASS_SHARE, pageSpeedSummary, VITAL_WORDS, type DeviceSpeed } from "./overviewSignals";
import { rankMap, recordedSince, sumMap } from "./overviewTraffic";
import { useSearchConsole } from "./OverviewMarketingExtras";
import { percentChange } from "./overviewPages";
import { Failed, Mono, Pill, Wait } from "./OverviewPageParts";
import { ClimbHigher } from "./OverviewClimb";
import type { PagesInput } from "./OverviewPages";

export type SearchInput = { daily: Array<Record<string, any>> | null; dailyAll: Array<Record<string, any>>; failed: boolean };

const KINDS = ["lcp", "inp", "cls"] as const;
const LIMIT = { lcp: "2.5 seconds or less", inp: "0.2 seconds or less", cls: "Nothing jumps about" };
const DEVICE = { phone: { name: "Phones", icon: Smartphone }, computer: { name: "Computers", icon: Monitor } } as const;

/** One device's verdict: fast when every measured line passes; null while nothing was measured. */
export function speedVerdict(d: DeviceSpeed): "fast" | "slow" | null {
  const known = KINDS.map(k => d[k].passes).filter(p => p !== null);
  return known.length === 0 ? null : known.every(Boolean) ? "fast" : "slow";
}

export function SearchHealth({ input }: { input: PagesInput }) {
  const { daily, dailyAll, failed } = input.search;
  const found = useMemo(() => (daily ? sumMap(daily, "searches") : null), [daily]);
  const empty = useMemo(() => (daily ? sumMap(daily, "noResults") : null), [daily]);
  const speed = useMemo(() => (daily ? pageSpeedSummary(daily) : null), [daily]);
  const total = (m: Record<string, number> | null) => Object.values(m || {}).reduce((s, n) => s + n, 0);
  // Never a zero for something that was never counted: "none" only once searches have been recorded at all.
  const counted = !!(recordedSince(dailyAll, "searches") || recordedSince(dailyAll, "noResults"));
  const top = found ? rankMap(found, 7) : [];
  const missed = empty ? rankMap(empty, 6) : [];
  const gate = (rows: unknown[], none: string) => (failed ? <Failed what="Searches" onRetry={input.onRetry} /> : !daily ? <Wait /> : !counted ? <Wait>Not recorded yet. Searches on the shop appear here.</Wait> : rows.length === 0 ? <Wait>{none}</Wait> : null);
  return (
    <>
      <div className="ovp-row ovp-row-11">
        <section className="ovp-card" aria-label="What people search for">
          <div className="ovp-find-head"><span className="cb-mark" data-tint="sky" aria-hidden="true"><Search size={18} /></span><h2 className="ovp-h2">What people search for</h2>{top.length > 0 && <span className="ovp-find-total">{total(found).toLocaleString()} searches</span>}</div>
          {gate(top, "No searches in this period.") || (
            <ol className="ovp-finds">
              {top.map(s => (
                <li key={s.key}><span className="ovp-find-fill" style={{ width: `${Math.max(6, (s.count / top[0].count) * 100)}%` }} aria-hidden="true" /><span className="ovp-ellipsis">{s.key}</span><b>{s.count.toLocaleString()}</b></li>
              ))}
            </ol>
          )}
        </section>
        <section className="ovp-card ovp-missed" data-tint="apricot" aria-label="Searches that found nothing">
          <div className="ovp-find-head"><span className="cb-tile-icon" aria-hidden="true"><SearchX size={18} /></span><h2 className="ovp-h2">Found nothing</h2>{missed.length > 0 && <span className="ovp-find-total">{total(empty).toLocaleString()} searches</span>}</div>
          {gate(missed, "Every search found something.") || (
            <>
              <ol className="ovp-finds">
                {missed.map(s => <li key={s.key}><span className="ovp-find-fill" style={{ width: `${Math.max(6, (s.count / missed[0].count) * 100)}%` }} aria-hidden="true" /><span className="ovp-ellipsis">{s.key}</span><b>{s.count.toLocaleString()}</b></li>)}
              </ol>
              <p className="ovp-kpi-foot">Shoppers wanted these. Add the words to a book that fits, or take them as ideas.</p>
            </>
          )}
        </section>
      </div>
      <Google input={input} />
      <ClimbHigher input={input} />
      <section className="ovp-card ovp-pad28" aria-label="Page speed">
        <div className="ovp-card-head"><h2 className="ovp-h2">Page speed for real shoppers</h2><span className="ovp-muted ovp-small">Google's pass mark is {PASS_SHARE}% good visits</span></div>
        {failed ? <Failed what="Page speed" onRetry={input.onRetry} /> : !speed ? <Wait /> : !speed.recorded ? <Wait>Not recorded in this period. Speed is measured on the first page of each visit.</Wait> : (
          <div className="ovp-speeds">{speed.devices.map(d => <Speed key={d.device} d={d} />)}</div>
        )}
      </section>
    </>
  );
}

function Speed({ d }: { d: DeviceSpeed }) {
  const { name, icon: Icon } = DEVICE[d.device];
  const verdict = speedVerdict(d);
  return (
    <article className="ovp-speed" data-tint={verdict === "slow" ? "apricot" : verdict === "fast" ? "mint" : "sky"} aria-label={name}>
      <div className="ovp-kpi-top"><Mono>{name}</Mono><span className="cb-tile-icon" aria-hidden="true"><Icon size={18} /></span></div>
      <div className="ovp-kpi-value">{verdict === "fast" ? "Fast" : verdict === "slow" ? "Could be faster" : "Not known yet"}</div>
      <p className="ovp-kpi-foot">{d.visits.toLocaleString()} {d.visits === 1 ? "visit" : "visits"} measured</p>
      <ul>
        {KINDS.map(k => (
          <li key={k}>
            <span className="ovp-speed-name">{VITAL_WORDS[k].name}<small>{LIMIT[k]}</small></span>
            <b>{d[k].goodShare === null ? "Not measured" : `${Math.round(d[k].goodShare!)}% good`}</b>
            <span className="ovp-gauge" aria-hidden="true"><span style={{ width: `${d[k].goodShare ?? 0}%` }} /><i style={{ left: `${PASS_SHARE}%` }} /></span>
          </li>
        ))}
      </ul>
    </article>
  );
}

function Google({ input }: { input: PagesInput }) {
  const { range } = input;
  const { state, retry } = useSearchConsole({ startDate: range.startKey, endDate: range.endKey, prevStartDate: range.prevStartKey, prevEndDate: range.prevEndKey });
  const answer = state.status === "done" ? state.answer : null;
  const report = answer?.connected ? answer.report : undefined;
  if (state.status === "done" && !report) {
    return (
      <section className="ovp-card ovp-google-off" aria-label="Found on Google">
        <span className="cb-mark" data-tint="sky" aria-hidden="true"><Search size={18} /></span>
        <div><h2 className="ovp-h2">Found on Google</h2><p>Connect Search Console to see what people type into Google before they reach the shop.{answer?.connected ? "" : answer?.error ? ` ${answer.error}` : ""}</p></div>
        {input.setActiveTab && <button type="button" className="ovp-tab ovp-tab-lg" onClick={() => input.setActiveTab?.("general")}>Set up</button>}
      </section>
    );
  }
  const now = report?.totals.current, before = report?.totals.previous;
  const queries = report ? report.queries.slice(0, 6) : [];
  const most = Math.max(1, ...queries.map(q => q.clicks));
  return (
    <section className="ovp-card" aria-label="Found on Google">
      <div className="ovp-card-head"><h2 className="ovp-h2">Found on Google</h2><span className="ovp-muted ovp-small">Google runs two to three days behind</span></div>
      {state.status === "error" ? <Failed what="Google's figures" onRetry={retry} /> : !now || !before ? <Wait>Asking Google…</Wait> : (
        <div className="ovp-google">
          <div className="ovp-google-tiles">
            <div className="ovp-google-tile" data-tint="sky"><div className="ovp-kpi-top"><Mono>Clicks</Mono><MousePointerClick size={18} aria-hidden="true" /></div><div className="ovp-kpi-value">{now.clicks.toLocaleString()}</div>{percentChange(now.clicks, before.clicks) && <Pill d={percentChange(now.clicks, before.clicks)!} />}</div>
            <div className="ovp-google-tile" data-tint="lilac"><div className="ovp-kpi-top"><Mono>Times seen</Mono><Eye size={18} aria-hidden="true" /></div><div className="ovp-kpi-value">{now.impressions.toLocaleString()}</div>{percentChange(now.impressions, before.impressions) && <Pill d={percentChange(now.impressions, before.impressions)!} />}</div>
            <dl className="ovp-google-rows">
              <div><dt>Clicked when seen</dt><dd>{now.ctr.toFixed(1)}% <small>was {before.ctr.toFixed(1)}%</small></dd></div>
              <div><dt>Average place in results</dt><dd>{now.position ? now.position.toFixed(1) : "—"} <small>was {before.position ? before.position.toFixed(1) : "—"}</small></dd></div>
            </dl>
          </div>
          <div>
            {queries.length === 0 ? <Wait>Google lists searches once enough people see the shop.</Wait> : (
              <ol className="ovp-finds" aria-label="Google searches, most clicked first">
                {queries.map(q => <li key={q.key}><span className="ovp-find-fill" style={{ width: `${Math.max(6, (q.clicks / most) * 100)}%` }} aria-hidden="true" /><span className="ovp-ellipsis">{q.key}</span><b>{q.clicks.toLocaleString()} {q.clicks === 1 ? "click" : "clicks"}</b></li>)}
              </ol>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
