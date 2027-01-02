// Visitors › Changes on the computer: one tile for each change on the shop, its days before beside its days after.
import { Failed, Wait } from "./OverviewPageParts";
import type { PagesInput } from "./OverviewPages";
import { useShopChanges } from "./useShopChanges";
import { SIDE, type VerdictKind } from "./visitorChanges";
import { Go, count } from "./VisitorsParts";
import { rangeWords } from "./overviewRange";

const TINT: Partial<Record<VerdictKind, string>> = { better: "mint", worse: "apricot" };

export function ChangesTab({ input }: { input: PagesInput }) {
  const { rows, failed, retry } = useShopChanges(input);
  if (failed || input.booksFailed) return <article className="ovp-card"><Failed what="Changes" onRetry={failed ? retry : input.onRetry} /></article>;
  if (!rows) return <article className="ovp-card"><Wait /></article>;
  if (!rows.length) return <article className="ovp-card"><Wait>Nothing changed in these days. A new price, photo, title or delivery price shows up here by itself.</Wait></article>;
  return <>
    <ul className="ovv-changes">{rows.map(c => <li key={c.id} className="ovp-card">
      <div className="ovv-change"><h2 className="ovp-h2">{c.name}</h2><p>{c.what}, {rangeWords(c.day, c.day)}</p>
        <span className="ovv-verdict" data-tint={TINT[c.verdict.kind]}>{c.verdict.say}</span>{c.note && <small>{c.note}</small>}</div>
      {c.boxes.length > 0 && <dl>{c.boxes.map(b => <div key={b.label}><dt>{b.label}</dt><dd><b>{count(b.before)}</b> to <b>{count(b.after)}</b></dd></div>)}</dl>}
      {c.bookId && input.onEditBook && <Go onClick={() => input.onEditBook?.(c.bookId!)}>Open the book</Go>}
    </li>)}</ul>
    <p className="ovv-quietly">{SIDE} days before each change, then {SIDE} days after.</p>
  </>;
}
