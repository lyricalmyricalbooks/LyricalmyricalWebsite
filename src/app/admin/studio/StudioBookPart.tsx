// "Photos and buying" on a book's page in the new screen's one panel (31 December 2026; first built for the Colophon
// designer): four layouts as pictures, the photos, and the pieces beside them in the owner's order. A piece opens its own
// few settings; "Add a piece" swaps the panel for what can be added. The rows under the book (recommended books, reviews,
// recently viewed) use the same panel. What each choice writes: bookPanel.ts; the settings under a piece: pieceTabs.ts.
import { BookPicture } from "./layoutPictures";
import { useContext, useMemo, useState, type ReactNode } from "react";
import { BadgeCheck, BookOpen, ChevronDown, ChevronRight, Clock, Eye, EyeOff, GripVertical, HelpCircle, ListChecks, Lock, MapPin, Minus, Plus, StickyNote, TextQuote, X, type LucideIcon } from "lucide-react";
import { SortableList, SortableRow } from "../dndSortable";
import { IconButton } from "../riso/components";
import { writeDesignValue } from "../../features/site/designModel";
import { isBuiltIn, updateBlock, type CustomBlockType, type ProductBlock } from "../../features/site/productBlocks";
import {
  addBookPiece, BOOK_LAYOUTS, bookLayout, bookLook, bookPieceHidden, bookPieceList, bookPieceName, bookPieceRows, bookPieceValue, bookScope, bookSettingsId, canHide, detailsApart, findBookPiece, isBookRow, isSometimes, ownBookOrder,
  PHOTO_WAYS, pickBookLayout, removeBookPiece, reorderBookPieces, sometimesHint, toggleBookPiece, writeBookPieces, type BookView,
} from "./bookPanel";
import { getCopy } from "../../features/site/storeCopy";
import type { PickedField } from "./elementCatalog";
import type { StructureItem } from "./pageStructure";
import { pieceCopy, pieceFields } from "./pieceTabs";
import { PIECE_SAMPLES } from "./settingSamples";
import { ConnectableField, DynamicSourcesContext } from "./StudioConnect";
import { PiecePanel, PiecePills } from "./StudioPiecePanel";
import { LinkPicker } from "./StudioPickers";

type Change = (fn: (d: any) => any, meta?: { label?: string; coalesce?: string }) => void;
export type BookPartProps = {
  view: BookView; onView: (view: BookView) => void;
  design: any; settings?: any;
  /** The page being changed: the one every book uses, or another book page layout. */
  surface: string; surfaceName: string;
  change: Change; onNotice: (text: string, undo?: boolean) => void;
  renderField: (picked: PickedField) => ReactNode;
  onCopy: (key: string, value: string | undefined) => void;
  /** Brings the photos back into view in the preview once they have been drawn again. */
  onReveal: () => void;
  /** Parts drawn inside this view that keep settings of their own. */
  inside: StructureItem[]; onInside: (item: StructureItem) => void;
  /** A row under the book (recommended, recently viewed) that the owner has turned off, and turning it on. */
  rowHidden: boolean; onShowRow: () => void;
  onBack: () => void; backLabel: string;
};

const ADDABLE: { type: CustomBlockType | "divider"; title: string; hint: string; icon: LucideIcon }[] = [
  { type: "text", title: "Short note", hint: "A line or two beside the photos", icon: StickyNote },
  { type: "collapsible", title: "Fold-out note", hint: "Delivery, returns or anything longer", icon: TextQuote },
  { type: "badge", title: "Badge", hint: "Signed, staff pick, last copies", icon: BadgeCheck },
  { type: "customField", title: "A detail of the book", hint: "One of your own book details", icon: ListChecks },
  { type: "lookInside", title: "Look inside", hint: "A link to sample pages or a video", icon: BookOpen },
  { type: "divider", title: "Line", hint: "A thin line between two pieces", icon: Minus },
];
/** Lines the shop already knows how to write; each has one switch. */
const READY: { key: string; title: string; hint: string; icon: LucideIcon }[] = [
  { key: "showPdpShipBy", title: "When it ships", hint: "The day a parcel would leave", icon: Clock },
  { key: "showPdpPickup", title: "Where to pick it up", hint: "Your pickup places, once they are set up", icon: MapPin },
  { key: "showPdpAskQuestion", title: "Ask a question", hint: "A small form that lands in your Messages", icon: HelpCircle },
];
const INTRO: Record<string, string> = {
  details: "The description, the page count and size, and the tabs beside them.",
  bundle: "One other book, offered together with this one.",
  related: "Other books a shopper might like. You can pick them yourself in Books.",
  recent: "Books this shopper looked at before. It shows once they have looked at another one.",
};

export function StudioBookPart(p: BookPartProps) {
  const look = bookLook(p.design, p.surface), list = bookPieceList(p.design, p.surface), layout = bookLayout(look), apart = detailsApart(look);
  const piece = findBookPiece(list, p.view), fixed = ["photos", "bundle", "add"].includes(p.view) || isBookRow(p.view);
  // A piece that is gone (undone or removed) leaves the list on screen, never an empty panel.
  const view = piece || fixed ? p.view : "main", row = isBookRow(view);
  const type = piece?.type || view, name = bookPieceName(type), id = bookSettingsId(type);
  const { first, more } = useMemo(() => pieceFields(id, look), [id, p.design, p.surface]); // eslint-disable-line react-hooks/exhaustive-deps
  const words = id ? pieceCopy(id) : [];
  const scope = bookScope(p.surface);
  const [fold, setFold] = useState(false);

  const write = (next: ProductBlock[] | undefined, label: string, coalesce?: string) => { if (next !== list) p.change(d => writeBookPieces(d, p.surface, next), { label, coalesce }); };
  const set = (key: string, value: any, label: string) => p.change(d => writeDesignValue(d, key, value, scope), { label });
  const base = { hook: { "data-studio-book-panel": type }, viewKey: `${p.surface}|${view}`, design: p.design, settings: p.settings, renderField: p.renderField, onCopy: p.onCopy, back: { label: p.backLabel, onClick: p.onBack } };
  const up = { label: bookPieceName("main"), onClick: () => p.onView("main") };

  if (view === "add") return <PiecePanel {...base} title="Add a piece" up={up}>
    <p className="studio-hint studio-piece-intro">It goes right under Add to bag. Drag it where you want it.</p>
    <div className="studio-piece-choices">
      {ADDABLE.map(a => <Choice key={a.type} id={a.type} title={a.title} hint={a.hint} icon={a.icon} onClick={() => {
        const made = addBookPiece(list, a.type);
        if (!made.id) { p.onNotice("That is as many pieces as this page can hold. Remove one first."); return; }
        write(made.list, `Add ${a.title}`);
        p.onView(a.type === "divider" ? "main" : made.id);
      }} />)}
    </div>
    {READY.some(r => look[r.key] !== true) && <>
      <h3 className="studio-part-sub">Written by your shop</h3>
      <div className="studio-piece-choices">
        {READY.filter(r => look[r.key] !== true).map(r => <Choice key={r.key} id={r.key} title={r.title} hint={r.hint} icon={r.icon} onClick={() => { set(r.key, true, `Add ${r.title}`); p.onNotice(`“${r.title}” is now under Add to bag.`, true); p.onView("buy"); }} />)}
      </div>
    </>}
  </PiecePanel>;

  const open = (to: BookView, title: string, note?: string) => <button type="button" className="studio-tree-label" onClick={() => p.onView(to)}><strong>{title}</strong>{note && <small>{note}</small>}</button>;
  const go = <ChevronRight className="studio-row-go" size={16} aria-hidden="true" />;
  const blank = <span className="studio-row-blank" aria-hidden="true" />;
  const lock = (why: string) => <span className="studio-grip" title={why}><Lock size={13} aria-hidden="true" /></span>;
  const eye = (label: string, hidden: boolean, onClick: () => void) => <IconButton label={`${hidden ? "Show" : "Hide"} ${label}`} onClick={onClick}>{hidden ? <EyeOff size={14} /> : <Eye size={14} />}</IconButton>;
  const pieceEye = (b: ProductBlock) => { const hidden = bookPieceHidden(look, b), label = bookPieceName(b.type); return eye(label, hidden, () => p.change(d => toggleBookPiece(d, p.surface, b.id), { label: `${hidden ? "Show" : "Hide"} ${label}` })); };
  const takeOut = (b: ProductBlock) => { const label = bookPieceName(b.type); write(removeBookPiece(list, b.id), `Take out ${label}`); p.onNotice(`${label} is off your book pages.`, true); };
  const bundleOff = look.showBundleWidget === false;

  const main = () => {
    const rows = bookPieceRows(list, apart), details = apart ? list.find(b => b.type === "details") : undefined, sometimes = list.filter(b => isSometimes(b.type));
    return <>
      {p.surface !== "productPage" && <p className="studio-hint studio-piece-intro">These changes are for books that use “{p.surfaceName}”.</p>}
      <h3 className="studio-part-sub" id="studio-book-layout">Layout</h3>
      <div className="studio-layout-tiles" role="group" aria-labelledby="studio-book-layout">
        {BOOK_LAYOUTS.map(l => <button key={l.id} type="button" className="studio-layout-tile" data-book-layout-choice={l.id} aria-pressed={layout === l.id}
          onClick={() => { if (layout !== l.id) { p.change(d => pickBookLayout(d, p.surface, l.id), { label: `Book page: ${l.label}` }); p.onReveal(); } }}>
          <BookPicture id={l.id} />{l.label}
        </button>)}
      </div>
      <p className="studio-hint">{layout === "top" ? "Shoppers scroll past the photo to reach Add to bag." : "Phones always show the photo first."}</p>
      <div className="studio-pieces studio-value-rows"><div className="studio-piece-row"><div className="studio-tree-row" data-piece-row="photos">{lock("The layout places the photos")}{open("photos", "Photos", layout === "column" ? "One under another" : PHOTO_WAYS.find(w => w.id === (look.productImageLayout === "grid" ? "grid" : "slider"))!.label)}{go}{blank}</div></div></div>
      <h3 className="studio-part-sub">Pieces, in order</h3>
      <div className="studio-pieces studio-value-rows" data-studio-pieces>
        <SortableList items={rows} getId={b => b.id} onReorder={next => write(reorderBookPieces(list, next.map(b => b.id)), "Move a piece")}>
          {rows.map(b => <SortableRow key={b.id} id={b.id} className="studio-piece-row">
            {({ handleProps }) => {
              const label = bookPieceName(b.type), line = b.type === "divider";
              return <div className="studio-tree-row" data-piece-row={b.type} data-hidden={bookPieceHidden(look, b) || undefined}>
                <button {...handleProps} type="button" className="studio-grip" aria-label={`Move ${label}`} title="Drag to move this piece"><GripVertical size={15} /></button>
                {line ? <span className="studio-tree-label"><strong>{label}</strong></span> : open(b.id, label, bookPieceValue(look, b))}
                {!line && go}
                {!isBuiltIn(b.type) ? <IconButton label={`Take out ${label}`} onClick={() => takeOut(b)}><X size={14} /></IconButton> : canHide(b, apart) ? pieceEye(b) : blank}
              </div>;
            }}
          </SortableRow>)}
        </SortableList>
      </div>
      <button type="button" className="studio-piece-add" onClick={() => p.onView("add")}><Plus size={16} aria-hidden="true" /> Add a piece</button>
      <h3 className="studio-part-sub">Always under them</h3>
      <div className="studio-pieces studio-value-rows">
        {details && <div className="studio-piece-row"><div className="studio-tree-row" data-piece-row="details">{lock("Shown as sections, it can be moved like the others")}{open(details.id, bookPieceName("details"), bookPieceValue(look, details))}{go}{blank}</div></div>}
        <div className="studio-piece-row"><div className="studio-tree-row" data-piece-row="bundle" data-hidden={bundleOff || undefined}>{lock("Always under the buying part")}{open("bundle", bookPieceName("bundle"), bundleOff ? "Hidden" : "When there is a book to pair it with")}{go}
          {eye(bookPieceName("bundle"), bundleOff, () => set("showBundleWidget", bundleOff, `${bundleOff ? "Show" : "Hide"} Bought together`))}</div></div>
      </div>
      <details className="studio-piece-sometimes" open={fold} onToggle={e => setFold(e.currentTarget.open)}>
        <summary><span>Only on some books</span><ChevronDown size={16} aria-hidden="true" /></summary>
        <div className="studio-pieces studio-value-rows">{sometimes.map(b => <div key={b.id} className="studio-piece-row"><div className="studio-tree-row" data-piece-row={b.type} data-hidden={bookPieceHidden(look, b) || undefined}>
          {open(b.id, bookPieceName(b.type), bookPieceHidden(look, b) ? "Hidden" : sometimesHint(b.type))}{go}{pieceEye(b)}</div></div>)}</div>
      </details>
      {ownBookOrder(p.design, p.surface) && <button type="button" className="studio-text-button" onClick={() => { write(undefined, "Back to the standard order"); p.onNotice(p.surface === "productPage" ? "The pieces are back in the standard order, and the ones you added are gone." : "This page follows your other book pages again.", true); }}>
        {p.surface === "productPage" ? "Back to the standard order" : "Follow your other book pages"}</button>}
    </>;
  };

  const lead = () => {
    const hidden = piece ? bookPieceHidden(look, piece) : view === "bundle" ? bundleOff : row && p.rowHidden;
    const show = () => piece ? p.change(d => toggleBookPiece(d, p.surface, piece.id), { label: `Show ${name}` }) : view === "bundle" ? set("showBundleWidget", true, "Show Bought together") : p.onShowRow();
    return <>
      {hidden && <div className="studio-note-row"><span>Hidden on your website.</span><button type="button" className="studio-text-button" onClick={show}>Show it</button></div>}
      {(INTRO[type] || (isSometimes(type) && !PIECE_SAMPLES[type])) && <p className="studio-hint studio-piece-intro">{INTRO[type] || `${sometimesHint(type)}.`}</p>}
      {type === "photos" && (layout === "column"
        ? <div className="studio-note-row"><span>This layout shows every photo, one under another.</span><button type="button" className="studio-text-button" onClick={() => p.change(d => pickBookLayout(d, p.surface, "left"), { label: "Book page: Photo on the left" })}>Show one at a time</button></div>
        : <PiecePills label="Show them" group="photos" options={PHOTO_WAYS} value={look.productImageLayout === "grid" ? "grid" : "slider"} onPick={way => set("productImageLayout", way, `Photos: ${PHOTO_WAYS.find(w => w.id === way)!.label.toLowerCase()}`)} />)}
      {piece && !isBuiltIn(piece.type) && <OwnPieceFields piece={piece} name={name} edit={(patch, key) => write(updateBlock(list, piece.id, patch), `Edit ${name}`, `pdp-${piece.id}-${key}`)} />}
      {type === "buy" && <label className="studio-scheme-field studio-piece-fields">Words on the button
        <input data-book-button-words value={look.addToBagLabel || getCopy(p.design, "addToBagLabel")} onChange={e => {
          // The older setting wins over Text & labels, so while it is filled it is the one to change.
          if (look.addToBagLabel) p.change(d => writeDesignValue(d, "addToBagLabel", e.target.value, scope), { label: "Words on Add to bag", coalesce: "pdp-buy-words" });
          else p.onCopy("addToBagLabel", e.target.value);
        }} /></label>}
      {first.filter(x => !(x.field.key === "productImageMaxWidth" && layout === "top" && Number(look.productImageMaxWidth || 0) <= 760)).map(x => p.renderField(x))}
      {piece && !isBuiltIn(piece.type) && <button type="button" className="studio-text-button studio-link-remove" onClick={() => { takeOut(piece); p.onView("main"); }}>Take it off the page</button>}
    </>;
  };

  return <PiecePanel {...base} samples={PIECE_SAMPLES[type]} title={name} up={view === "main" || row ? undefined : up} words={words} more={Number(look.pdpTitleSize) > 0 ? more.filter(x => x.field.key !== "productTitleSize") : more}
    pages={p.inside.length ? [{ id: "inside", title: "Smaller parts", icon: "layout", hint: "Room, size and colour of each", render: () => <div className="studio-piece-inside">{p.inside.map(item => <button key={item.key} type="button" className="studio-piece-link" onClick={() => p.onInside(item)}><span>{item.label}</span><ChevronRight size={16} aria-hidden="true" /></button>)}</div> }] : []}>
    {view === "main" ? main() : lead()}
  </PiecePanel>;
}

const Choice = ({ id, title, hint, icon: Icon, onClick }: { id: string; title: string; hint: string; icon: LucideIcon; onClick: () => void }) => <button type="button" className="studio-piece-choice" data-add-piece={id} onClick={onClick}>
  <span className="studio-piece-icon"><Icon size={18} aria-hidden="true" /></span>
  <span className="studio-piece-choice-words"><strong>{title}</strong><small>{hint}</small></span>
  <Plus size={16} aria-hidden="true" />
</button>;

/** An added piece's own words and choices; each can also come from a detail of the book. */
function OwnPieceFields({ piece, name, edit }: { piece: ProductBlock; name: string; edit: (patch: Record<string, any>, key: string) => void }) {
  const ctx = useContext(DynamicSourcesContext), s = piece.settings || {}, details = ctx?.fields || [];
  const field = (key: string, label: string, long = false) => <ConnectableField key={key} fieldKind={long ? "textarea" : "text"} label={label} value={s[key]} onChange={v => edit({ [key]: v }, key)}>
    <label className="studio-scheme-field">{label}
      {long ? <textarea rows={3} value={typeof s[key] === "string" ? s[key] : ""} onChange={e => edit({ [key]: e.target.value }, key)} /> : <input value={typeof s[key] === "string" ? s[key] : ""} onChange={e => edit({ [key]: e.target.value }, key)} />}
    </label>
  </ConnectableField>;
  const tick = (key: string, label: string) => <label className="studio-pdp-check"><input type="checkbox" checked={s[key] === true} onChange={e => edit({ [key]: e.target.checked }, key)} /> {label}</label>;
  const connected = piece.type !== "customField" && Object.values(s).some(v => v && typeof v === "object");
  return <div className="studio-piece-fields">
    {piece.type === "text" && <>{field("bold", "Bold words first (optional)")}{field("text", "Words", true)}{tick("box", "Soft box behind it")}</>}
    {piece.type === "collapsible" && <>{field("heading", "Heading")}{field("body", "Words that fold out", true)}</>}
    {piece.type === "badge" && <>{field("label", "Words")}
      <PiecePills label="Colour" group="tone" options={[{ id: "accent", label: "Your accent" }, { id: "success", label: "Green" }, { id: "warning", label: "Amber" }, { id: "danger", label: "Red" }]} value={s.tone || "accent"} onPick={tone => edit({ tone }, "tone")} /></>}
    {piece.type === "lookInside" && <>{field("label", "Words")}<LinkPicker label="Where it goes" value={s.link || ""} onChange={v => edit({ link: v }, "link")} />
      {!s.link && <p className="studio-hint">It shows on your website once it has somewhere to go.</p>}</>}
    {piece.type === "customField" && <>
      <label className="studio-scheme-field">Detail
        <select value={s.fieldKey || ""} onChange={e => edit({ fieldKey: e.target.value }, "fieldKey")}>
          <option value="">Choose a detail…</option>
          {details.map(f => <option key={f.key} value={f.key}>{f.label}</option>)}
        </select></label>
      {!details.length && <p className="studio-hint">Add your own details first: Books, open a book, More details, Book fields.</p>}
      {field("label", "Words before it (optional)")}</>}
    {connected && tick("hideWhenEmpty", `Leave ${name.toLowerCase()} out when the detail is empty`)}
  </div>;
}
