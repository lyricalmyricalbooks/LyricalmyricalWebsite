// Visitors › Your goals on the computer: the month's sales, visits and sign-ups beside what the owner hopes for.
import { useState } from "react";
import { toast } from "sonner";
import { Drawer, PrimaryButton, TextField } from "../riso/components";
import { friendlyError } from "../settingsLayout";
import { Failed, Wait } from "./OverviewPageParts";
import type { PagesInput } from "./OverviewPages";
import { useGoals } from "./useShopChanges";
import { GOALS, goalOf, type GoalKey, type Goals } from "./visitorGoals";
import { dollars } from "./visitorsPage";
import { Go, Head, Line, count } from "./VisitorsParts";

export function GoalsCard({ input }: { input: PagesInput }) {
  const g = useGoals(input), [open, setOpen] = useState(false), any = !!g.goals && Object.values(g.goals).some(Boolean);
  return (
    <article className="ovp-card"><Head title="Your goals this month">{g.goals && <Go onClick={() => setOpen(true)}>{any ? "Change" : "Set goals"}</Go>}</Head>
      {g.failed || (g.missing && !g.rows?.length) ? <Failed what="Goals" onRetry={g.failed ? g.retry : input.onRetry} /> : !g.rows?.length ? <Wait /> : <ul className="ovv-lines">{g.rows.map(r => { const say = r.money ? dollars : count; return <Line key={r.key} tint={r.tint} part={r.part}
        name={<>{r.name}{r.land && <small>likely {say(r.land.low)} to {say(r.land.high)}</small>}</>} figures={<><b>{say(r.now)}</b>{r.goal ? ` of ${say(r.goal)}` : " so far"}</>} />; })}</ul>}
      {g.missing && !!g.rows?.length && <p className="ovv-quietly">Some goals could not be read. <button type="button" className="ovp-link" onClick={input.onRetry}>Try again</button></p>}
      <Drawer open={open} onClose={() => setOpen(false)} title="Your goals" description="For each calendar month. Leave one empty to have none.">{open && g.goals && <GoalsForm start={g.goals} save={g.save} done={() => setOpen(false)} />}</Drawer>
    </article>
  );
}

function GoalsForm({ start, save, done }: { start: Goals; save: (g: Goals) => Promise<void>; done: () => void }) {
  const [v, setV] = useState<Record<GoalKey, string>>({ sales: String(start.sales ?? ""), visits: String(start.visits ?? ""), signups: String(start.signups ?? "") }), [busy, setBusy] = useState(false);
  const read = { sales: goalOf(v.sales), visits: goalOf(v.visits), signups: goalOf(v.signups) }, bad = Object.values(read).some(n => n === undefined);
  const submit = async () => { setBusy(true); try { await save(read as Goals); toast.success("Goals saved"); done(); } catch (e) { toast.error(friendlyError(e, "save your goals")); } finally { setBusy(false); } };
  return <form className="ovv-sheet" onSubmit={e => { e.preventDefault(); void submit(); }}>
    {GOALS.map(g => <TextField key={g.key} label={g.money ? `${g.name} (CA$)` : g.name} inputMode="numeric" value={v[g.key]} onChange={e => setV(was => ({ ...was, [g.key]: e.target.value }))} error={read[g.key] === undefined ? "Type a number above zero." : undefined} />)}
    <div className="ovv-pick"><PrimaryButton type="submit" busy={busy} disabled={bad}>Save goals</PrimaryButton></div>
  </form>;
}
