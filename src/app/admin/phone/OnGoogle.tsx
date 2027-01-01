// On Google: how people find the shop there, the one page to fix next, and every page with what it lacks. All of it is read
// and ranked by seo/useSeo and seo/seoPages, as the SEO page does; a fix opens the book or Studio, never changes a page here.
import { useMemo, useState } from "react";
import { adminApi } from "../api";
import { searchConsoleInspectUrl } from "../googleIndex";
import { useSearchConsole } from "../overview/OverviewMarketingExtras";
import { percentChange } from "../overview/overviewPages";
import { climbRange, climbs, type Climb, type ClimbOpen } from "../overview/searchClimb";
import { nth } from "../seo/SeoLists";
import { dayWords as shortDay, figurePoints, onGoogle, PERIODS, unlinked, whyNext, type Figure, type SeoRow } from "../seo/seoPages";
import { checked, sendAddress, useSeo } from "../seo/useSeo";
import { Big, Btn, Chips, Clear, Failed, Form, InSheet, List, Nums, PageTop, Pic, Round, Row, Say, Screen, Sec, Waiting, usePh, type PhoneApp } from "./kit";
import { Ic } from "./icons";
import { Chart, Meters } from "./Chart";
import { coverOf } from "./BooksScreen";
import { cad0, many } from "./orderWork";
import { full } from "./phoneRoute";

const FIGURES: Record<Figure, { t: string; tile: string; say: (n: number) => string }> = {
  opened: { t: "Opened your site", tile: "opened it", say: (n) => many(Math.round(n), "visit") }, seen: { t: "Seen on Google", tile: "times seen", say: (n) => `seen ${many(Math.round(n), "time")}` }, rate: { t: "Of 100 who saw it", tile: "of 100 open it", say: (n) => `${n.toFixed(1)} of 100` },
};
const SHORT = ["7 days", "28 days", "3 months", "6 months"];
const markOf = (r?: SeoRow) => (r && (r.kind === "book" || r.kind === "artist") ? <Pic c="th" src={coverOf(r.book, 160)} name={r.name} /> : <span className="av"><Ic n={r?.kind === "home" ? "today" : r?.kind === "collection" ? "grid" : "doc"} /></span>);

/** Opens what needs the change: the book on the right tab, or the place in Studio or Settings. */
async function openTo(ph: PhoneApp, to: ClimbOpen) {
  if ("hash" in to) { ph.go(to.hash); return; }
  try { const book = await adminApi.getBook(to.bookId); if (book) ph.closeSheet(() => ph.admin.editBook(book, to.tab)); else ph.toast("That book isn't on your site any more", { bad: true }); }
  catch { ph.toast("That book didn't open. Try again", { bad: true }); }
}

export function OnGoogle() {
  const ph = usePh(), [days, setDays] = useState(28), [figure, setFigure] = useState<Figure>("opened"), [skip, setSkip] = useState(0);
  const s = useSeo(days, "phone"), { rows, report, off, listed, lost } = s, fix = (rows || []).filter((r) => r.fixes.length), next = fix[skip];
  const chart = useMemo(() => (report?.days ? figurePoints(report.days, s.range, figure, s.changed) : null), [report, s.range, figure, s.changed]);
  if (!s.loaded) return <Screen top={<PageTop title="On Google" />}>{s.shopAsked.failed ? <Failed what="Your books and pages" retry={s.shopAsked.retry} /> : <Waiting label="Looking through your pages" />}</Screen>;
  const now = report?.totals.current, was = report?.totals.previous, pair = (f: Figure): [number, number] | null => (now && was ? (f === "opened" ? [now.clicks, was.clicks] : f === "seen" ? [now.impressions, was.impressions] : [now.ctr, was.ctr]) : null);
  const p = pair(figure), change = p && was?.impressions ? percentChange(p[0], p[1]) : null;
  const found = rows && listed.kept ? onGoogle(rows, listed.kept.results) : null, alone = rows ? unlinked(rows) : [], queries = report?.queries || null, helped = (s.results || []).flatMap((r) => (r.visits ? [r.visits.after - r.visits.before] : [])), gain = helped.reduce((a, b) => a + b, 0);
  const more = () => ph.openSheet({ title: "On Google", node: <InSheet><List>
    {!off && <Row lo icon="history" t="Ask Google again" d={listed.kept ? checked(listed.kept.at) : undefined} next={false} onClick={() => ph.closeSheet(() => { listed.check(); ph.toast("Asking Google. It can take half a minute"); })} />}
    <Row lo icon="doc" t="The whole page" d="With the full check, and sending pages to Google" onClick={() => ph.go(full("seo"))} />
  </List></InSheet> });
  const tile = (f: Figure): [string, string, () => void, boolean] => { const v = pair(f); return [v ? (f === "rate" ? v[0].toFixed(1) : Math.round(v[0]).toLocaleString("en-CA")) : s.google.failed ? "None" : "…", FIGURES[f].tile, () => setFigure(f), figure === f]; };
  return (
    <Screen top={<PageTop title="On Google" right={<Round n="dots" label="More for Google" onClick={more} />} />}>
      {off ? <><Say icon="search">Connect Google to see what people type, how often your shop is seen, and how many open it. The rest works without it.</Say><Btn k full onClick={() => ph.go("#settings/general")}>Set it up</Btn><div className="gap2" /></> : <>
        <Chips label="Which days" value={String(days)} onChange={(v) => setDays(Number(v))} items={PERIODS.map((x, i) => [String(x.days), SHORT[i]])} />
        {s.google.failed ? <Failed what="Google's figures" retry={s.google.retry} /> : !chart ? <Waiting label="Asking Google" /> : !now?.impressions && !was?.impressions ? <Clear title="Not seen yet" sub="Google hasn't shown your shop in these days." />
          : <Chart title={FIGURES[figure].t} rest={change ? `${change.text.replace("▲ ", "up ").replace("▼ ", "down ")} on before` : undefined} bars={chart.points.map((x, i) => ({ n: x.cur || 0, was: x.prev, label: i === 0 || i === chart.points.length - 1 ? x.label.split(" to ")[0] : "", tip: `${x.label}: ${x.cur === null ? "nobody saw it" : FIGURES[figure].say(x.cur)}` }))} />}
        {!s.google.failed && <Nums items={[tile("opened"), tile("seen"), tile("rate")]} />}
      </>}
      {!rows ? <Waiting label="Looking through your pages" /> : next ? <div className="late"><p className="b6">Fix this next</p><h2>{next.name}</h2><p>{whyNext(next)}</p><div className="acts">{fix.length > skip + 1 && <Btn over={false} soft onClick={() => setSkip(skip + 1)}>Another one</Btn>}<Btn over w onClick={() => { void openTo(ph, next.open); }}>{next.fixes[0].button}</Btn></div></div>
        : <Clear title={fix.length ? "That was the last one" : "Nothing to fix"} sub={fix.length ? "They are all in the list of pages below." : "Every page has what Google looks for."} />}
      {!off && <Climbs s={s} />}
      {!!queries?.length && <><Sec title="What people typed" action={queries.length > 6 ? `All ${queries.length}` : undefined} onAction={() => ph.openSheet({ title: "What people typed", node: <InSheet><Typed rows={queries} /></InSheet> })} /><Typed rows={queries.slice(0, 6)} /></>}
      <Sec title="More" />
      <List>
        <Row icon="search" t="Can Google find every page?" d={off ? "Connect Google first" : found && found.of ? `${found.on} of ${found.of}${listed.kept ? `. ${checked(listed.kept.at)}` : ""}` : listed.failed ? "Google didn't answer" : "Asking Google"} end={(found?.out.length || 0) + (lost?.length || 0) + alone.length || undefined} onClick={() => ph.openSheet({ title: "Can Google find it?", node: <Find s={s} /> })} />
        {rows && <Row icon="check" t="Every page, checked" d={fix.length ? `${fix.length} to fix` : "All ready"} onClick={() => ph.openSheet({ title: "Every page", node: <Pages rows={rows} /> })} />}
        {!off && <Row icon="chart" t="Did your changes help?" d={s.changes.failed || s.visits.failed ? "That didn't load" : !s.results ? "Counting" : !s.results.length ? "Change a page's Google words first" : helped.length ? (gain === 0 ? "No change yet" : `${many(Math.abs(gain), gain > 0 ? "more visit" : "fewer visit")}`) : "Four weeks after each change"} onClick={s.results?.length ? () => ph.openSheet({ title: "Did it help?", node: <Helped s={s} /> }) : undefined} />}
        <Row icon="cash" t="Sales that began on Google" d={s.orders.failed && !s.orders.data ? "Your orders didn't load" : !s.sales ? "Counting" : !s.sales.recorded ? "Counted from now on" : s.sales.orders ? `${cad0(s.sales.sold)}, ${many(s.sales.orders, "order")}` : "None in these days"} onClick={s.sales?.pages.length ? () => ph.openSheet({ title: "Sales from Google", node: <InSheet><Meters rows={s.sales!.pages.map((x) => ({ t: x.name, n: x.sold, end: cad0(x.sold), d: `${many(x.orders, "order")} began here` }))} /></InSheet> }) : undefined} />
        <Row icon="link" t="Old addresses" d={s.redirects.data ? (s.redirects.data.length ? `${many(s.redirects.data.length, "address", "addresses")} sent on` : "None sent on") : undefined} onClick={() => ph.go("#settings/general")} />
      </List>
    </Screen>
  );
}

const Typed = ({ rows }: { rows: Array<{ key: string; clicks: number; impressions: number; position: number }> }) => <List>{rows.map((q) => <Row key={q.key} t={q.key} d={`You're ${nth(Math.max(1, Math.round(q.position)))}, seen ${many(q.impressions, "time")}`} end={q.clicks ? many(q.clicks, "visit") : ""} />)}</List>;

/** The searches where the shop is almost on page one, over the last 90 days. */
function Climbs({ s }: { s: ReturnType<typeof useSeo> }) {
  const ph = usePh(), [range] = useState(() => climbRange()), { state, retry } = useSearchConsole(range, true), answer = state.status === "done" ? state.answer : null, report = answer?.connected ? answer.report : undefined;
  const list = useMemo(() => (report?.pageWords && s.shop ? climbs(report, s.shop) : null), [report, s.shop]);
  if (answer && !answer.connected) return null;
  const row = (c: Climb) => <Row key={c.words} icon="up" t={c.words} d={`You're ${nth(c.place)}${c.moved ? `, ${c.moved > 0 ? "up" : "down"} ${Math.abs(c.moved)}` : ""}`} onClick={() => ph.openSheet({ title: c.words, node: <Steps c={c} /> })} />;
  return <><Sec title="Nearly at the top" action={list && list.length > 3 ? `All ${list.length}` : undefined} onAction={() => list && ph.openSheet({ title: "Nearly at the top", node: <InSheet><List>{list.map(row)}</List></InSheet> })} />
    {state.status === "error" || (answer && !report?.pageWords) ? <Failed what="These searches" retry={retry} /> : !list ? <Waiting label="Asking Google" /> : list.length ? <List>{list.slice(0, 3).map(row)}</List> : <p className="quiet">No search is close to the top just now.</p>}</>;
}
function Steps({ c }: { c: Climb }) {
  const ph = usePh();
  return (
    <InSheet foot={<Btn k full onClick={() => { void openTo(ph, c.open); }}>{"hash" in c.open ? "Open the page" : "Open the book"}</Btn>}>
      <div className="ladder" aria-hidden="true"><span style={{ width: `${Math.max(4, ((20 - c.place) / 19) * 100)}%` }} /><p><span>20th</span><span>1st</span></p></div>
      <p className="sm2">{c.page.name}, seen {many(c.seen, "time")} in 90 days.</p>
      <List>{c.steps.map((x) => <Row key={x.id} lo wrap icon={x.done ? "check" : "pencil"} t={x.text} end={x.done ? "Done" : undefined} />)}</List>
      {c.done && <Say tone="ok" icon="check">All done here. A link from another website helps most now.</Say>}
    </InSheet>
  );
}

function Find({ s }: { s: ReturnType<typeof useSeo> }) {
  const ph = usePh(), rows = s.rows || [], found = s.listed.kept ? onGoogle(rows, s.listed.kept.results) : null, alone = unlinked(rows), names: Array<[string, string]> = [...rows].sort((a, b) => Number(b.kind === "home") - Number(a.kind === "home") || a.name.localeCompare(b.name)).map((r) => [decodeURI(new URL(r.url).pathname), r.name]);
  const send = (l: NonNullable<typeof s.lost>[number]) => ph.setSheet({ title: "Send it to a page", node: <Form note={`People who open ${l.path} land there, not on “page not found”.`} button="Send them there" start={{ to: l.to || "/" }} fields={[{ id: "to", label: "Page", kind: "pick", options: names }]} save={async (v) => { const wrong = await sendAddress(l, v.to); if (wrong) return wrong; s.redirects.retry(); ph.closeSheet(); ph.toast("Saved. They land on the page now"); }} /> });
  const nothing = !found?.out.length && !s.lost?.length && !alone.length;
  return (
    <InSheet>
      {found && found.of > 0 && <><Big title={found.on === found.of ? `All ${found.of}` : `${found.on} of ${found.of}`} sub="pages are on Google" /><div className="ladder" aria-hidden="true"><span style={{ width: `${(found.on / found.of) * 100}%` }} /></div></>}
      {!!found?.out.length && <><Sec title="Not on Google yet" /><List>{found.out.map(({ row, why }) => <Row key={row.key} pic={markOf(row)} wrap t={row.name} d={why} end="Ask" href={searchConsoleInspectUrl(row.url)} />)}</List></>}
      {!!s.lost?.length && <><Sec title="Show “page not found”" /><List>{s.lost.map((l) => <Row key={l.path} icon="link" wrap t={l.path} d={`Opened ${many(l.times, "time")}`} end="Send on" onClick={() => send(l)} />)}</List></>}
      {alone.length > 0 && <><Sec title="No page links to these" /><List>{alone.map((r) => <Row key={r.key} pic={markOf(r)} t={r.name} onClick={() => ph.go("#designer")} />)}</List></>}
      {nothing && <p className="quiet">{found ? "Every page can be reached, and no old address is broken." : "Google hasn't answered yet."}</p>}
    </InSheet>
  );
}
function Pages({ rows }: { rows: SeoRow[] }) {
  const ph = usePh(), fix = rows.filter((r) => r.fixes.length), [only, setOnly] = useState<"fix" | "all">(fix.length ? "fix" : "all");
  return <InSheet><Chips label="Which pages" value={only} onChange={setOnly} items={[["fix", "To fix", fix.length], ["all", "All", rows.length]]} />
    <List>{(only === "fix" ? fix : rows).map((r) => <Row key={r.key} pic={markOf(r)} wrap t={r.name} d={`${r.fixes[0]?.says || "Ready"}${r.fixes.length > 1 ? `, and ${r.fixes.length - 1} more` : ""}`} onClick={() => { void openTo(ph, r.open); }} />)}</List></InSheet>;
}
const Helped = ({ s }: { s: ReturnType<typeof useSeo> }) => <InSheet><p className="sm2">Visits from Google in the four weeks before and after.</p><List>{(s.results || []).map((r) => <Row key={`${r.key}${r.day}`} pic={markOf(s.rows?.find((x) => x.key === r.key))} t={r.name} d={`Changed ${shortDay(r.day)}`} end={r.visits ? `${r.visits.before} to ${r.visits.after}` : r.wait > 0 ? `In ${many(r.wait, "day")}` : "Soon"} />)}</List></InSheet>;
