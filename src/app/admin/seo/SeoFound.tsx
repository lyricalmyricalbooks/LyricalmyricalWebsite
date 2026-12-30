// Promote › SEO, the second row: can Google find every page, and what the shop sold to people who came from Google.
import { useEffect, useState } from "react";
import { ExternalLink, Link2Off } from "lucide-react";
import { studioHash } from "../../lib/studioLocation";
import { redirectProblem } from "../../features/site/redirects";
import { adminApi } from "../api";
import { MAX_INSPECT, searchConsoleInspectUrl, type Inspection } from "../googleIndex";
import { googleAnalyticsApi } from "../googleAnalytics";
import { Dialog, PrimaryButton, SecondaryButton, SelectField } from "../riso/components";
import { Failed, Wait } from "../overview/OverviewPageParts";
import { moneyFigure } from "../overview/OverviewParts";
import { onGoogle, PERIODS, unlinked, type GoogleSales, type LostAddress, type SeoRow } from "./seoPages";
import { PageMark } from "./SeoLists";

const KEY = "seoFound", FRESH_MS = 20 * 3600_000, SHOWN = 4;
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

const checked = (at: number) => {
  const day = (t: number) => new Date(t).toDateString();
  return day(at) === day(Date.now()) ? "Checked today" : day(at) === day(Date.now() - 864e5) ? "Checked yesterday" : `Checked ${new Date(at).toLocaleDateString("en-CA", { month: "short", day: "numeric" })}`;
};

export function CanGoogleFind({ rows, google, lost, lostFailed, onSent }: {
  rows: SeoRow[] | null; google: ReturnType<typeof useOnGoogle>; /** Null when Google Analytics can't say. */ lost: LostAddress[] | null; lostFailed: boolean; onSent: () => void;
}) {
  const [all, setAll] = useState(false), [sending, setSending] = useState<LostAddress | null>(null);
  if (!rows) return <section className="ovp-card" aria-label="Can Google find you?"><h2 className="ovp-h2">Can Google find you?</h2><Wait>Looking through your pages…</Wait></section>;
  const found = google.kept ? onGoogle(rows, google.kept.results) : null, alone = unlinked(rows);
  const items = [
    ...(found?.out || []).map(({ row, why }) => (
      <li key={`out:${row.key}`}><PageMark row={row} /><span><b>{row.name}</b><small>{why}</small></span>
        <SecondaryButton size="sm" icon={<ExternalLink size={14} aria-hidden="true" />} aria-label={`Ask Google to list ${row.name} (opens Google)`} onClick={() => window.open(searchConsoleInspectUrl(row.url), "_blank", "noopener")}>Ask Google</SecondaryButton></li>)),
    // Before the unlinked pages: people already land on these.
    ...(lost || []).map(l => (
      <li key={`lost:${l.path}`}><span className="cb-mark" data-tint="apricot" aria-hidden="true"><Link2Off size={18} /></span><span><b>{l.path}</b><small>Opened {l.times.toLocaleString()} times, shows “page not found”</small></span>
        <SecondaryButton size="sm" aria-label={`Send ${l.path} to a page`} onClick={() => setSending(l)}>Send to a page</SecondaryButton></li>)),
    ...alone.map(row => (
      <li key={`alone:${row.key}`}><PageMark row={row} /><span><b>{row.name}</b><small>No other page links to it</small></span>
        <SecondaryButton size="sm" aria-label={`Add a link to ${row.name}`} onClick={() => { window.location.hash = studioHash({ templateId: "heroPage", leftTab: "menus" }); }}>Add a link</SecondaryButton></li>)),
  ];
  return (
    <section className="ovp-card" aria-label="Can Google find you?">
      <div className="ovp-card-head"><h2 className="ovp-h2">Can Google find you?</h2>{google.busy ? <span className="ovp-muted ovp-small" role="status">Asking Google…</span> : google.kept && <span className="ovp-muted ovp-small">{checked(google.kept.at)}</span>}</div>
      {found && found.of > 0 ? <>
        <p className="seo-big">{found.on === found.of ? `All ${found.of} pages are on Google` : `${found.on} of ${found.of} pages are on Google`}</p>
        <div className="seo-meter" aria-hidden="true"><i style={{ width: `${(found.on / found.of) * 100}%` }} /></div>
      </> : google.failed ? <Failed what="Google’s list" onRetry={google.check} /> : google.off ? <Wait>Connect Google to see which pages it lists.</Wait> : <Wait>{google.busy ? "This can take half a minute." : "Google hasn’t answered for these pages yet."}</Wait>}
      {found && google.failed && <Failed what="The newest answer" onRetry={google.check} />}
      {items.length > 0 ? <ul className="seo-list">{all ? items : items.slice(0, SHOWN)}</ul> : found && found.of > 0 && <p className="seo-sub">Every page can be reached, and no old address is broken.</p>}
      {items.length > SHOWN && !all && <div className="ovp-climb-foot"><SecondaryButton size="sm" onClick={() => setAll(true)}>Show all {items.length}</SecondaryButton></div>}
      {lostFailed && <p className="seo-sub ovp-muted">Old addresses couldn’t be checked just now.</p>}
      {sending && <SendDialog lost={sending} rows={rows} onClose={() => setSending(null)} onSent={() => { setSending(null); onSent(); }} />}
    </section>
  );
}

function SendDialog({ lost, rows, onClose, onSent }: { lost: LostAddress; rows: SeoRow[]; onClose: () => void; onSent: () => void }) {
  const [to, setTo] = useState(lost.to || "/"), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const save = async () => {
    setBusy(true); setError("");
    try {
      // Read again: Settings may have changed the list since this page opened, and saving replaces all of it.
      const saved = await adminApi.getRedirects(), problem = redirectProblem({ from: lost.path, to }, saved);
      if (problem) { setError(problem); setBusy(false); return; }
      await adminApi.saveRedirects([...saved, { from: lost.path, to }]);
      onSent();
    } catch { setError("That couldn’t be saved. Check your connection and try again."); setBusy(false); }
  };
  return (
    <Dialog open onClose={onClose} title="Send this address to a page" description={`People who open ${lost.path} land there instead of on “page not found”.`}
      footer={<><SecondaryButton onClick={onClose}>Cancel</SecondaryButton><PrimaryButton busy={busy} onClick={() => void save()}>Send them there</PrimaryButton></>}>
      <SelectField label="Page" value={to} error={error || undefined} onChange={e => setTo(e.target.value)}>
        {[...rows].sort((a, b) => Number(b.kind === "home") - Number(a.kind === "home") || a.name.localeCompare(b.name)).map(r => <option key={r.key} value={decodeURI(new URL(r.url).pathname)}>{r.name}</option>)}
      </SelectField>
    </Dialog>
  );
}

export function SalesFromGoogle({ sales, failed, days, onRetry }: { sales: GoogleSales | null; failed: boolean; days: number; onRetry: () => void }) {
  const change = sales ? Math.round(sales.sold - sales.before) : 0, before = PERIODS.find(p => p.days === days)!.before.toLowerCase();
  return (
    <section className="ovp-card" data-tone="sky" aria-label="Sales from Google">
      <div className="ovp-card-head"><h2 className="ovp-h2">Sales from Google</h2><span className="ovp-muted ovp-small">Paid orders</span></div>
      {failed ? <Failed what="Orders" onRetry={onRetry} /> : !sales ? <Wait /> : !sales.recorded ? <Wait>Not recorded yet. Orders say where the visit began from now on.</Wait> : <>
        <p className="seo-big">{sales.orders ? `${moneyFigure(sales.sold)} from ${sales.orders} ${sales.orders === 1 ? "order" : "orders"}` : "No orders in these days"}</p>
        {(sales.orders > 0 || sales.before > 0) && <p className="seo-sub">{change === 0 ? `The same as ${before}` : `${moneyFigure(Math.abs(change))} ${change > 0 ? "more" : "less"} than ${before}`}</p>}
        {sales.pages.length > 0 ? <ul className="seo-list seo-sales">
          {sales.pages.slice(0, SHOWN).map(p => <li key={p.key || "other"}><PageMark row={p.row} /><span><b>{p.name}</b><small>{p.orders} {p.orders === 1 ? "order" : "orders"} began here</small></span><strong>{moneyFigure(p.sold)}</strong></li>)}
        </ul> : <p className="seo-sub">When someone finds the shop on Google and buys, the page they landed on shows here.</p>}
      </>}
    </section>
  );
}
