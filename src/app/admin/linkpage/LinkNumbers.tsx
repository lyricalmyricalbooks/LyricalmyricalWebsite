// The last four weeks of the link page: three figures, and a bar for each thing people tapped (linkPageResults.ts).
import { useState } from "react";
import { GhostButton } from "../riso/components";
import type { LinkResults } from "./linkPageResults";

/** The busiest few; the rest open below, so the list of what is on the page stays close by. */
const FIRST = 4;
const n = (value: number) => value.toLocaleString();
const money = (value: number) => `CA$${value.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

export function LinkNumbers({ results, ordersRead, nameOf }: { results: LinkResults; ordersRead: boolean; nameOf: (id: string, book: string) => string }) {
  const [all, setAll] = useState(false);
  if (!results.visits && !results.taps && !results.orders) return <p className="lkp-quiet">Once people open your page, you'll see visits, taps and sales here.</p>;
  const most = Math.max(...results.lines.map(l => l.taps), 1);
  return (
    <section aria-labelledby="lkp-numbers" className="lkp-numbers">
      <h2 id="lkp-numbers">Last four weeks</h2>
      <dl>
        <div data-tint="sky"><dt>Visits</dt><dd>{n(results.visits)}</dd></div>
        <div data-tint="mint"><dt>Taps</dt><dd>{n(results.taps)}</dd></div>
        <div data-tint="apricot"><dt>Sales</dt><dd>{ordersRead ? money(results.sold) : "–"}</dd></div>
      </dl>
      {results.lines.length > 0 && (
        <div className="lkp-tile">
          <ul className="lkp-bars">
            {results.lines.slice(0, all ? undefined : FIRST).map(l => (
              <li key={`${l.id} ${l.book}`}>
                <span>{nameOf(l.id, l.book)}</span>
                <div aria-hidden="true">{l.taps > 0 && <i style={{ width: `${(l.taps / most) * 100}%` }} />}</div>
                <b>{[(l.taps > 0 || !l.sold) && `${n(l.taps)} ${l.taps === 1 ? "tap" : "taps"}`, l.sold > 0 && money(l.sold)].filter(Boolean).join(" · ")}</b>
              </li>
            ))}
          </ul>
          {results.lines.length > FIRST && <GhostButton size="sm" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${results.lines.length}`}</GhostButton>}
        </div>
      )}
      <p className="lkp-quiet">{ordersRead
        ? "Visits and taps count everyone, without cookies. Sales can only count shoppers who accept your cookie notice, so the real figure is a little higher."
        : "Your orders couldn't be read just now, so sales are missing here."}</p>
    </section>
  );
}
