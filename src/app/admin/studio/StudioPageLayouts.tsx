import { PAGE_LAYOUTS, type PageLayoutId } from "../../features/site/pageLayouts";
import { box, line } from "./sectionThumbs";

// Small drawings of the page layouts, on the same 120 × 72 sheet as the Add section pictures.
const DRAWING: Record<PageLayoutId, () => React.ReactNode[]> = {
  classic: () => [line(10, 10, 52, true), line(10, 20, 100), line(10, 32, 70), line(10, 40, 66), line(10, 48, 70), line(10, 56, 48)],
  poster: () => [box(8, 8, 40, 56, true), line(56, 10, 54, true), line(56, 20, 44), line(56, 30, 54), line(56, 37, 54), line(56, 44, 54), box(56, 53, 24, 9, true)],
  wide: () => [box(0.75, 0.75, 118.5, 32, true), line(10, 42, 34, true), line(56, 42, 54), line(56, 49, 50), line(56, 56, 54), line(56, 63, 30)],
  side: () => [box(8, 8, 46, 50, true), line(62, 8, 48, true), line(62, 18, 44), line(62, 26, 48), line(62, 34, 40), line(62, 42, 48), line(62, 50, 44), line(62, 58, 48), line(62, 66, 30)],
  big: () => [<rect key="t1" x="10" y="8" width="100" height="13" fill="currentColor" fillOpacity=".75" />, <rect key="t2" x="10" y="25" width="66" height="13" fill="currentColor" fillOpacity=".75" />,
    line(10, 48, 28), line(46, 48, 28), line(82, 48, 28), line(46, 58, 64)],
  index: () => [line(10, 8, 46, true), ...[0, 1, 2].flatMap((i) => [line(10, 20 + i * 17, 100, false, `h${i}`), line(10, 26 + i * 17, 24, true, `a${i}`), line(48, 26 + i * 17, 62, false, `b${i}`), line(48, 31 + i * 17, 44, false, `c${i}`)])],
  columns: () => [line(10, 10, 52, true), <rect key="cap" x="10" y="22" width="12" height="14" fill="currentColor" fillOpacity=".75" />, line(26, 25, 30), line(26, 32, 30), ...[40, 47, 54, 61].map(y => line(10, y, 46, false, `l${y}`)), ...[25, 32, 40, 47, 54].map(y => line(64, y, 46, false, `r${y}`))],
  quote: () => [line(10, 8, 26, true), <rect key="q1" x="10" y="16" width="100" height="9" fill="currentColor" fillOpacity=".75" />, <rect key="q2" x="10" y="29" width="72" height="9" fill="currentColor" fillOpacity=".75" />, ...[47, 54, 61].map(y => line(50, y, 60, false, `l${y}`))],
  notes: () => [line(10, 10, 52, true), ...[24, 31, 38, 45, 52, 59].map(y => line(10, y, 62, false, `l${y}`)), ...[24, 30, 42, 48].map(y => line(84, y, 26, false, `n${y}`))],
};

/** The page layouts to choose from by picture. Shown on a custom page's list and in its Page content settings. */
export function StudioPageLayouts({ value, onPick }: { value?: string; onPick: (id: PageLayoutId) => void }) {
  const current = PAGE_LAYOUTS.some((l) => l.id === value) ? value : "classic";
  return (
    <div className="studio-page-layouts" role="group" aria-label="Page layout" data-studio-panel="page-layouts">
      <strong>Page layout</strong>
      <div className="studio-page-layouts-grid">
        {PAGE_LAYOUTS.map((l) => (
          <button key={l.id} type="button" aria-pressed={current === l.id} data-page-layout={l.id} title={l.blurb} onClick={() => onPick(l.id)}>
            <svg viewBox="0 0 120 72" aria-hidden="true" focusable="false">{DRAWING[l.id]()}</svg>
            <span>{l.label}</span>
            <small>{l.blurb}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
