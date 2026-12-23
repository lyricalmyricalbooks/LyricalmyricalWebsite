import { useEffect } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ErrorState } from "../riso/components";
import type { Week } from "./assistantApi";
import { loadWeek, planJob, useAssistant } from "./assistantStore";
import { costWords, WEEK_TAGS, weekAgainst, weekRange } from "./assistantView";
import { Tile } from "./AssistantSettings";

const dollars = (n: number) => `$${n.toLocaleString("en-CA", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;

function Sold({ week }: { week: Week }) {
  const { sold } = week;
  if (!sold) return <Tile title="Copies sold" area="sold" tone="mint"><p className="as-quiet">The inventory app couldn't be reached, so this week's sales aren't here. Open this page again in a few minutes.</p></Tile>;
  const most = Math.max(1, ...sold.books.map((b) => b.copies));
  return (
    <Tile title="Copies sold" sub="Everywhere: the website, fairs, other shops and direct" area="sold" tone="mint">
      <p className="as-week-big"><strong>{sold.copies}</strong><span>{weekAgainst(sold.copies, sold.before)}</span></p>
      {sold.books.length > 0 && (
        <ul className="as-week-books">
          {sold.books.map((b) => (
            <li key={b.title}>
              <div><span>{b.title}</span><span><b>{b.copies}</b><small>{b.before} before</small></span></div>
              <span className="as-week-bar" aria-hidden><span style={{ width: `${Math.max(3, (b.copies / most) * 100)}%` }} /></span>
            </li>
          ))}
        </ul>
      )}
      {sold.places.length > 0 && <p className="as-quiet">{sold.places.map((p) => `${p.place} ${p.copies}`).join(", ")}</p>}
      {sold.unread > 0 && <p className="as-small">{many(sold.unread, "book")} couldn't be read, so {sold.unread === 1 ? "it isn't" : "they aren't"} counted.</p>}
    </Tile>
  );
}

function Did({ week }: { week: Week }) {
  const { did } = week;
  const answers = [did.done && `${did.done} done`, did.no && `${did.no} turned down`, did.undone && `${did.undone} undone`, did.waiting && `${did.waiting} still waiting`].filter(Boolean).join(", ");
  return (
    <Tile title="What the Assistant did" sub={did.asked || did.changes.length ? `${many(did.asked, "question")} answered. ${costWords(did.costMicros).replace(/^./, (c) => c.toUpperCase())}` : undefined} area="did">
      {did.changes.length > 0 ? (
        <>
          <p className="as-week-line">It prepared {many(did.changes.length, "change")}{answers ? `: ${answers}` : ""}.</p>
          <ul className="as-list as-week-did">{did.changes.map((c) => { const [label, tone] = WEEK_TAGS[c.status] || WEEK_TAGS.late; return <li key={c.id}><span>{c.summary}</span><span className="as-tag" data-tone={tone}>{label}</span></li>; })}</ul>
        </>
      ) : <p className="as-quiet">{did.asked ? "It only answered questions. Nothing was changed." : "You didn't ask it anything this week."}</p>}
    </Tile>
  );
}

/** Overview › Assistant › Week: one page about Monday to Sunday in both apps. */
export function WeekPage({ onChat, onOpenTab }: { onChat: () => void; onOpenTab: (tab: string) => void }) {
  const { week, weekLoading, weekProblem, asking } = useAssistant();
  useEffect(() => { void loadWeek(); }, []);
  if (!week) {
    return weekProblem ? <ErrorState title="The week didn't open" description={weekProblem} onRetry={() => void loadWeek()} />
      : <div className="as-week" aria-busy><p className="as-sr" role="status">Adding up the week…</p><div className="as-week-wait" aria-hidden>{[0, 1, 2].map((i) => <span key={i} />)}</div></div>;
  }
  const { website, next } = week;
  return (
    <div className="as-week" aria-busy={weekLoading || undefined}>
      <div className="as-week-top">
        <h2 aria-live="polite">{weekRange(week.from, week.to)}</h2>
        <button type="button" className="as-round as-btn-tile" aria-label="The week before" title="The week before" disabled={!week.earlier || weekLoading} onClick={() => void loadWeek(week.earlier)}><ChevronLeft size={18} aria-hidden /></button>
        <button type="button" className="as-round as-btn-tile" aria-label="The week after" title="The week after" disabled={!week.later || weekLoading} onClick={() => void loadWeek(week.later)}><ChevronRight size={18} aria-hidden /></button>
      </div>
      {weekProblem && <p className="as-problem" role="alert">{weekProblem}</p>}
      <div className="as-week-board" data-next={next.length > 0 || undefined}>
        <Sold week={week} />
        <Tile title="Website orders" sub="Paid, with refunds taken off" area="web">
          <p className="as-week-big"><strong>{website.orders}</strong><span>{weekAgainst(website.orders, website.before.orders)}</span></p>
          <p className="as-week-line"><b>{dollars(website.money)}</b> came in. {dollars(website.before.money)} the week before.</p>
        </Tile>
        {next.length > 0 && (
          <Tile title="Worth doing next" area="next" tone="wait">
            <ul className="as-needs">{next.map((n) => (
              <li key={n.id} className="as-week-next"><div><strong>{n.title}</strong><small>{n.sub}</small></div>
                <button type="button" className="as-btn as-btn-sm" disabled={asking} aria-label={`${n.action.label}: ${n.title}`}
                  onClick={() => { if (n.action.job) { void planJob(n.action.job, n.action.label); onChat(); } else if (n.action.tab) onOpenTab(n.action.tab); }}>{n.action.label}</button></li>
            ))}</ul>
          </Tile>
        )}
        <Did week={week} />
      </div>
    </div>
  );
}
