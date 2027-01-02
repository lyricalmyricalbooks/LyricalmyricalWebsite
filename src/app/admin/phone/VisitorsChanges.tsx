// Visitors › Changes and Your goals on the phone: the computer's (overview/OverviewChangesTab.tsx, OverviewGoals.tsx), from the same figures.
import type { useOverview } from "../overview/useOverview";
import { useGoals, useShopChanges } from "../overview/useShopChanges";
import { SIDE } from "../overview/visitorChanges";
import { GOALS, goalOf, type Goals } from "../overview/visitorGoals";
import { dollars } from "../overview/visitorsPage";
import { friendlyError } from "../settingsLayout";
import { Meters } from "./Chart";
import { Btn, Card, Failed, Form, Gap, KV, Pill, Sec, Waiting, usePh } from "./kit";
import { dayWords } from "./orderWork";
import { bookAt } from "./phoneRoute";

type O = ReturnType<typeof useOverview>;
const num = (n: number) => Math.round(n).toLocaleString("en-CA");

export function Changes({ o }: { o: O }) {
  const ph = usePh(), { rows, failed, retry } = useShopChanges(o.pagesInput);
  if (failed || o.stock.error) return <Failed what="What changed" retry={failed ? retry : o.refresh} />;
  if (!rows) return <Waiting label="Reading what changed" />;
  if (!rows.length) return <p className="quiet">Nothing changed in these days. A new price, photo, title or delivery price shows up here by itself.</p>;
  return <>{rows.map((c) => <div key={c.id}>
    <Sec title={c.name} action={c.bookId ? "Open" : undefined} onAction={() => ph.go(bookAt(c.bookId!))} />
    <Card><p className="sm2">{c.what}, {dayWords(`${c.day}T12:00:00`)}</p>
      <Pill tone={c.verdict.kind === "better" ? "m" : c.verdict.kind === "worse" ? "a" : undefined}>{c.verdict.say}</Pill>
      {c.boxes.length > 0 && <><Gap /><KV rows={c.boxes.map((b): [string, string] => [b.label, `${num(b.before)} to ${num(b.after)}`])} /></>}
      {c.note && <p className="sm2">{c.note}</p>}</Card>
  </div>)}<p className="quiet">{SIDE} days before each change, then {SIDE} days after.</p></>;
}

export function GoalsNow({ o }: { o: O }) {
  const ph = usePh(), g = useGoals(o.pagesInput), any = !!g.goals && Object.values(g.goals).some(Boolean);
  const edit = () => ph.openSheet({ title: "Your goals", node: <Form note="For each calendar month. Leave one empty to have none." button="Save goals" start={Object.fromEntries(GOALS.map((x) => [x.key, String(g.goals![x.key] ?? "")]))}
    fields={GOALS.map((x) => ({ id: x.key, label: x.money ? `${x.name} (CA$)` : x.name, kind: "number" as const }))}
    save={async (v) => {
      const next = { sales: goalOf(v.sales), visits: goalOf(v.visits), signups: goalOf(v.signups) };
      if (Object.values(next).some((n) => n === undefined)) return "Type numbers above zero, or leave a box empty.";
      try { await g.save(next as Goals); ph.toast("Goals saved"); ph.closeSheet(); } catch (e) { return friendlyError(e, "save your goals"); }
    }} /> });
  return <><Sec title="Your goals this month" action={g.goals && any ? "Change" : undefined} onAction={edit} />
    {g.failed || (g.missing && !g.rows?.length) ? <Failed what="Your goals" retry={g.failed ? g.retry : o.refresh} /> : !g.rows?.length ? <Waiting /> : <>
      <Meters rows={g.rows.map((r) => { const say = r.money ? dollars : num; return { t: r.name, n: r.now, part: r.part, end: `${say(r.now)}${r.goal ? ` of ${say(r.goal)}` : ""}`, d: r.land ? `Likely ${say(r.land.low)} to ${say(r.land.high)}` : undefined }; })} />
      {g.missing && <><p className="quiet">Some goals could not be read.</p><div className="tools"><Btn s w onClick={o.refresh}>Try again</Btn></div></>}
      {!any && <div className="tools"><Btn s w onClick={edit}>Set goals</Btn></div>}</>}</>;
}
