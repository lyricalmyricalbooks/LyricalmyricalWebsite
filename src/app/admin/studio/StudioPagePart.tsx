// The one built-in part of an artist's page, the list of artists and the Bookshops page in the new screen (31 December 2026):
// layouts as pictures, how many in a row, and its pieces in the order shoppers meet them. What each page has: smallPages.ts.
import type { ReactNode } from "react";
import { ChevronRight, Eye, EyeOff } from "lucide-react";
import { IconButton } from "../riso/components";
import {
  choose, chosen, pageColumns, pageLook, pagePieceHidden, pagePieces, pageWords, setPageColumns, smallPage, togglePagePiece, type PagePiece, type PageRegion, type PageView,
} from "./smallPages";
import type { PickedField } from "./elementCatalog";
import { PiecePanel, PiecePills } from "./StudioPiecePanel";

const COUNTS = [2, 3, 4, 5, 6].map(n => ({ id: n, label: String(n) })), PHONE_COUNTS = [1, 2].map(n => ({ id: n, label: String(n) }));

export function StudioPagePart(p: {
  view: PageView; onView: (view: PageView) => void;
  design: any; settings?: any; surface: string;
  change: (fn: (d: any) => any, meta?: { label?: string; coalesce?: string }) => void;
  renderField: (picked: PickedField) => ReactNode;
  onCopy: (key: string, value: string | undefined) => void;
  /** The settings of one place on the page: room around it, sizes and colours. */
  onRegion: (region: PageRegion) => void;
  /** Shows a screen of the page in the preview. */
  onStep: (step: string) => void;
  onBack: () => void; backLabel: string;
}) {
  const page = smallPage(p.surface)!, look = pageLook(p.design, p.surface), layout = chosen(look, page.layout), pieces = pagePieces(page, look);
  // A piece this layout doesn't have leaves the list on screen, never an empty panel.
  const piece = pieces.find(x => x.id === p.view), view = piece ? piece.id : "main", rows = pageColumns(page, look);
  const columns = rows && <>
    <PiecePills label="In a row on computers" group="columns" options={COUNTS} value={rows.computer} onPick={n => p.change(d => setPageColumns(d, p.surface, "computer", n), { label: `${n} in a row` })} />
    <PiecePills label="On phones" group="phone-columns" options={PHONE_COUNTS} value={rows.phone} onPick={n => p.change(d => setPageColumns(d, p.surface, "phone", n), { label: `${n} in a row on phones` })} />
  </>;
  const eye = (x: PagePiece) => {
    const hidden = pagePieceHidden(look, x);
    return <IconButton label={`${hidden ? "Show" : "Hide"} ${x.name}`} onClick={() => p.change(d => togglePagePiece(d, p.surface, x), { label: `${hidden ? "Show" : "Hide"} ${x.name}` })}>{hidden ? <EyeOff size={14} /> : <Eye size={14} />}</IconButton>;
  };
  const anyEye = pieces.some(x => !x.fixed);

  return <PiecePanel hook={{ "data-studio-page-panel": view }} viewKey={`${p.surface}|${view}`} title={piece?.name || page.title} design={p.design} settings={p.settings} renderField={p.renderField} onCopy={p.onCopy}
    up={piece ? { label: page.title, onClick: () => p.onView("main") } : undefined} back={{ label: p.backLabel, onClick: p.onBack }} words={pageWords(page, piece ? piece.words : page.words)}>
    {piece ? <>
      {pagePieceHidden(look, piece) && <div className="studio-note-row"><span>Hidden on this page.</span><button type="button" className="studio-text-button" onClick={() => p.change(d => togglePagePiece(d, p.surface, piece), { label: `Show ${piece.name}` })}>Show it</button></div>}
      {piece.hint && <p className="studio-hint studio-piece-intro">{piece.hint}</p>}
      {piece.choice && <PiecePills label={piece.choice.label} group={piece.choice.key} options={piece.choice.options} value={chosen(look, piece.choice)} onPick={id => p.change(d => choose(d, piece.choice!, id), { label: piece.choice!.label })} />}
      {piece.regions?.some(r => r.id === page.columns?.region) && columns}
      {!!piece.regions?.length && <><h3 className="studio-part-sub">Room, size and colour</h3>
        <div className="studio-piece-inside">{piece.regions.map(r => <button key={r.id} type="button" className="studio-piece-link" data-page-region={r.id} onClick={() => p.onRegion(r)}><span>{r.label}</span><ChevronRight size={16} aria-hidden="true" /></button>)}</div></>}
    </> : <>
      {page.hint && <p className="studio-hint studio-piece-intro">{page.hint}</p>}
      <h3 className="studio-part-sub" id="studio-page-layout">{page.layout.label}</h3>
      <div className="studio-layout-tiles" role="group" aria-labelledby="studio-page-layout">
        {page.layout.options.map(l => <button key={l.id} type="button" className="studio-layout-tile" data-page-layout-choice={l.id || "usual"} aria-pressed={layout === l.id}
          onClick={() => { if (page.layout.step) p.onStep(page.layout.step); if (layout !== l.id) p.change(d => choose(d, page.layout, l.id), { label: `${page.title}: ${l.label}` }); }}>
          <span className="studio-page-art" data-art={`${p.surface}-${l.id || "usual"}`} aria-hidden="true"><i /><i /><i /><i /><i /><i /></span>{l.label}
        </button>)}
      </div>
      {columns}
      <h3 className="studio-part-sub">{page.piecesTitle}</h3>
      <div className="studio-pieces studio-value-rows">
        {pieces.map(x => { const hidden = pagePieceHidden(look, x); return <div key={x.id} className="studio-piece-row"><div className="studio-tree-row studio-page-row" data-piece-row={x.id} data-hidden={hidden || undefined}>
          <button type="button" className="studio-tree-label" onClick={() => p.onView(x.id)}><strong>{x.name}</strong>{hidden && <small>Hidden</small>}</button>
          <ChevronRight className="studio-row-go" size={16} aria-hidden="true" />{x.fixed ? anyEye && <span className="studio-row-blank" aria-hidden="true" /> : eye(x)}
        </div></div>; })}
      </div>
    </>}
  </PiecePanel>;
}
