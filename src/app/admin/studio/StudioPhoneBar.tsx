// Studio on a phone: a part tapped on the page has its tools along the bottom, under the thumb, and the page stays in view
// (1 January 2027). The tools are the ones the page's own menu has for that part (`pageMenuItems`), so both always do the
// same; "Change" opens every setting, and what there is no room for is under More. Pure rules in `phoneTools`, tested.
import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, Check, Copy, Ellipsis, EyeOff, Image, LayoutTemplate, MoveVertical, Paintbrush, Palette, SlidersHorizontal } from "lucide-react";
import type { PageMenuItem } from "./StudioPageMenu";

type Row = Exclude<PageMenuItem, "line">;
/** One tool: `run` does it at once, `items` opens a sheet of choices. */
export type PhoneTool = { id: string; label: string; icon: ReactNode; disabled?: boolean; across?: 2 | 4 | 5; title: string } & ({ run: () => void; items?: undefined } | { items: PageMenuItem[]; run?: undefined });

/** The menu's rows a thumb wants most, in this order, under one short word each. */
const TOOLS: [find: RegExp, label: string, Icon: typeof Copy][] = [
  [/^Settings$/, "Change", SlidersHorizontal], [/^Change the picture$/, "Photo", Image], [/layout$/i, "Layout", LayoutTemplate], [/colours$/i, "Colours", Palette],
  [/^Space around it$/, "Space", MoveVertical], [/^Change its look$/, "Look", Paintbrush], [/^Hide/, "Hide", EyeOff],
];
export function phoneTools(items: PageMenuItem[]): PhoneTool[] {
  const rows = items.filter((i): i is Row => i !== "line"), mark = (Icon: typeof Copy) => <Icon size={20} aria-hidden="true" />;
  const tool = (row: Row, label: string, Icon: typeof Copy): PhoneTool => ({ id: label, label, icon: mark(Icon), title: row.label, disabled: row.disabled, ...(row.items ? { items: row.items, across: row.across } : { run: row.onPick }) });
  const found = TOOLS.flatMap(([find, label, Icon]) => { const row = rows.find((r) => find.test(r.label)); return row ? [tool(row, label, Icon)] : []; });
  const moves = (rows.find((r) => r.label === "Move")?.items || []).filter((i): i is Row => i !== "line");
  const step = (label: "Up" | "Down", Icon: typeof Copy) => { const row = moves.find((r) => r.label === label); return row ? [tool(row, label, Icon)] : []; };
  const hide = found.findIndex((t) => t.id === "Hide"), ends = hide < 0 ? [] : found.splice(hide, 1);
  return [...found, ...step("Up", ArrowUp), ...step("Down", ArrowDown), ...ends];
}

export function StudioPhoneBar({ title, items, onSheet, onDone }: {
  title: string; items: PageMenuItem[]; /** Opens a list of choices as a sheet. */ onSheet: (sheet: { title: string; items: PageMenuItem[]; across?: 2 | 4 | 5 }) => void; onDone: () => void;
}) {
  return (
    <div className="studio-phone-bar" role="toolbar" aria-label={`Change ${title}`} data-studio-phone-bar>
      <p><strong>{title}</strong><button type="button" className="studio-phone-done" aria-label="Done with this part" onClick={onDone}><Check size={20} aria-hidden="true" /></button></p>
      <div>
        {phoneTools(items).map((t) => <button key={t.id} type="button" disabled={t.disabled} aria-haspopup={t.items ? "menu" : undefined} onClick={() => (t.items ? onSheet({ title: t.title, items: t.items, across: t.across }) : t.run!())}>{t.icon}<span>{t.label}</span></button>)}
        <button type="button" aria-haspopup="menu" onClick={() => onSheet({ title, items })}><Ellipsis size={20} aria-hidden="true" /><span>More</span></button>
      </div>
    </div>
  );
}
