// "Books" on the shop page in the new screen's one panel (31 December 2026; first built for the Colophon designer): nine ways
// to show the books as pictures, how many sit in a row, and the pieces around them in the owner's order. A piece opens its own
// few settings; "Add a piece" swaps the panel for what can be added. What each choice writes: shopPanel.ts; the settings
// listed under a piece: pieceTabs.ts.
import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ChevronRight, Eye, EyeOff, GripVertical, Lock, Minus, Plus, StickyNote, TextQuote, X, type LucideIcon } from "lucide-react";
import { SortableList, SortableRow } from "../dndSortable";
import { IconButton } from "../riso/components";
import { writeDesignValue } from "../../features/site/designModel";
import { isBuiltInShopPiece, shopPageLayout, type AddedShopPiece, type ShopPiece } from "../../features/site/shopPage";
import type { PickedField } from "./elementCatalog";
import { pieceCopy, pieceField, pieceFields } from "./pieceTabs";
import { topicsFor } from "./settingTopics";
import {
  addShopPiece, booksInRow, booksInRowPhone, buttonsPlace, oneInARow, ownPhotoShape, ownShopOrder, PHOTO_SHAPES, photoShape, placeButtons, PRICE_PLACES, pricePlace, removeShopPiece, reorderShopPieces, SHOP_LAYOUTS,
  shopLook, shopPieceFixed, shopPieceHidden, shopPieceList, shopPieceName, shopPieceValue, shopSettingsId, toggleShopPiece, updateShopPiece, writeShopPieces, type ShopView,
} from "./shopPanel";
import { StudioCopyField } from "./StudioCopyField";
import { SettingValues, TopicHead, TopicList, topicPages, type TopicPage } from "./StudioTopics";

type Change = (fn: (d: any) => any, meta?: { label?: string; coalesce?: string }) => void;
export type ShopPartProps = {
  view: ShopView; onView: (view: ShopView) => void;
  design: any; settings?: any;
  /** Looking at one category's page: it has its own values for a few settings. */
  category: boolean;
  change: Change; onNotice: (text: string, undo?: boolean) => void;
  renderField: (picked: PickedField) => ReactNode;
  onCopy: (key: string, value: string | undefined) => void;
  /** Brings the books back into view in the preview once they have been drawn again. */
  onReveal: () => void;
  onOpenCategories: () => void;
  onBack: () => void; backLabel: string;
};

const ADDABLE: { type: AddedShopPiece; title: string; hint: string; icon: LucideIcon }[] = [
  { type: "text", title: "Short note", hint: "A line or two among your books", icon: StickyNote },
  { type: "collapsible", title: "Fold-out note", hint: "Delivery, sizes or anything longer", icon: TextQuote },
  { type: "divider", title: "Line", hint: "A thin line between two pieces", icon: Minus },
];
const INTRO: Record<string, string> = {
  categories: "Let shoppers see one kind of book at a time.",
  filter: "A box to search in, a menu to sort by, and buttons for what is in stock and on sale.",
  cards: "The photo, name and price of every book.",
};

export function StudioShopPart(p: ShopPartProps) {
  const look = shopLook(p.design, p.category), list = shopPieceList(p.design), layout = shopPageLayout(look);
  const piece = list.find(x => x.id === p.view);
  // A piece that is gone (undone or removed) leaves the list on screen, never an empty panel.
  const view = piece || p.view === "add" ? p.view : "main";
  const id = view === "add" ? "" : shopSettingsId(piece?.type);
  const { first, more } = useMemo(() => pieceFields(id, look), [id, p.design, p.category]); // eslint-disable-line react-hooks/exhaustive-deps
  const words = id ? pieceCopy(id) : [];
  const field = (key: string, label?: string) => { const x = pieceField(key); return x && p.renderField({ ...x, field: { ...x.field, short: undefined, nested: undefined, visibleWhen: undefined, ...(label ? { label } : {}) } }); };

  const [topic, setTopic] = useState<string | null>(null), body = useRef<HTMLDivElement>(null), now = useContext(SettingValues);
  useEffect(() => { setTopic(null); }, [view]);
  useEffect(() => { body.current?.scrollTo?.({ top: 0 }); }, [view, topic]);

  const write = (next: ShopPiece[] | undefined, label: string, coalesce?: string) => { if (next !== list) p.change(d => writeShopPieces(d, next), { label, coalesce }); };
  const set = (settings: Record<string, any>, label: string) => p.change(d => Object.entries(settings).reduce((next, [key, value]) => writeDesignValue(next, key, value, "all"), d), { label });
  const pills = <T extends string | number>(label: string, group: string, options: { id: T; label: string }[], value: T | null, onPick: (id: T) => void) => <div className="studio-pill-field">
    <span id={`studio-pills-${group}`}>{label}</span>
    <div className="studio-pill-row" role="group" aria-labelledby={`studio-pills-${group}`} data-studio-pills={group}>
      {options.map(o => <button key={o.id} type="button" aria-pressed={value === o.id} data-pill={o.id} onClick={() => { if (value !== o.id) onPick(o.id); }}>{o.label}</button>)}
    </div>
  </div>;
  const panel = (title: string, head: ReactNode, inside: ReactNode) => <aside className="studio-inspector studio-element-inspector" aria-label={title} tabIndex={-1} data-studio-shop-panel={piece ? piece.type : view}>
    {head}<div className="studio-inspector-body" ref={body}>{inside}</div>
  </aside>;

  if (view === "add") return panel("Add a piece", <TopicHead back="Books" title="Add a piece" onBack={() => p.onView("main")} />, <>
    <p className="studio-hint studio-piece-intro">It goes right above your books. Drag it where you want it.</p>
    <div className="studio-piece-choices">
      {ADDABLE.map(a => <button key={a.type} type="button" className="studio-piece-choice" data-add-piece={a.type} onClick={() => {
        const made = addShopPiece(list, a.type);
        if (!made.id) { p.onNotice("That is as many pieces as this page can hold. Remove one first."); return; }
        write(made.list, `Add ${a.title}`);
        p.onView(a.type === "divider" ? "main" : made.id);
      }}>
        <span className="studio-piece-icon"><a.icon size={18} aria-hidden="true" /></span>
        <span className="studio-piece-choice-words"><strong>{a.title}</strong><small>{a.hint}</small></span>
        <Plus size={16} aria-hidden="true" />
      </button>)}
    </div>
  </>);

  const inRow = booksInRow(look);
  const perRow = !oneInARow(look) && <>
    {pills(layout === "wall" ? "How many across" : "Books in a row", "row", [2, 3, 4, 5, 6].map(n => ({ id: n, label: String(n) })), inRow, n => set({ productColumnsDesktop: n }, `Books in a row: ${n}`))}
    {layout !== "wall" && pills("In a row on phones", "row-phone", [1, 2, 3].map(n => ({ id: n, label: String(n) })), booksInRowPhone(look), n => set({ productColumnsMobile: n }, `Books in a row on phones: ${n}`))}
  </>;

  const main = () => <>
    <h3 className="studio-part-sub" id="studio-shop-layout">Layout</h3>
    <div className="studio-layout-tiles" data-across="3" role="group" aria-labelledby="studio-shop-layout">
      {SHOP_LAYOUTS.map(l => <button key={l.art} type="button" className="studio-layout-tile" data-shop-layout-choice={l.art} aria-pressed={layout === l.id}
        onClick={() => { if (layout !== l.id) { set({ shopPageLayout: l.id || undefined }, `Books: ${l.label}`); p.onReveal(); } }}>
        <span className="studio-shop-art" data-art={l.art} aria-hidden="true"><i /><i /><i /></span>{l.label}
      </button>)}
    </div>
    {perRow}
    {layout === "wall" && <div className="studio-piece-fields">{field("shopWallLarge", "The first book is four times as big")}</div>}
    {layout === "rows" && pills("The photo sits", "row-photo", [{ id: "", label: "In turn" }, { id: "before", label: "Before" }, { id: "after", label: "After" }, { id: "none", label: "No photo" }], look.shopRowPhotos || "",
      next => set({ shopRowPhotos: next || undefined }, "Where the photo sits in the big list"))}
    {(layout === "band" || layout === "halves") && <div className="studio-piece-fields" data-shop-own={layout}>
      <p className="studio-hint">{layout === "band" ? "The bands take" : "The photo stands on"} your website’s four colours in turn. They are the same ones your categories have.</p>
      {[1, 2, 3, 4].map(n => <div key={n}>{field(`categoryColor${n}`, `Colour ${n}`)}</div>)}
    </div>}
    <h3 className="studio-part-sub">Pieces, in order</h3>
    <div className="studio-pieces studio-value-rows" data-studio-pieces>
      <SortableList items={list} getId={b => b.id} onReorder={next => write(reorderShopPieces(list, next.map(b => b.id)), "Move a piece")}>
        {list.map(b => <SortableRow key={b.id} id={b.id} className="studio-piece-row">
          {({ handleProps }) => {
            const label = shopPieceName(b.type), hidden = shopPieceHidden(look, b), own = !isBuiltInShopPiece(b.type);
            return <div className="studio-tree-row" data-piece-row={b.type} data-hidden={hidden || undefined}>
              {shopPieceFixed(b) ? <span className="studio-grip" title="Always with the books"><Lock size={13} aria-hidden="true" /></span>
                : <button {...handleProps} type="button" className="studio-grip" aria-label={`Move ${label}`} title="Drag to move this piece"><GripVertical size={15} /></button>}
              {b.type === "divider" ? <span className="studio-tree-label"><strong>{label}</strong></span>
                : <button type="button" className="studio-tree-label" onClick={() => p.onView(b.id)}><strong>{label}</strong><small>{shopPieceValue(look, b)}</small></button>}
              {b.type !== "divider" && <ChevronRight className="studio-row-go" size={16} aria-hidden="true" />}
              {own ? <IconButton label={`Take out ${label}`} onClick={() => { write(removeShopPiece(list, b.id), `Take out ${label}`); p.onNotice(`${label} is off your shop page.`, true); }}><X size={14} /></IconButton>
                : b.type === "cards" ? <span className="studio-row-blank" aria-hidden="true" />
                : <IconButton label={`${hidden ? "Show" : "Hide"} ${label}`} onClick={() => p.change(d => toggleShopPiece(d, b.id), { label: `${hidden ? "Show" : "Hide"} ${label}` })}>{hidden ? <EyeOff size={14} /> : <Eye size={14} />}</IconButton>}
            </div>;
          }}
        </SortableRow>)}
      </SortableList>
    </div>
    <button type="button" className="studio-piece-add" onClick={() => p.onView("add")}><Plus size={16} aria-hidden="true" /> Add a piece</button>
    {ownShopOrder(p.design) && <button type="button" className="studio-text-button" onClick={() => { write(undefined, "Back to the standard order"); p.onNotice("The pieces are back in the standard order, and your notes are gone.", true); }}>Back to the standard order</button>}
  </>;

  const noteField = (b: ShopPiece, key: string, label: string, long = false) => {
    const value = typeof b.settings?.[key] === "string" ? b.settings[key] : "", edit = (v: string) => write(updateShopPiece(list, b.id, { [key]: v }), `Edit ${shopPieceName(b.type)}`, `shop-${b.id}-${key}`);
    return <label className="studio-scheme-field">{label}{long ? <textarea rows={4} value={value} onChange={e => edit(e.target.value)} /> : <input value={value} onChange={e => edit(e.target.value)} />}</label>;
  };

  const lead = (b: ShopPiece) => {
    const hidden = shopPieceHidden(look, b), name = shopPieceName(b.type);
    return <>
      {hidden && <div className="studio-note-row"><span>Hidden on your website.</span><button type="button" className="studio-text-button" onClick={() => p.change(d => toggleShopPiece(d, b.id), { label: `Show ${name}` })}>Show it</button></div>}
      {INTRO[b.type] && <p className="studio-hint studio-piece-intro">{INTRO[b.type]}</p>}
      {b.type === "title" && <p className="studio-hint studio-piece-intro">A category’s own page shows the category’s name instead.</p>}
      {b.type === "categories" && !hidden && pills("Where they sit", "buttons", [{ id: "beside", label: "Beside the title" }, { id: "row", label: "In their own row" }], buttonsPlace(look), next => p.change(d => placeButtons(d, next), { label: next === "beside" ? "Category buttons beside the title" : "Category buttons in their own row" }))}
      {b.type === "cards" && <>
        {perRow || <div className="studio-note-row"><span>This layout shows one book on each line.</span><button type="button" className="studio-text-button" onClick={() => { set({ shopPageLayout: undefined }, "Books: Grid"); p.onReveal(); }}>Show a grid</button></div>}
        {!ownPhotoShape(look) && pills("Photo shape", "shape", PHOTO_SHAPES, photoShape(look), shape => { const s = PHOTO_SHAPES.find(x => x.id === shape)!; set(s.settings, `Photo shape: ${s.label}`); })}
        {!oneInARow(look) && pills("The price sits", "price", PRICE_PLACES, pricePlace(look), place => set({ cardPriceLayout: place || undefined }, `Price: ${PRICE_PLACES.find(x => x.id === place)!.label.toLowerCase()}`))}
      </>}
      {b.type === "text" && <div className="studio-piece-fields">{noteField(b, "text", "Words", true)}
        <label className="studio-pdp-check"><input type="checkbox" checked={b.settings?.box === true} onChange={e => write(updateShopPiece(list, b.id, { box: e.target.checked }), "Soft box behind a note")} /> Soft box behind it</label></div>}
      {b.type === "collapsible" && <div className="studio-piece-fields">{noteField(b, "heading", "Heading")}{noteField(b, "body", "Words that fold out", true)}</div>}
      {(b.type !== "categories" || !hidden) && first.filter(x => b.type !== "categories" || (/^shopFilterBar/.test(x.field.key) ? look.showShopFilterBar === true : look.showCategoryChips === true)).map(x => p.renderField(x))}
      {b.type === "categories" && <button type="button" className="studio-piece-link" data-shop-categories onClick={p.onOpenCategories}><span>Your categories<small>Names, order and pictures</small></span><ChevronRight size={16} aria-hidden="true" /></button>}
      {!isBuiltInShopPiece(b.type) && <button type="button" className="studio-text-button studio-link-remove" onClick={() => { write(removeShopPiece(list, b.id), `Take out ${name}`); p.onNotice(`${name} is off your shop page.`, true); p.onView("main"); }}>Take it off the page</button>}
    </>;
  };

  const title = piece ? shopPieceName(piece.type) : "Books";
  // The pills already say these.
  const said = piece?.type === "cards" ? more.filter(x => !(x.field.key === "catalogImageFit" && !ownPhotoShape(look))) : piece?.type === "categories" && look.showShopFilterBar !== true ? [] : more;
  const topics: TopicPage[] = [
    ...(words.length ? [{ id: "words", title: "Words", icon: "words" as const, hint: words.length === 1 ? "One place to type" : `${words.length} places to type`, changed: words.filter(f => typeof p.design.copy?.[f.key] === "string").length,
      render: () => <div className="studio-part-words">{words.map(f => <StudioCopyField key={f.key} field={f} design={p.design} settings={p.settings} onChange={value => p.onCopy(f.key, value)} />)}</div> }] : []),
    ...topicPages(topicsFor(said), p.renderField, now?.changed),
  ];
  const page = topics.find(x => x.id === topic);
  if (page) return panel(title, <TopicHead back={title} title={page.title} onBack={() => setTopic(null)} />, page.render());
  return panel(title, piece ? <TopicHead back="Books" title={title} onBack={() => p.onView("main")} />
    : <header className="studio-inspector-head"><div>
      <button type="button" className="studio-back" onClick={p.onBack} aria-label={`Back to ${p.backLabel}`}><ArrowLeft size={14} aria-hidden="true" /> {p.backLabel}</button>
      <h2>{title}</h2>
    </div></header>, <>
    {piece ? lead(piece) : main()}
    {topics.length > 0 && <><h3 className="studio-part-sub">More</h3><TopicList pages={topics} onOpen={setTopic} label={`More about ${title}`} /></>}
  </>);
}
