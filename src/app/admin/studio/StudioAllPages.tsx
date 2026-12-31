// All pages (from Colophon's designer, 31 December 2026): the whole website as pictures; click one to change it. It lies over the
// page being designed, which stays loaded underneath. A computer opens it from the page's name in the bar (AllPagesButton);
// on a phone two pictures fit side by side. "Whole website" shows every page whole, side by side (StudioWholeSite.tsx).
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Search, ChevronDown, LayoutGrid, PanelsTopLeft, Plus } from "lucide-react";
import { useFocusTrap } from "../../lib/useFocusTrap";
import { STATUS_WORDS, pageName, type PageCard, type PageGroup } from "./allPages";
import { PagePicture } from "./PagePicture";
import type { Snap } from "./pageCamera";
import { StudioWholeSite, type WholePart } from "./StudioWholeSite";
import { filterOptions, type PickerOption } from "./templatePicker";

export function AllPagesButton({ current, open, onToggle }: { current?: PickerOption; open: boolean; onToggle: () => void }) {
  return <button type="button" className="studio-picker-trigger" data-pages aria-label="Page to edit" aria-expanded={open} title="All your pages" onClick={onToggle}>
    <LayoutGrid size={16} aria-hidden />
    <span className="studio-picker-label">{current ? current.global ? "Header and footer" : current.productSlug || current.collectionSlug ? current.label : pageName(current.templateId, current.label).replace(/ \(draft\)$/, "") : "Choose a page"}</span>
    <ChevronDown size={14} aria-hidden />
  </button>;
}

export function StudioAllPages(p: {
  groups: PageGroup[]; options: PickerOption[]; current?: PickerOption;
  /** The picture of a page as the draft has it now, or null when it can't be drawn. */
  picture: (card: PageCard, wanted: () => boolean) => Promise<Snap | null>;
  onPick: (option: PickerOption) => void; onAddPage: () => void; onClose: () => void;
  /** Every page whole, side by side. Left out where there is no room for it (a phone). */
  whole?: {
    on: boolean; onChange: (on: boolean) => void; phone: boolean; lookOpen: boolean;
    partsOf: (card: PageCard) => WholePart[]; takes: (card: PageCard) => boolean;
    onOpen: (card: PageCard, partId?: string) => void; onEdge: (card: PageCard, edge: "header" | "footer") => void; onMove: (partId: string, card: PageCard, before: string | null) => void;
  };
}) {
  const listId = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [pictures, setPictures] = useState<Record<string, Snap | null>>({});
  const root = useRef<HTMLElement>(null);
  const results = useMemo(() => query.trim() ? filterOptions(p.options, query) : [], [p.options, query]);
  const everyPage = p.options.find(o => o.global);
  const whole = p.whole?.on ? p.whole : null;
  const isModal = !whole?.lookOpen;
  useFocusTrap(root, isModal, p.onClose);
  useEffect(() => { setActive(0); }, [query]);
  useEffect(() => { document.getElementById(`${listId}-${active}`)?.scrollIntoView?.({ block: "nearest" }); }, [active, listId]);
  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches) return;
    root.current?.querySelector<HTMLInputElement>("input")?.focus();
  }, []);
  // Pictures arrive one by one, in reading order, and stop when the board closes.
  const { picture } = p, cards = p.groups.flatMap(g => g.cards);
  useEffect(() => {
    if (whole) return;
    let open = true;
    for (const card of cards) void picture(card, () => open).then(snap => { if (open) setPictures(was => ({ ...was, [card.id]: snap })); });
    return () => { open = false; };
  }, [picture, !whole, cards.map(c => c.id).join("|")]); // eslint-disable-line react-hooks/exhaustive-deps

  return <section ref={root} role={isModal ? "dialog" : undefined} aria-modal={isModal ? true : undefined} className="studio-all-pages" aria-label="All pages" data-studio-all-pages data-whole={whole ? "" : undefined} data-beside-look={whole?.lookOpen || undefined} onKeyDown={e => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); if (query) setQuery(""); else p.onClose(); }
  }}>
    <header className="studio-all-pages-head">
      <div className="studio-all-pages-title"><h2>{whole ? "Your whole website" : "All pages"}</h2><p>{whole ? "Click a part to change it, or drag it. Look changes every page." : "Click one to change it."}</p></div>
      {p.whole && <div className="studio-segments" role="group" aria-label="How to show your pages">
        <button type="button" aria-pressed={!whole} onClick={() => p.whole!.onChange(false)}>Pages</button>
        <button type="button" aria-pressed={!!whole} onClick={() => p.whole!.onChange(true)}>Whole website</button>
      </div>}
      <label className="studio-library-search">
        <Search size={16} aria-hidden />
        <input role="combobox" aria-expanded={Boolean(query.trim())} aria-controls={listId} aria-label="Find a page, collection or book" aria-activedescendant={results.length ? `${listId}-${active}` : undefined}
          placeholder="Find a page, collection or book" value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => {
            if (e.key === "ArrowDown") { e.preventDefault(); setActive(i => Math.min(results.length - 1, i + 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setActive(i => Math.max(0, i - 1)); }
            else if (e.key === "Enter" && results[active]) { e.preventDefault(); p.onPick(results[active]); }
          }} />
      </label>
    </header>
    {query.trim() ? <ul id={listId} role="listbox" aria-label="Pages you can design" className="studio-all-pages-found">
      {results.map((o, i) => <li key={o.id} id={`${listId}-${i}`} role="option" aria-selected={o.id === p.current?.id} data-active={i === active || undefined} className="studio-picker-option"
        onMouseEnter={() => setActive(i)} onClick={() => p.onPick(o)}><span>{o.label}</span><small>{o.hint || o.group}</small></li>)}
      {!results.length && <li role="presentation" className="studio-picker-empty">Nothing matches “{query}”.</li>}
    </ul> : whole ? <StudioWholeSite groups={p.groups} currentId={p.current?.templateId} phone={whole.phone} picture={picture}
      partsOf={whole.partsOf} takes={whole.takes} onOpen={whole.onOpen} onEdge={whole.onEdge} onMove={whole.onMove} /> : <>
      {p.groups.map(group => <div key={group.id} className="studio-all-pages-group" role="group" aria-label={group.label} data-page-group={group.id}>
        <h3>{group.label}</h3>
        <div className="studio-all-pages-grid">
          {group.cards.map(card => <button key={card.id} type="button" className="studio-page-card" data-page-card={card.id} aria-current={card.option.id === p.current?.id ? "page" : undefined} onClick={() => p.onPick(card.option)}>
            <span className="studio-page-shot" data-waiting={!(card.id in pictures) || undefined}>{pictures[card.id] ? <PagePicture snap={pictures[card.id]} /> : card.id in pictures ? <PanelsTopLeft size={26} aria-hidden /> : <span className="studio-shot-status">Drawing…</span>}</span>
            <span className="studio-page-name"><strong>{card.label}</strong><small data-status={card.status}>{STATUS_WORDS[card.status]}</small></span>
          </button>)}
          {group.id === "pages" && <button type="button" className="studio-page-card" data-add-page onClick={p.onAddPage}>
            <span className="studio-page-shot studio-page-new"><Plus size={20} aria-hidden /><strong>Add a page</strong></span>
          </button>}
          {group.id === "pages" && everyPage && <button type="button" className="studio-page-card" data-every-page onClick={() => p.onPick(everyPage)}>
            <span className="studio-page-shot studio-page-new"><PanelsTopLeft size={20} aria-hidden /><strong>Parts on every page</strong><small>Above, below and over your pages</small></span>
          </button>}
        </div>
      </div>)}
    </>}
  </section>;
}
