// The "Needs you" line on a board that has no page of its own (the desk pages draw it in OverviewPages.tsx). Model: needsStrip.ts.
import { openOrdersQueue } from "../Orders";
import { needsAction, needsCalm, needsItems, type NeedsInput, type NeedsLink } from "./needsStrip";

export function NeedsStrip({ input, setActiveTab }: { input: NeedsInput; setActiveTab?: (tab: string) => void }) {
  const go = (to: NeedsLink) => {
    if (to.hash) { window.location.hash = to.hash; return; }
    if (to.queue) openOrdersQueue(to.queue);
    setActiveTab?.(to.tab);
  };
  const items = needsItems(input);
  const action = needsAction(input);
  return (
    <section className="ovp-needs" aria-labelledby="rp-needs-title">
      <h2 className="ovp-needs-label" id="rp-needs-title">Needs you</h2>
      {items.length > 0 ? (
        <ul className="ovp-needs-chips">
          {items.map(item => (
            <li key={item.id}>
              <button type="button" className="ovp-chip" onClick={() => go(item.to)}>
                {item.text}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="ovp-needs-calm" role="status">{needsCalm(input)}</p>
      )}
      {items.length > 0 && input.failed && <p className="ovp-needs-calm">Some counts could not be loaded.</p>}
      {action && <button type="button" className="ovp-needs-go" onClick={() => go(action.to)}>{action.label}</button>}
    </section>
  );
}
