// "Layout" at the top of a part's panel (31 December 2026): every layout this part can have, drawn by the shop with the part's own words
// and photos in it. Closed until wanted: the row says which one it has. What a pick does: partLayouts.ts.
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { PictureGroup, type LibraryProps } from "./StudioSectionLibrary";
import type { PartDesign } from "./partDesigns";
import { layoutNow } from "./partLayouts";
import type { Section } from "./studioModel";

export type PartLayoutPicker = { list: PartDesign[]; /** The part as it would be in a layout. */ make: (id: string) => Section; draw?: LibraryProps["draw"]; onPick: (id: string) => void };

export function PartLayoutChoice({ section, layouts, make, draw, onPick }: Omit<PartLayoutPicker, "list"> & { section: Section; layouts: PartDesign[] }) {
  const [open, setOpen] = useState(false);
  const now = layoutNow(section, layouts);
  return <section className="studio-part-fold" data-part-layout={open ? "open" : "closed"}>
    <button type="button" className="studio-part-fold-head" aria-expanded={open} onClick={() => setOpen(!open)}>
      <span><strong>Layout</strong><small>{layouts.find(d => d.id === now)?.label}</small></span>
      <ChevronDown size={16} aria-hidden="true" />
    </button>
    {open && <div className="studio-part-fold-body">
      <p className="studio-hint">Your words and photos move along, and nothing is lost if you change your mind.</p>
      <PictureGroup draw={draw} parts={layouts.map(d => ({ id: d.id, section: () => make(d.id) }))}>{shot =>
        <div className="studio-choice-grid" data-two role="group" aria-label="Layout">
          {layouts.map(d => <button key={d.id} type="button" className="studio-choice-tile" aria-pressed={now === d.id} data-layout-pick={d.id} onClick={() => { if (now !== d.id) onPick(d.id); }}>
            {shot(d.id, d.type)}
            <span>{d.label}</span>
          </button>)}
        </div>}</PictureGroup>
    </div>}
  </section>;
}
