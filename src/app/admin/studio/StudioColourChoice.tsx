// "Colours" of a whole part, as pictures: the page's own, a soft tint, every saved scheme, and Yours (three colours of its
// own, checked for readability as they are picked). What each choice writes: partColours.ts.
import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { OWN_SCHEME_ID, contrastRatio, readableOn, type OwnColours } from "../../features/site/colorSchemes";
import { colourNow, colourTiles, yoursFrom, type PlaceColours } from "./partColours";
import { ColourRow } from "./StudioColour";

const ROWS: { key: keyof OwnColours; label: string }[] = [{ key: "background", label: "Background" }, { key: "text", label: "Words" }, { key: "button", label: "Buttons" }];

export const ColourPicture = ({ design, background, text }: { design: any; background: string; text: string }) =>
  <span className="studio-choice-aa" aria-hidden="true" style={{ background, color: text, fontFamily: design?.headingFont ? `"${design.headingFont}", serif` : undefined }}>Aa</span>;

export function ColourChoice({ now, schemes, design, noPage, onPick, onSave, lost }: {
  now: PlaceColours; schemes: any[]; design: any;
  /** Leaves out the page's own colours: a footer of rising dots needs a colour the page doesn't have. */
  noPage?: boolean;
  onPick: (pick: { scheme: string; own?: OwnColours }, meta: { label: string; coalesce?: string }) => void;
  /** Keeps the part's own colours as a scheme every part can use. */
  onSave?: (colours: OwnColours) => void;
  /** Some words were given a colour of their own that can't be read on these: puts them back in the part's colour. */
  lost?: () => void;
}) {
  const every = colourTiles(schemes, design), tiles = every.filter(t => t.id || !noPage), picked = colourNow(now), mine = picked === "yours", yours = yoursFrom(now, every, design);
  const [open, setOpen] = useState<keyof OwnColours | null>(null);
  const set = (key: keyof OwnColours, colour: string) => onPick({ scheme: OWN_SCHEME_ID, own: { ...yours, [key]: colour } },
    { label: `Your colours: ${ROWS.find(r => r.key === key)!.label.toLowerCase()}`, coalesce: `own-colour:${key}` });
  const readable = (contrastRatio(yours.text, yours.background) ?? 21) >= 4.5;
  return <section className="studio-choice" data-studio-colours>
    <h3 className="studio-part-sub">Colours</h3>
    <div className="studio-choice-grid" data-five={tiles.length === 4 || undefined} data-four={(tiles.length + 1) % 4 === 0 || undefined} role="group" aria-label="Colours">
      {tiles.map(t => <button key={t.id} type="button" className="studio-choice-tile" aria-pressed={picked === t.id} data-scheme-tile={t.id || "page"}
        onClick={() => { setOpen(null); onPick({ scheme: t.id }, { label: `Colours: ${t.name}` }); }}>
        <ColourPicture design={design} background={t.background} text={t.text} />
        <span>{t.name}</span>
      </button>)}
      <button type="button" className="studio-choice-tile" aria-pressed={mine} data-scheme-tile="yours" title="Your own colours for this part"
        onClick={() => { if (now.scheme !== OWN_SCHEME_ID) onPick({ scheme: OWN_SCHEME_ID, own: yours }, { label: "Your own colours" }); setOpen("background"); }}>
        {mine || now.own ? <ColourPicture design={design} background={yours.background} text={yours.text} />
          : <span className="studio-choice-aa" data-any aria-hidden="true"><Plus size={18} /></span>}
        <span>Yours</span>
      </button>
    </div>
    {mine && <div className="studio-colour-rows" data-own-colours>
      {ROWS.map(r => <ColourRow key={r.key} label={r.label} value={yours[r.key]} open={open === r.key} onOpen={on => setOpen(on ? r.key : null)} onChange={c => set(r.key, c)} />)}
      <div className="studio-colour-foot">
        {readable && lost ? <p className="studio-colour-low" role="status">Some words have a colour of their own that is hard to read here. <button type="button" className="studio-text-button" onClick={lost}>Use this part's colour</button></p>
          : readable ? <p className="studio-colour-ok"><Check size={14} aria-hidden="true" /> Easy to read</p>
          : <p className="studio-colour-low" role="status">These words are hard to read. <button type="button" className="studio-text-button" onClick={() => set("text", readableOn(yours.background, "#111111"))}>Fix the words</button></p>}
        {onSave && <button type="button" className="studio-text-button" onClick={() => onSave(yours)}>Save for other parts</button>}
      </div>
    </div>}
  </section>;
}
