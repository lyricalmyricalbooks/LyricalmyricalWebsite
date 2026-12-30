// Look › Ready looks (30 December 2026): the shop's own page, drawn in each ready-made look. One click puts a look on every page of
// the draft as one undoable change; sections, words and menus stay.
import { useMemo } from "react";
import { ChevronRight } from "lucide-react";
import { DesignPicture, type DrawDesign } from "./PagePicture";
import { ThemeThumb } from "./StudioThemes";
import { designEqual } from "../../features/site/designEqual";

export type ReadyLook = { id: string; name: string };

export function StudioLooks({ design, looks, wear, onUse, draw, first, onAll }: {
  design: any;
  looks: ReadyLook[];
  /** `design` with a look on. */
  wear: (design: any, look: any) => any;
  onUse: (look: any) => void;
  draw?: DrawDesign;
  /** Only this many cards, with a way to the rest. */
  first?: number;
  onAll?: () => void;
}) {
  // The look the shop wears now comes first. It is the owner's own as soon as anything about it was changed.
  const worn = useMemo(() => looks.find(l => l.id === design?.themeLibraryPreset && designEqual(wear(design, l), design)), [design, looks]); // eslint-disable-line react-hooks/exhaustive-deps
  const cards = [{ id: worn?.id || "yours", name: worn?.name || "Yours", look: null as ReadyLook | null }, ...looks.filter(l => l !== worn).map(look => ({ id: look.id, name: look.name, look }))];
  return <section className="studio-looks" aria-label="Ready looks" data-studio-looks>
    <h3>Ready looks</h3>
    <div className="studio-look-cards">
      {cards.slice(0, first).map(c => {
        const picture = <>
          <DesignPicture id={c.look ? `look:${c.id}` : "draft"} design={() => c.look ? wear(design, c.look) : design} draw={draw} label={`Your page in the look “${c.name}”`}>
            <ThemeThumb design={c.look ? wear(design, c.look) : design} label={c.name} />
          </DesignPicture>
          <span className="studio-look-name"><strong>{c.name}</strong>{!c.look && <small>In use</small>}</span>
        </>;
        return c.look ? <button key={c.id} type="button" className="studio-look-card" data-look={c.id} aria-label={`Use the look ${c.name}`} onClick={() => onUse(c.look)}>{picture}</button>
          : <div key={c.id} className="studio-look-card" data-look={c.id} data-on>{picture}</div>;
      })}
    </div>
    {onAll && first && cards.length > first && <button type="button" className="studio-link-button studio-looks-all" onClick={onAll}>See all {cards.length} looks <ChevronRight size={14} aria-hidden /></button>}
  </section>;
}
