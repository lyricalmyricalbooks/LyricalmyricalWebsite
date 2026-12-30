// How a launch went: what the first day took, who bought, and who is still waiting.
import { SecondaryButton } from "../riso/components";
import { BarRow, Cover } from "./launchParts";
import type { OneLaunch } from "./launchesApi";
import { buyerRows, count, hourBars, momentWords, soldLine, takings } from "./launchWords";

export function AfterLaunch({ launch, onRemind, reminding, mailOn }: { launch: OneLaunch; onRemind: () => void; reminding: boolean; mailOn: boolean }) {
  const r = launch.results!, rows = buyerRows(r), most = Math.max(1, ...rows.map((b) => b.money));
  const { top, bars } = hourBars(r.hours, launch.launchedAt), sent = launch.reminder;
  return (
    <>
      <div className="ln-board ln-board2">
        <section className="ln-tile ln-lead" data-tint="mint">
          <div><h2>{r.over ? "Sold by the end of the first day" : "Sold so far on the first day"}</h2><p className="ln-big">{takings(r.money)}</p><p className="ln-line">{soldLine(r)}</p></div>
          <span className="ln-art"><Cover book={launch} big /></span>
        </section>
        <section className="ln-tile" data-tint="lilac">
          <h2>Still waiting</h2>
          <p className="ln-big">{count(r.waiting)}</p>
          <p className="ln-line">{r.waiting ? `asked about it and ${r.waiting === 1 ? "hasn't" : "haven't"} bought` : launch.people.length ? "Everyone on the list has bought it." : "Nobody was on the list."}</p>
          {sent ? <p className="ln-line ln-sent">{sent.left ? `The reminder is on its way to ${count(sent.expected)}.` : `Reminder sent ${momentWords(sent.askedAt)} to ${count(sent.expected)} ${sent.expected === 1 ? "reader" : "readers"}.`}</p>
            : r.waiting > 0 && (launch.noReminder || !mailOn ? <p className="ln-line ln-sent">{launch.noReminder || "The reminder email is switched off in Settings, Email sender."}</p> : <SecondaryButton busy={reminding} onClick={onRemind}>Send one reminder</SecondaryButton>)}
        </section>
      </div>
      <div className="ln-two ln-even">
        <section className="ln-tile ln-from"><h2>Who bought</h2>
          <ul>{rows.map((b) => <li key={b.name}><p><strong>{b.name}</strong><b>{takings(b.money)}</b></p><em>{b.of}</em><i data-tint={b.tint} data-none={!b.people || undefined} style={{ width: `${Math.max(9, (b.money / most) * 100)}%` }}><span className="sr-only">Readers who bought: </span>{count(b.people)}</i></li>)}</ul>
        </section>
        <section className="ln-tile ln-hours"><h2>Opening day, hour by hour</h2>
          {top ? <BarRow label="Orders each hour" bars={bars} top={top} tint="mint" /> : <p className="ln-line">{r.over ? "No orders in the first day." : "Orders show here as they come in."}</p>}
        </section>
      </div>
    </>
  );
}
