// "Header and menu" in the new screen's one panel (31 December 2026; first built for the Colophon designer): the layouts as
// pictures, the colours, what is in the header, and the menu as one list. A piece or a link opens its own few settings;
// "Add a piece" and "Add a link" swap the panel for what can be added. What each choice writes: headerPanel.ts; the
// settings shown under a piece: pieceTabs.ts.
import { HeaderPicture, WRITES_MENU } from "./layoutPictures";
import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft, ChevronRight, CircleDollarSign, Eye, EyeOff, FileText, GripVertical, Heart, Link2, Plus, RectangleHorizontal, Share2, Store, SunMoon, Tag, User, X, type LucideIcon,
} from "lucide-react";
import { SortableList, SortableRow } from "../dndSortable";
import { IconButton } from "../riso/components";
import { SectionFieldEditor } from "../ThemeEditorExtensions";
import type { OwnColours } from "../../features/site/colorSchemes";
import { writeDesignValue } from "../../features/site/designModel";
import { headerLayout } from "../../features/site/headerLayout";
import { headerOnPhoto, openingPhoto } from "../../features/site/headerOnPhoto";
import { headerSearchLook, type HeaderSearchLook } from "../../features/site/headerPieces";
import { HEADER_SPOTS, type HeaderSpot, type PlacedPiece } from "../../features/site/headerPlaces";
import { mobileNavStyle } from "../../features/site/MobileStorefrontNav";
import { shopLinkMode } from "../../features/site/navItems";
import { socialLinks } from "../../features/site/socialLinks";
import { getCopy } from "../../features/site/storeCopy";
import { COPY_SCHEMA } from "../../features/site/storeCopySchema";
import { newMenuItem, resolveHref, type MenuItem } from "../../features/site/storeMenu";
import type { PickedField } from "./elementCatalog";
import {
  addablePieces, addableLinks, addOwnLink, editOwnLink, findOwn, findRow, headerLook, headerPieces, headerTile, HEADER_TILES, tileShape, menuRows,
  linkPicture, nameLink, opensAs, parentView, phoneOnlyLink, photoParent, pieceSpot, placePiece, setLinkPicture, setOpensAs, setPhoneOnly, shownPlaces, SPOT_NAMES, pickHeaderTile, PIECE_NAMES, placedName, pieceShown, removeLink, reorderLinks, setBagLook, setSearchLook, setSmallRow, setUnderShop, togglePiece,
  type HeaderPieceId, type HeaderView, type MenuOpens, type MenuRow,
} from "./headerPanel";
import { uploadStudioImage } from "./mediaUpload";
import { placeColours, writePlaceColours } from "./partColours";
import { pieceCopy, pieceFields } from "./pieceTabs";
import { topicsFor } from "./settingTopics";
import { StudioAnnouncements } from "./StudioAnnouncements";
import { ColourChoice } from "./StudioColourChoice";
import { StudioCopyField } from "./StudioCopyField";
import { StudioHeaderBoard } from "./StudioHeaderBoard";
import { LinkPicker } from "./StudioPickers";
import { SettingValues, TopicHead, TopicList, topicPages, type TopicPage } from "./StudioTopics";

type Change = (fn: (d: any) => any, meta?: { label?: string; coalesce?: string }) => void;
export type HeaderPartProps = {
  view: HeaderView; onView: (view: HeaderView) => void;
  design: any; settings?: any; pages: any[];
  /** The pages have arrived; until then nothing may write the menu down. */
  pagesReady: boolean; pagesFailed: boolean; onLoadPages: () => void;
  /** What a link leads to, and the button that opens it. */
  leads?: (to: string) => { label: string; open: () => void } | null;
  change: Change; onNotice: (text: string, undo?: boolean) => void;
  renderField: (picked: PickedField) => ReactNode;
  onCopy: (key: string, value: string | undefined) => void;
  onOpenCategories: () => void;
  /** The shop's accounts (Theme settings › Footer & social links). */
  onOpenSocial: () => void;
  /** The sections every page shows under the header. */
  onOpenShared: () => void; sharedCount: number;
  /** The website's colour schemes, and keeping the owner's own mix as one every part can use. */
  schemes: any[]; onSaveColours: (colours: OwnColours) => void;
  onBack: () => void; backLabel: string;
};

const ADDABLE: Partial<Record<HeaderPieceId, { title?: string; hint: string; icon: LucideIcon }>> = {
  button: { hint: "Any words, any page", icon: RectangleHorizontal },
  account: { hint: "Customers sign in and see orders", icon: User },
  saved: { hint: "The hearts they have pressed", icon: Heart },
  currency: { hint: "Show prices in another currency", icon: CircleDollarSign },
  theme: { hint: "Let visitors switch", icon: SunMoon },
  social: { hint: "The accounts you have linked", icon: Share2 },
};
/** Said at the top of a piece that has little or nothing to set. */
const INTRO: Partial<Record<HeaderPieceId, string>> = {
  account: "Customers sign in here and see their orders.", saved: "The books a visitor pressed the heart on.",
  currency: "Visitors pick the currency they see prices in. You are still paid in your own.", theme: "Visitors switch your website between light and dark.",
};
const WORDS: Partial<Record<HeaderPieceId, string>> = { button: "headerButtonLabel" };
const LINK_ICONS: [RegExp, LucideIcon][] = [[/^Shop/, Store], [/^Category/, Tag], [/./, FileText]];

const copyField = (key: string, label?: string) => {
  const field = COPY_SCHEMA.flatMap(g => g.fields).find(f => f.key === key)!;
  return label ? { ...field, label, hint: undefined } : field;
};


export function StudioHeaderPart(p: HeaderPartProps) {
  const look = headerLook(p.design);
  const shopLabel = getCopy(p.design, "navShopLabel");
  const rows = useMemo(() => menuRows(p.design, p.pages, shopLabel), [p.design, p.pages, shopLabel]);
  const linkKey = p.view.startsWith("link:") ? p.view.slice(5) : "";
  const row = linkKey ? findRow(rows, linkKey) : undefined;
  // A link that is gone (undone, or removed somewhere else) leaves its list on screen, never an empty panel.
  const view = linkKey && !row ? "links" : p.view;
  const piece = view in PIECE_NAMES ? view as HeaderPieceId : null;
  const up = parentView(view, rows);
  const { first, more } = useMemo(() => pieceFields(view, look), [view, p.design]); // eslint-disable-line react-hooks/exhaustive-deps
  const words = piece ? pieceCopy(piece) : [];
  const word = (key: string, label?: string) => <StudioCopyField key={key} field={copyField(key, label)} design={p.design} settings={p.settings} onChange={value => p.onCopy(key, value)} />;

  const pills = <T extends string>(label: string, group: string, options: { id: T; label: string }[], value: T | null, onPick: (id: T) => void) => <div className="studio-pill-field">
    <span id={`studio-pills-${group}`}>{label}</span>
    <div className="studio-pill-row" role="group" aria-labelledby={`studio-pills-${group}`} data-studio-pills={group}>
      {options.map(o => <button key={o.id} type="button" aria-pressed={value === o.id} data-pill={o.id} onClick={() => { if (value !== o.id) onPick(o.id); }}>{o.label}</button>)}
    </div>
  </div>;

  const [topic, setTopic] = useState<string | null>(null), body = useRef<HTMLDivElement>(null), now = useContext(SettingValues);
  useEffect(() => { setTopic(null); }, [view]);
  useEffect(() => { body.current?.scrollTo?.({ top: 0 }); }, [view, topic]);
  const panel = (title: string, head: ReactNode, inside: ReactNode) => <aside className="studio-inspector studio-element-inspector" aria-label={title} tabIndex={-1} data-studio-header-panel={view}>
    {head}<div className="studio-inspector-body" ref={body}>{inside}</div>
  </aside>;
  const chooser = (title: string, back: string, onBack: () => void, intro: string, list: ReactNode) =>
    panel(title, <TopicHead back={back} title={title} onBack={onBack} />, <><p className="studio-hint studio-piece-intro">{intro}</p>{list}</>);
  const choice = (key: string, Icon: LucideIcon, title: string, hint: string, onClick: () => void) => <button key={key} type="button" className="studio-piece-choice" data-add-piece={key} onClick={onClick}>
    <span className="studio-piece-icon"><Icon size={18} aria-hidden="true" /></span>
    <span className="studio-piece-choice-words"><strong>{title}</strong><small>{hint}</small></span>
    <Plus size={16} aria-hidden="true" />
  </button>;

  if (view === "add") {
    const addable = addablePieces(p.design);
    return chooser("Add a piece", "Header and menu", () => p.onView("main"), "It goes where it fits the layout you picked.",
        <div className="studio-piece-choices">
          {addable.map(key => choice(key, ADDABLE[key]!.icon, PIECE_NAMES[key], ADDABLE[key]!.hint, () => {
            p.change(d => togglePiece(d, key, true), { label: `Add ${PIECE_NAMES[key]}` });
            p.onNotice(key === "social" && !socialLinks(p.design).length ? "Social icons are on. They show once you add an account." : `${PIECE_NAMES[key]} is now in your header.`, true);
            p.onView(key);
          }))}
          {!addable.length && <p className="studio-hint">Everything that can go in the header is already there.</p>}
        </div>);
  }

  // Without the pages a change here would write the menu down as if there were none.
  if (!p.pagesReady && (view === "links" || view === "addLink" || linkKey)) return panel("Menu links", <TopicHead back="Header and menu" title="Menu links" onBack={() => p.onView("main")} />,
    <div role="status" data-header-pages-wait><p className="studio-hint studio-piece-intro">{p.pagesFailed ? "Your pages didn’t load, so the menu can’t be changed yet." : "Loading your pages…"}</p>
      {p.pagesFailed && <button type="button" className="studio-piece-add" onClick={p.onLoadPages}>Try again</button>}</div>);

  if (view === "addLink") {
    const options = addableLinks(p.design, p.pages, shopLabel);
    return chooser("Add a link", "Menu links", () => p.onView("links"), "It goes at the end of the menu. Drag it where you want it.",
      <div className="studio-piece-choices">
        {choice("own", Link2, "Your own link", "Any page, book or web address", () => {
          const item = newMenuItem({ label: "New link", type: "url", value: "" });
          p.change(d => addOwnLink(d, p.pages, null, item), { label: "Add a menu link" });
          p.onView(`link:menu:${item.id}`);
        })}
        {options.map(o => choice(o.key, LINK_ICONS.find(([re]) => re.test(o.kind))![1], o.label, o.kind, () => {
          p.change(o.add, { label: `Add “${o.label}” to the menu` });
          p.onView(`link:${o.opens}`);
        }))}
      </div>);
  }

  const remove = (link: MenuRow) => {
    p.change(d => removeLink(d, p.pages, link.key), { label: `Remove menu link “${link.label}”` });
    p.onNotice(`“${link.label}” is out of the menu.${link.key.startsWith("menu:") || link.key === "shop" ? "" : " You can put it back with Add a link."}`, true);
    p.onView(up || "links");
  };

  const main = () => {
    const tile = headerTile(p.design), shape = tileShape(p.design);
    const set = (key: string, value: unknown, label: string) => p.change(d => writeDesignValue(d, key, value, "all"), { label });
    return <>
      <p className="studio-hint studio-piece-intro">The same on every page of your website.</p>
      <h3 className="studio-part-sub" id="studio-header-layout">Layout</h3>
      <div className="studio-layout-tiles" role="group" aria-labelledby="studio-header-layout">
        {HEADER_TILES.map(t => <button key={t.id || "now"} type="button" className="studio-layout-tile" data-header-layout-choice={t.id || "now"} aria-pressed={tile === t.id}
          onClick={() => (!p.pagesReady && [t.id, tile].some(x => WRITES_MENU.includes(x)) ? p.onNotice(p.pagesFailed ? "Your pages didn’t load, so this layout has to wait. Open Menu links to try again." : "Your pages are still loading. Try again in a moment.")
            : p.change(d => pickHeaderTile(d, t.id, p.pages), { label: `Header layout: ${t.label}` }))}>
          <HeaderPicture id={t.id} design={p.design} />{t.label}
        </button>)}
      </div>
      {tile === "own" && <>
        <h3 className="studio-part-sub">Where each piece sits</h3>
        <StudioHeaderBoard places={shownPlaces(p.design)} onOpen={p.onView}
          onPlace={(id, spot, before) => p.change(d => placePiece(d, id, spot, before), { label: `Move ${placedName(id)}: ${SPOT_NAMES[spot].toLowerCase()}` })} />
        <p className="studio-hint">Drag a piece where you want it. Phones keep one simple row.</p>
      </>}
      {shape === "giant" && pills("How wide your name goes", "name-width", [{ id: "100", label: "Edge to edge" }, { id: "75", label: "Three quarters" }, { id: "50", label: "Half" }], String(look.headerNameWidth ?? 100),
        next => set("headerNameWidth", Number(next), "Width of the name in the header"))}
      {shape === "giant" && pills("Pages with the big name", "name-pages", [{ id: "all", label: "Every page" }, { id: "home", label: "Home page only" }], look.headerNameHomeOnly === true ? "home" : "all",
        next => set("headerNameHomeOnly", next === "home", next === "home" ? "Big name on the home page only" : "Big name on every page"))}
      {(shape === "boxes" || shape === "tabs") && pills("Each category in its own colour", "category-colours", [{ id: "on", label: "Yes" }, { id: "off", label: "No" }], look.headerCategoryColours === false ? "off" : "on",
        next => set("headerCategoryColours", next === "on", next === "on" ? "Categories in their own colours" : "Categories in one colour"))}
      {(shape === "boxes" || shape === "tabs" || shape === "notice") && rows.some(r => r.key === "shop") && shopLinkMode(look) !== "menu" && !rows.some(r => r.key.startsWith("cat:")) && <div className="studio-note-row" data-header-needs-categories>
        <span>This one is made to show your categories. They aren’t in your menu yet.</span>
        <button type="button" className="studio-text-button" onClick={() => p.change(d => setUnderShop(d, p.pages, true), { label: "Categories in the header" })}>Show them</button></div>}
      {shape === "dock" && pills("The bar", "bar-look", [{ id: "strong", label: "Stands out" }, { id: "plain", label: "Like the header" }], look.headerBarLook === "plain" ? "plain" : "strong",
        next => set("headerBarLook", next === "plain" ? "plain" : "", next === "plain" ? "Bottom bar like the header" : "Bottom bar stands out"))}
      {shape === "notice" && <div className="studio-piece-fields">
        {word("headerLine", "A line about your shop")}
        {pills("Your opening hours", "header-hours", [{ id: "on", label: "Show" }, { id: "off", label: "Hide" }], look.showHeaderHours === false ? "off" : "on",
          next => set("showHeaderHours", next === "on", next === "on" ? "Opening hours in the header" : "No opening hours in the header"))}
        {look.showHeaderHours !== false && word("footerHours", "When you are open")}
      </div>}
      {openingPhoto(p.design) && tile !== "side" && (!shape || shape === "dock") && headerLayout(look) !== "classic" && pills("On your opening photo", "on-photo", [{ id: "off", label: "Above it" }, { id: "light", label: "On it, light" }, { id: "dark", label: "On it, dark" }], headerOnPhoto(look) || "off",
        next => p.change(d => writeDesignValue(d, "headerOnPhoto", next === "off" ? "" : next, "all"), { label: next === "off" ? "Header above the opening photo" : `Header on the opening photo, ${next} words` }))}
      <ColourChoice now={placeColours(look, "header")} schemes={p.schemes} design={p.design} onSave={p.onSaveColours}
        onPick={(pick, meta) => p.change(d => writePlaceColours(d, "header", pick), { ...meta, label: `Header: ${meta.label.toLowerCase()}` })} />
      <h3 className="studio-part-sub">What is in it</h3>
      <div className="studio-pieces studio-value-rows" data-studio-pieces>
        {headerPieces(p.design, p.settings, rows.length).map(r => <div key={r.id} className="studio-tree-row" data-piece-row={r.id} data-hidden={r.hidden || undefined}>
          <button type="button" className="studio-tree-label" onClick={() => p.onView(r.id)}><strong>{r.name}</strong><small>{r.value}</small></button>
          <ChevronRight className="studio-row-go" size={16} aria-hidden="true" />
          {r.optional ? <IconButton label={`Take out ${r.name}`} onClick={() => { p.change(d => togglePiece(d, r.id, false), { label: `Take out ${r.name}` }); p.onNotice(`${r.name} is out of your header.`, true); }}><X size={14} /></IconButton>
            : r.eye || r.hidden ? <IconButton label={`${r.hidden ? "Show" : "Hide"} ${r.name}`} onClick={() => p.change(d => togglePiece(d, r.id, r.hidden), { label: `${r.hidden ? "Show" : "Hide"} ${r.name}` })}>{r.hidden ? <EyeOff size={14} /> : <Eye size={14} />}</IconButton>
            : <span className="studio-row-blank" aria-hidden="true" />}
        </div>)}
      </div>
      <button type="button" className="studio-piece-add" onClick={() => p.onView("add")}><Plus size={16} aria-hidden="true" /> Add a piece</button>
    </>;
  };

  const linkList = (list: MenuRow[], parent: string | null, depth = 0): ReactNode => <SortableList items={list} getId={r => r.key}
    onReorder={next => p.change(d => reorderLinks(d, p.pages, parent, next.map(r => r.key)), { label: "Move a menu link" })}>
    {list.map(r => <SortableRow key={r.key} id={r.key} className="studio-piece-row">
      {({ handleProps }) => <>
        <div className="studio-tree-row" data-menu-link={r.key} data-depth={depth} style={depth ? { paddingLeft: depth * 24 } : undefined}>
          <button {...handleProps} type="button" className="studio-grip" aria-label={`Move ${r.label}`} title="Drag to move this link"><GripVertical size={15} /></button>
          <button type="button" className="studio-tree-label" onClick={() => p.onView(`link:${r.key}`)}><strong>{r.label || "No words yet"}</strong><small>{r.small ? `${r.kind}, small row` : r.kind}</small></button>
          <ChevronRight className="studio-row-go" size={16} aria-hidden="true" />
        </div>
        {r.children.length > 0 && linkList(r.children, r.key, depth + 1)}
      </>}
    </SortableRow>)}
  </SortableList>;

  const links = () => {
    const mode = shopLinkMode(look);
    const tileOf = headerTile(p.design);
    const upper = (look.navLinkTransform ?? "uppercase") === "uppercase";
    return <>
      <div className="studio-pieces studio-value-rows studio-link-rows" data-studio-panel="menus:header-links">
        {rows.length ? linkList(rows, null) : <p className="studio-hint">No links yet. Add your pages, categories or any address.</p>}
      </div>
      <button type="button" className="studio-piece-add" onClick={() => p.onView("addLink")}><Plus size={16} aria-hidden="true" /> Add a link</button>
      {rows.some(r => r.key === "shop") && pills(`Under ${shopLabel}`, "under-shop", [{ id: "menu", label: "Categories" }, { id: "link", label: "Nothing" }], mode === "menu" ? "menu" : "link",
        next => p.change(d => setUnderShop(d, p.pages, next === "menu"), { label: next === "menu" ? `Categories under ${shopLabel}` : `Nothing under ${shopLabel}` }))}
      {tileOf !== "button" && !tileShape(p.design) && pills("On phones", "phone-links", [{ id: "tabs", label: "A row" }, { id: "menu", label: "A list" }, { id: "icon", label: "Menu button" }], mobileNavStyle(look),
        next => p.change(d => writeDesignValue(d, "mobileNavStyle", next, "all"), { label: next === "tabs" ? "Phone menu as a row of links" : next === "menu" ? "Phone menu as a list that opens" : "Phone menu behind a button" }))}
      {(tileOf === "button" || tileShape(p.design) || (tileOf !== "name" && mobileNavStyle(look) === "icon")) && pills("The button opens", "phone-panel", [{ id: "box", label: "A small box" }, { id: "full", label: "The whole screen" }], look.phoneMenuFullScreen === true ? "full" : "box",
        next => p.change(d => writeDesignValue(d, "phoneMenuFullScreen", next === "full", "all"), { label: next === "full" ? "Phone menu fills the screen" : "Phone menu in a small box" }))}
      {pills("Letters", "letters", [{ id: "none", label: "As typed" }, { id: "uppercase", label: "CAPITALS" }], upper ? "uppercase" : "none",
        next => p.change(d => writeDesignValue(d, "navLinkTransform", next, "all"), { label: next === "none" ? "Menu letters as typed" : "Menu letters in capitals" }))}
    </>;
  };

  const opens = (link: MenuRow, next: MenuOpens) => p.change(d => setOpensAs(d, p.pages, link.key, next), { label: next === "photos" ? "Menu opens with photos" : next === "columns" ? "Wide menu in columns" : "Menu as a list" });
  const linkPanel = (link: MenuRow) => {
    const own = link.key.startsWith("menu:") ? findOwn(p.design?.menus?.header, link.key) : undefined;
    const edit = (patch: Partial<MenuItem>, label: string, coalesce?: string) => p.change(d => editOwnLink(d, p.pages, link.key, patch), { label, coalesce });
    const external = /^(https?:|mailto:|tel:)/i.test(own ? resolveHref(own) : "");
    const topPage = link.key.startsWith("page:"), lead = p.leads?.(link.to);
    const custom = p.design?.navLinkOverrides?.[link.key]?.label as string | undefined;
    const problem = own && (!own.label.trim() ? "Give this link some words, or remove it." : link.kind === "Nowhere yet" ? "Pick where this link goes." : "");
    return <>
      {link.key === "shop" ? word("navShopLabel", "Word") : <label className="studio-scheme-field">Word
        <input data-menu-word value={own ? own.label : custom ?? ""} placeholder={own ? "What it says" : link.label}
          onChange={e => own ? edit({ label: e.target.value }, "Rename a menu link", `menu-word-${link.key}`)
            : p.change(d => nameLink(d, p.pages, link.key, e.target.value), { label: "Rename a menu link", coalesce: `menu-word-${link.key}` })} />
      </label>}
      {!own && link.key !== "shop" && <p className="studio-hint">Only the menu changes. Leave it empty to use the {topPage ? "page" : "category"}’s own name.</p>}
      {own && <LinkPicker label="Where it goes" value={own.type === "url" ? own.value || "" : resolveHref(own)} onChange={value => edit({ type: "url", value }, "Change where a menu link goes", `menu-to-${link.key}`)} />}
      {problem && <p role="status" className="studio-link-problem">{problem}</p>}
      {external && <p className="studio-hint">Links to another website open in a new tab.</p>}
      {topPage && !tileShape(p.design) && pills("Where it sits", "row", [{ id: "main", label: "Main menu" }, { id: "small", label: "Small row" }], link.small ? "small" : "main",
        next => p.change(d => setSmallRow(d, p.pages, link.key, next === "small"), { label: next === "small" ? "Move a link to the small row" : "Move a link to the main menu" }))}
      {rows.some(r => r.key === link.key) && pills("Where it shows", "phone-only", [{ id: "all", label: "Everywhere" }, { id: "phone", label: "Only in the phone menu" }], phoneOnlyLink(p.design, link.key) ? "phone" : "all",
        next => p.change(d => setPhoneOnly(d, p.pages, link.key, next === "phone"), { label: next === "phone" ? "A menu link only on phones" : "A menu link everywhere" }))}
      {own && parentView(view, rows) === "links" && <>
        {link.children.length > 0 && <>
          <h3 className="studio-part-sub">Links under it</h3>
          <div className="studio-pieces studio-value-rows studio-link-rows">{linkList(link.children, link.key)}</div>
        </>}
        <button type="button" className="studio-piece-add" onClick={() => {
          const item = newMenuItem({ label: "New link", type: "url", value: "" });
          p.change(d => addOwnLink(d, p.pages, link.key, item), { label: "Add a link under another" });
          p.onView(`link:menu:${item.id}`);
        }}><Plus size={16} aria-hidden="true" /> Add a link under it</button>
        {link.children.length > 0 && <MegaMenu item={own} edit={edit} pills={pills} opens={opensAs(p.design, link.key)} onOpens={next => opens(link, next)} />}
      </>}
      {!own && link.children.length > 0 && <div data-studio-panel="menus:opens">
        {pills<MenuOpens>("They open as", "mega", [{ id: "list", label: "A list" }, { id: "photos", label: "Photos" }], opensAs(p.design, link.key), next => opens(link, next))}
        {opensAs(p.design, link.key) === "photos" && <p className="studio-hint">Each category shows its own picture, or its first book’s. Phones show a list.</p>}
      </div>}
      {photoParent(p.design, rows, link.key) && <div data-studio-link-picture><SectionFieldEditor field={{ key: "image", label: "Its picture in the menu", kind: "image" } as any} value={linkPicture(p.design, link.key)} settings={{}}
        onChange={value => p.change(d => setLinkPicture(d, p.pages, link.key, String(value || "")), { label: "Change a menu picture", coalesce: `menu-picture-${link.key}` })} uploadFile={uploadStudioImage} />
        <p className="studio-hint">Leave it empty to use the photo of what it leads to.</p></div>}
      {lead && <button type="button" className="studio-piece-link" data-link-leads onClick={lead.open}><span>{lead.label}</span><ChevronRight size={16} aria-hidden="true" /></button>}
      {link.key.startsWith("cat:") && <button type="button" className="studio-piece-link" onClick={p.onOpenCategories}><span>Change your categories</span><ChevronRight size={16} aria-hidden="true" /></button>}
      <button type="button" className="studio-text-button studio-link-remove" onClick={() => remove(link)}>Take it out of the menu</button>
    </>;
  };

  const pieceLead = (key: HeaderPieceId) => {
    const hidden = !pieceShown(p.design, key);
    const classic = headerLayout(look) === "classic";
    const list = Array.isArray(look.announcements) ? look.announcements : [];
    return <>
      {hidden && <div className="studio-note-row"><span>Hidden on your website.</span><button type="button" className="studio-text-button" onClick={() => p.change(d => togglePiece(d, key, true), { label: `Show ${PIECE_NAMES[key]}` })}>Show it</button></div>}
      {pieceSpot(p.design, key) && !hidden && pills<HeaderSpot>("Where it sits", "spot", HEADER_SPOTS.map(id => ({ id, label: SPOT_NAMES[id] })), pieceSpot(p.design, key),
        next => p.change(d => placePiece(d, key as PlacedPiece, next), { label: `Move ${PIECE_NAMES[key]}: ${SPOT_NAMES[next].toLowerCase()}` }))}
      {INTRO[key] && <p className="studio-hint studio-piece-intro">{INTRO[key]}</p>}
      {key === "links" && links()}
      {key === "search" && <>
        {pills<HeaderSearchLook>("Show it as", "search", [{ id: "word", label: "Word" }, { id: "icon", label: "Icon" }, { id: "box", label: "Box" }], headerSearchLook(look), next => p.change(d => setSearchLook(d, next), { label: `Search as ${next === "icon" ? "an icon" : `a ${next}`}` }))}
        {headerSearchLook(look) === "word" && word("navSearch", "Word")}
        {word("searchPlaceholder", "Hint inside the box")}
        <p className="studio-hint">Phones show the small icon, so there is room for your name.</p>
      </>}
      {key === "bag" && !classic && pills("Show it as", "bag", [{ id: "word", label: "Word" }, { id: "button", label: "Button" }], look.headerActionsAsWords === true ? "word" : "button", next => p.change(d => setBagLook(d, next === "word"), { label: `Bag as a ${next}` }))}
      {key === "bag" && classic && <p className="studio-hint studio-piece-intro">Big name shows the bag with the number of things in it and the total.</p>}
      {key === "logo" && !look.logoUrl && word("siteName", "Your shop’s name")}
      {WORDS[key] && word(WORDS[key]!, "Word")}
      {key === "social" && <><p className="studio-hint studio-piece-intro">{socialLinks(p.design).length ? `${socialLinks(p.design).map(l => l.name).join(", ")}. On phones they sit in the menu.` : "Add your accounts and their icons show here."}</p>
        <button type="button" className="studio-piece-link" onClick={p.onOpenSocial}><span>{socialLinks(p.design).length ? "Change your accounts" : "Add your accounts"}</span><ChevronRight size={16} aria-hidden="true" /></button></>}
      {first.filter(x => x.field.key !== "announcementText" || !list.length).map(x => p.renderField(x))}
      {key === "announcement" && <StudioAnnouncements design={p.design} change={p.change} onNotice={p.onNotice} />}
    </>;
  };

  const title = view === "main" ? "Header and menu" : piece ? PIECE_NAMES[piece] : row?.label || "Link";
  const back = !up ? p.backLabel : up === "main" ? "Header and menu" : up === "links" ? "Menu links" : findRow(rows, up.slice(5))?.label || "Menu links";
  // A piece's rarer settings, by thing, each on a page of its own (StudioTopics.tsx).
  const topics: TopicPage[] = [
    ...(words.length ? [{ id: "words", title: "Words", icon: "words" as const, hint: words.length === 1 ? "One place to type" : `${words.length} places to type`, changed: words.filter(f => typeof p.design.copy?.[f.key] === "string").length,
      render: () => <div className="studio-part-words">{words.map(f => word(f.key))}</div> }] : []),
    ...topicPages(topicsFor(more), p.renderField, now?.changed),
  ];
  const page = topics.find(x => x.id === topic);
  if (page) return panel(title, <TopicHead back={title} title={page.title} onBack={() => setTopic(null)} />, page.render());
  return panel(title, up ? <TopicHead back={back} title={title} onBack={() => p.onView(up)} />
    : <header className="studio-inspector-head"><div>
      <button type="button" className="studio-back" onClick={p.onBack} aria-label={`Back to ${back}`}><ArrowLeft size={14} aria-hidden="true" /> {back}</button>
      <h2>{title}</h2>
    </div></header>, <>
    {view === "main" ? main() : piece ? pieceLead(piece) : row ? linkPanel(row) : null}
    {topics.length > 0 && <><h3 className="studio-part-sub">More</h3><TopicList pages={topics} onOpen={setTopic} label={`More about ${title}`} /></>}
    {view === "main" && <button type="button" className="studio-piece-link" data-header-shared onClick={p.onOpenShared}><span>Sections under the header<small>{p.sharedCount ? `${p.sharedCount} on every page` : "None yet"}</small></span><ChevronRight size={16} aria-hidden="true" /></button>}
  </>);
}

/** The links under one of the owner's links: a plain drop-down, a wide menu in columns with an optional picture, or photo cards. */
function MegaMenu({ item, edit, pills, opens, onOpens }: {
  opens: MenuOpens; onOpens: (next: MenuOpens) => void;
  item: MenuItem; edit: (patch: Partial<MenuItem>, label: string, coalesce?: string) => void;
  pills: (label: string, group: string, options: { id: string; label: string }[], value: string, onPick: (id: string) => void) => ReactNode;
}) {
  return <div data-studio-panel="menus:mega">
    {pills("They open as", "mega", [{ id: "list", label: "A list" }, { id: "columns", label: "Columns" }, { id: "photos", label: "Photos" }], opens, next => onOpens(next as MenuOpens))}
    {opens === "photos" && <p className="studio-hint">Open a link above to give it its own picture. Without one it shows the photo of what it leads to. Phones show a list.</p>}
    {opens === "columns" && <div className="studio-piece-fields">
      <p className="studio-hint">Each link heads a column, with its own links under it. Add a picture to show a card beside the columns.</p>
      <SectionFieldEditor field={{ key: "featuredImage", label: "Picture", kind: "image" } as any} value={item.featuredImage || ""} settings={{}}
        onChange={value => edit({ featuredImage: String(value || "") }, "Change the menu picture", "menu-mega-picture")} uploadFile={uploadStudioImage} />
      <label className="studio-scheme-field">Words on the picture
        <input value={item.featuredTitle || ""} onChange={e => edit({ featuredTitle: e.target.value }, "Change the picture’s words", "menu-mega-title")} />
      </label>
      <LinkPicker label="Where the picture goes" value={item.featuredLink || ""} onChange={value => edit({ featuredLink: value }, "Change where the picture goes")} />
    </div>}
  </div>;
}
