// "Footer" in the new screen's one panel (31 December 2026; first built for the Colophon designer): its layouts as pictures,
// the rising dots, the colours, what is in the footer, and its links in groups the owner names. A piece or a link opens its
// own few settings; "Add a piece" and "Add a link" swap the panel for what can be added. What each choice writes:
// footerPanel.ts; the settings shown under a piece: pieceTabs.ts.
import { AdminButton } from "./AdminLink";
import { FooterPicture } from "./layoutPictures";
import { Fragment, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft, ArrowUp, ArrowUpToLine, CalendarDays, ChevronRight, CircleDollarSign, CreditCard, Eye, EyeOff, FileText, GripVertical, Link2, Mail, Plus, ScrollText, Share2, Store, Tag, X, type LucideIcon,
} from "lucide-react";
import { SortableList, SortableRow } from "../dndSortable";
import { IconButton } from "../riso/components";
import type { OwnColours } from "../../features/site/colorSchemes";
import { writeDesignValue } from "../../features/site/designModel";
import { isAutomatic } from "../../features/site/footerNavigation";
import { FOOTER_SPOTS, type FooterSpot } from "../../features/site/footerPlaces";
import { inviteHeading, movingLine, shapeHoldsSignup } from "../../features/site/footerShapes";
import { footerSignup } from "../../features/site/footerStyle";
import { socialLinks } from "../../features/site/socialLinks";
import { COPY_SCHEMA } from "../../features/site/storeCopySchema";
import { newMenuItem, resolveHref, type MenuItem } from "../../features/site/storeMenu";
import type { PickedField } from "./elementCatalog";
import {
  addableFooterLinks, addableFooterPieces, addFooterLink, addGroup, countFooterLinks, dotsOn, editFooterLink, findFooterLink, findStored, FOOTER_PIECE_NAMES, FOOTER_TILES, footerColours, footerGroupRows,
  footerLook, footerParentView, footerPieces, footerPieceShown, footerPieceSpot, footerTile, footerTileShape, LINK_COPY, madeForSignup, moveGroup, moveToGroup, nameGroup, pickFooterTile, placeFooterPiece, removeFooterLink, removeGroup,
  reorderChildren, reorderFooterLinks, setDots, setSignupPlace, showSignupHere, toggleFooterPiece, writeFooterColours,
  type FooterLinkRow, type FooterPieceId, type FooterView,
} from "./footerPanel";
import { SPOT_NAMES } from "./headerPanel";
import { pieceCopy, pieceField, pieceFields } from "./pieceTabs";
import { topicsFor } from "./settingTopics";
import { ColourChoice } from "./StudioColourChoice";
import { StudioCopyField } from "./StudioCopyField";
import { LinkPicker } from "./StudioPickers";
import { SettingValues, TopicHead, TopicList, topicPages, type TopicPage } from "./StudioTopics";

type Change = (fn: (d: any) => any, meta?: { label?: string; coalesce?: string }) => void;
export type FooterPartProps = {
  view: FooterView; onView: (view: FooterView) => void;
  design: any; settings?: any; pages: any[];
  /** The pages have arrived; until then nothing may write the links down. */
  pagesReady: boolean; pagesFailed: boolean; onLoadPages: () => void;
  /** What a link leads to, and the button that opens it. */
  leads?: (to: string) => { label: string; open: () => void } | null;
  change: Change; onNotice: (text: string, undo?: boolean) => void;
  renderField: (picked: PickedField) => ReactNode;
  onCopy: (key: string, value: string | undefined) => void;
  /** Brings the footer back into view in the preview once it has been drawn again. */
  onReveal: () => void;
  /** The sections every page shows above the footer. */
  onOpenShared: () => void; sharedCount: number;
  /** Which card and wallet pictures show (the same ticks as Theme settings › Payment icons). */
  paymentIcons: ReactNode;
  /** The website's colour schemes, and keeping the owner's own mix as one every part can use. */
  schemes: any[]; onSaveColours: (colours: OwnColours) => void;
  onBack: () => void; backLabel: string;
};

const ADDABLE: Partial<Record<FooterPieceId, { hint: string; icon: LucideIcon }>> = {
  contact: { hint: "So people can write or visit", icon: Mail }, social: { hint: "The accounts you have linked", icon: Share2 },
  payment: { hint: "The ways customers can pay you", icon: CreditCard }, policies: { hint: "Returns, privacy and terms", icon: ScrollText },
  hours: { hint: "When people can visit", icon: CalendarDays }, currency: { hint: "Show prices in another currency", icon: CircleDollarSign },
  top: { hint: "A small button in the corner", icon: ArrowUpToLine },
};
/** Said instead of "is now in your footer" when the piece has nothing to show yet. */
const WAITING: Partial<Record<FooterPieceId, string>> = {
  social: "Social icons are on. They show once you add an account.",
  policies: "Your policies show here once you have written them.",
};
const INTRO: Partial<Record<FooterPieceId, string>> = {
  payment: "The ways customers can pay you, as small pictures.", policies: "Links to the policies you have written.",
  currency: "Visitors pick the currency they see prices in. You are still paid in your own.",
  top: "A small button that takes visitors back to the top of the page. It shows once they have scrolled down.",
};
const LINK_ICONS: [RegExp, LucideIcon][] = [[/^Home/, Store], [/^Category/, Tag], [/./, FileText]];

const copyField = (key: string, label?: string) => {
  const field = COPY_SCHEMA.flatMap(g => g.fields).find(f => f.key === key)!;
  return label ? { ...field, label, hint: undefined } : field;
};

export function StudioFooterPart(p: FooterPartProps) {
  const look = footerLook(p.design), tile = footerTile(p.design), shape = footerTileShape(p.design), dots = dotsOn(p.design);
  const ctx = useMemo(() => ({ settings: p.settings, pages: p.pages }), [p.settings, p.pages]);
  const groups = useMemo(() => footerGroupRows(p.design, p.settings, p.pages), [p.design, p.settings, p.pages]);
  const linkId = p.view.startsWith("link:") ? p.view.slice(5) : "";
  const link = linkId ? findFooterLink(groups, linkId) : undefined;
  // A link that is gone (undone, or removed somewhere else) leaves its list on screen, never an empty panel.
  const view = linkId && !link ? "links" : p.view;
  const piece = view in FOOTER_PIECE_NAMES ? view as FooterPieceId : null;
  const up = footerParentView(view, groups);
  const id = view === "main" ? "ftrMain" : piece ? `ftr${piece[0].toUpperCase()}${piece.slice(1)}` : "";
  const { first, more } = useMemo(() => pieceFields(id, look), [id, p.design]); // eslint-disable-line react-hooks/exhaustive-deps
  const words = id ? pieceCopy(id) : [];
  const word = (key: string, label?: string, hint?: string) => <StudioCopyField key={key} field={hint ? { ...copyField(key, label), hint } : copyField(key, label)} design={p.design} settings={p.settings} onChange={value => p.onCopy(key, value)} />;
  const field = (key: string, label?: string) => { const x = pieceField(key); return x && p.renderField({ ...x, field: { ...x.field, short: undefined, nested: undefined, ...(label ? { label } : {}) } }); };
  const email = String(p.settings?.info?.email || "").trim();

  const pills = (label: string, group: string, options: { id: string; label: string }[], value: string | null, onPick: (id: string) => void) => <div className="studio-pill-field">
    <span id={`studio-pills-${group}`}>{label}</span>
    <div className="studio-pill-row" role="group" aria-labelledby={`studio-pills-${group}`} data-studio-pills={group}>
      {options.map(o => <button key={o.id} type="button" aria-pressed={value === o.id} data-pill={o.id} onClick={() => { if (value !== o.id) onPick(o.id); }}>{o.label}</button>)}
    </div>
  </div>;

  const [topic, setTopic] = useState<string | null>(null), body = useRef<HTMLDivElement>(null), now = useContext(SettingValues);
  useEffect(() => { setTopic(null); }, [view]);
  useEffect(() => { body.current?.scrollTo?.({ top: 0 }); }, [view, topic]);
  const panel = (title: string, head: ReactNode, inside: ReactNode) => <aside className="studio-inspector studio-element-inspector" aria-label={title} tabIndex={-1} data-studio-footer-panel={view}>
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
    const pieces = addableFooterPieces(p.design, p.settings);
    return chooser("Add a piece", "Footer", () => p.onView("main"), "It goes where it fits the layout you picked.",
      <div className="studio-piece-choices">
        {pieces.map(key => choice(key, ADDABLE[key]!.icon, FOOTER_PIECE_NAMES[key], ADDABLE[key]!.hint, () => {
          const shows = footerPieceShown(toggleFooterPiece(p.design, key, true), p.settings, key);
          p.change(d => toggleFooterPiece(d, key, true), { label: `Add ${FOOTER_PIECE_NAMES[key]}` });
          p.onNotice(!shows || (key === "social" && !socialLinks(look).length) ? WAITING[key]! : `${FOOTER_PIECE_NAMES[key]} ${/s$/.test(FOOTER_PIECE_NAMES[key]) ? "are" : "is"} now in your footer.`, shows);
          if (shows) p.onView(key);
        }))}
        {!pieces.length && <p className="studio-hint">Everything that can go in the footer is already there.</p>}
      </div>);
  }

  // Without the pages a change here would write the links down as if there were none.
  if (!p.pagesReady && (view === "links" || view === "addLink" || linkId)) return panel("Links", <TopicHead back="Footer" title="Links" onBack={() => p.onView("main")} />,
    <div role="status" data-footer-pages-wait><p className="studio-hint studio-piece-intro">{p.pagesFailed ? "Your pages didn’t load, so the links can’t be changed yet." : "Loading your pages…"}</p>
      {p.pagesFailed && <button type="button" className="studio-piece-add" onClick={p.onLoadPages}>Try again</button>}</div>);

  const lastGroup = groups[groups.length - 1];
  if (view === "addLink") {
    const add = (item: MenuItem, label: string) => { p.change(d => addFooterLink(d, ctx, lastGroup?.id ?? "", item), { label }); p.onView(`link:${item.id}`); };
    return chooser("Add a link", "Links", () => p.onView("links"), lastGroup?.heading ? `It goes at the end of “${lastGroup.heading}”. Drag it where you want it.` : "It goes at the end. Drag it where you want it.",
      <div className="studio-piece-choices">
        {choice("own", Link2, "Your own link", "Any page, book or web address", () => add(newMenuItem({ label: "New link", type: "url", value: "" }), "Add a footer link"))}
        {addableFooterLinks(p.design, p.settings, p.pages).map(o => choice(o.key, LINK_ICONS.find(([re]) => re.test(o.kind))![1], o.label, o.kind, () => add(o.item, `Add “${o.label}” to the footer`)))}
      </div>);
  }

  const main = () => {
    const rows = footerPieces(p.design, p.settings, countFooterLinks(p.design, p.settings, p.pages));
    return <>
      <p className="studio-hint studio-piece-intro">The same on every page of your website.</p>
      <h3 className="studio-part-sub" id="studio-footer-layout">Layout</h3>
      <div className="studio-layout-tiles" role="group" aria-labelledby="studio-footer-layout">
        {FOOTER_TILES.map(t => <button key={t.id} type="button" className="studio-layout-tile" data-footer-layout-choice={t.art} aria-pressed={tile === t.id}
          onClick={() => { p.change(d => pickFooterTile(d, t.id), { label: `Footer layout: ${t.label}` }); p.onReveal(); }}>
          <FooterPicture art={t.art} />{t.label}
        </button>)}
      </div>
      {shape && <div className="studio-piece-fields" data-footer-own={shape}>
        {(shape === "tiles" || shape === "picture") && field("footerPhotoUrl", shape === "tiles" ? "Picture on a tile (empty = no picture)" : "Your picture (empty = your name on your bright colour)")}
        {shape === "picture" && <>
          {pills("The picture stands", "picture-side", [{ id: "left", label: "Left" }, { id: "right", label: "Right" }], look.footerPictureSide === "right" ? "right" : "left",
            next => p.change(d => writeDesignValue(d, "footerPictureSide", next === "right" ? "right" : "", "all"), { label: `Picture on the ${next}` }))}
          {word("footerInviteHeading", "Large words beside it", inviteHeading(look) ? undefined : "Such as an invitation to visit. Empty = your name.")}
          {word("footerInviteText", "A sentence under them")}
        </>}
        {shape === "moving" && <>
          {word("footerMovingLine", "The sentence that runs across", movingLine(look) ? undefined : "Until you write one, your name runs across.")}
          {word("footerMovingMark", "The mark between")}
          {field("footerMovingSpeed", "Seconds for one round")}
          <p className="studio-hint">It stands still for visitors who have turned motion off on their device, and anyone can pause it.</p>
        </>}
        {shape === "ticket" && <>
          {field("footerPaperColor", "Colour of the paper")}
          {look.hideFooterBrand === true && <div className="studio-note-row"><span>Your name is hidden, and it is the heart of the ticket.</span>
            <button type="button" className="studio-text-button" onClick={() => p.change(d => toggleFooterPiece(d, "brand", true), { label: "Show Name and words" })}>Show it</button></div>}
          {look.showFooterHours !== true && <div className="studio-note-row" data-footer-needs-hours><span>There is room for your opening hours on it.</span>
            <button type="button" className="studio-text-button" onClick={() => { p.change(d => toggleFooterPiece(d, "hours", true), { label: "Add Opening hours" }); p.onView("hours"); }}>Add them</button></div>}
        </>}
        {shape === "links" && <p className="studio-hint">Open a link under Links to write a few words beside it, or to give it your bright colour.</p>}
        {shape === "tiles" && <><p className="studio-hint">The tiles take your website’s four colours in turn. They are the same ones your categories have.</p>
          {[1, 2, 3, 4].map(n => <Fragment key={n}>{field(`categoryColor${n}`, `Colour ${n}`)}</Fragment>)}</>}
      </div>}
      {madeForSignup(look) && look.hideNewsletter === true && <div className="studio-note-row" data-footer-needs-signup><span>This one is made to show your newsletter sign-up. It is hidden now.</span>
        <button type="button" className="studio-text-button" onClick={() => p.change(showSignupHere, { label: "Show Newsletter sign-up" })}>Show it</button></div>}
      {pills("Rising dots", "dots", [{ id: "on", label: "On" }, { id: "off", label: "Off" }], dots ? "on" : "off", next => { p.change(d => setDots(d, next === "on"), { label: next === "on" ? "Rising dots in the footer" : "No rising dots in the footer" }); p.onReveal(); })}
      <ColourChoice now={footerColours(p.design)} schemes={p.schemes} design={p.design} noPage={dots} onSave={p.onSaveColours}
        onPick={(pick, meta) => p.change(d => writeFooterColours(d, pick, p.schemes), { ...meta, label: `Footer: ${meta.label.toLowerCase()}` })} />
      <h3 className="studio-part-sub">What is in it</h3>
      <div className="studio-pieces studio-value-rows" data-studio-pieces>
        {rows.map(r => <div key={r.id} className="studio-tree-row" data-piece-row={r.id} data-hidden={r.hidden || undefined}>
          <button type="button" className="studio-tree-label" onClick={() => p.onView(r.id)}><strong>{r.name}</strong><small>{r.value}</small></button>
          <ChevronRight className="studio-row-go" size={16} aria-hidden="true" />
          {r.optional ? <IconButton label={`Take out ${r.name}`} onClick={() => { p.change(d => toggleFooterPiece(d, r.id, false), { label: `Take out ${r.name}` }); p.onNotice(`${r.name} ${/s$/.test(r.name) ? "are" : "is"} out of your footer.`, true); }}><X size={14} /></IconButton>
            : r.eye ? <IconButton label={`${r.hidden ? "Show" : "Hide"} ${r.name}`} onClick={() => p.change(d => toggleFooterPiece(d, r.id, r.hidden), { label: `${r.hidden ? "Show" : "Hide"} ${r.name}` })}>{r.hidden ? <EyeOff size={14} /> : <Eye size={14} />}</IconButton>
            : <span className="studio-row-blank" aria-hidden="true" />}
        </div>)}
      </div>
      <button type="button" className="studio-piece-add" onClick={() => p.onView("add")}><Plus size={16} aria-hidden="true" /> Add a piece</button>
    </>;
  };

  const linkRow = (r: FooterLinkRow, depth = 0) => <SortableRow key={r.id} id={r.id} className="studio-piece-row">
    {({ handleProps }) => <>
      <div className="studio-tree-row" data-footer-link={r.id} data-depth={depth}>
        <button {...handleProps} type="button" className="studio-grip" aria-label={`Move ${r.label}`} title="Drag to move this link"><GripVertical size={15} /></button>
        <button type="button" className="studio-tree-label" onClick={() => p.onView(`link:${r.id}`)}><strong>{r.label || "No words yet"}</strong><small>{r.kind}</small></button>
        <ChevronRight className="studio-row-go" size={16} aria-hidden="true" />
      </div>
    </>}
  </SortableRow>;

  const flat = groups.flatMap(g => g.links.map(l => ({ group: g.id, id: l.id })));
  const links = () => <>
    {/* One list across the groups, so a link can be dragged from one to another: it joins the group it is dropped in. */}
    <SortableList items={flat} getId={x => x.id} onReorder={(next, from, to) => {
      const joined = flat[to].group, moved = flat[from].id;
      p.change(d => reorderFooterLinks(d, ctx, next.map(x => (x.id === moved ? { ...x, group: joined } : x))), { label: "Move a footer link" });
    }}>
      <div className="studio-footer-groups" data-studio-panel="menus:links">
        {groups.map((g, i) => <section key={g.id} className="studio-footer-group" aria-label={g.heading || "Links"} data-footer-group-row={g.id}>
          <div className="studio-footer-group-head">
            {g.copyKey ? word(g.copyKey, "Heading") : <label className="studio-scheme-field">Heading
              <input data-footer-heading value={g.heading} placeholder="No heading" onChange={e => p.change(d => nameGroup(d, ctx, g.id, e.target.value), { label: "Rename a footer group", coalesce: `footer-group-${g.id}` })} />
            </label>}
          </div>
          <div className="studio-pieces studio-value-rows studio-link-rows">{g.links.map(l => linkRow(l))}</div>
          {!g.links.length && <p className="studio-hint">No links yet, so visitors don’t see this group. Add a link, or open one and move it here.</p>}
          <div className="studio-footer-group-foot">
            {i > 0 && <button type="button" className="studio-text-button" aria-label={`Move the group ${g.heading} up`} onClick={() => p.change(d => moveGroup(d, ctx, g.id, -1), { label: "Move a footer group" })}><ArrowUp size={13} aria-hidden="true" /> Move up</button>}
            {groups.length > 1 && <button type="button" className="studio-text-button" aria-label={`Take out the group ${g.heading}`} onClick={() => { p.change(d => removeGroup(d, ctx, g.id), { label: `Take out the group “${g.heading}”` }); p.onNotice(`“${g.heading}” and its links are out of your footer.`, true); }}>Take it out</button>}
          </div>
        </section>)}
      </div>
    </SortableList>
    <button type="button" className="studio-piece-add" onClick={() => p.onView("addLink")}><Plus size={16} aria-hidden="true" /> Add a link</button>
    <button type="button" className="studio-piece-add" onClick={() => p.change(d => addGroup(d, ctx, "New group").design, { label: "Add a footer group" })}><Plus size={16} aria-hidden="true" /> Add a group</button>
  </>;

  const linkPanel = ({ row, group, parent }: NonNullable<typeof link>) => {
    const stored = findStored(p.design?.menus?.footer, row.id), automatic = isAutomatic({ id: row.id } as MenuItem);
    const edit = (patch: Partial<MenuItem>, label: string, coalesce?: string) => p.change(d => editFooterLink(d, ctx, row.id, patch), { label, coalesce });
    const copyKey = LINK_COPY[row.id], lead = p.leads?.(row.to);
    const own = automatic ? undefined : stored;
    const problem = own && (!own.label.trim() ? "Give this link some words, or remove it." : row.kind === "Nowhere yet" ? "Pick where this link goes." : "");
    return <>
      {copyKey ? word(copyKey, "Word") : <label className="studio-scheme-field studio-footer-word">Word
        <input data-footer-word value={automatic ? stored?.label || "" : own?.label ?? row.label} placeholder={automatic ? row.label : "What it says"}
          onChange={e => edit({ label: e.target.value }, "Rename a footer link", `footer-word-${row.id}`)} />
      </label>}
      {automatic && !copyKey && <p className="studio-hint">Only the footer changes. Leave it empty to use the {row.kind === "Category" ? "category" : "page"}’s own name.</p>}
      {row.id === "footer-contact" && <div className="studio-kept-in" data-inline><p>It opens an email to {email || "your shop"}.</p><AdminButton to="settings/general/details@gs-identity">{email ? "Change your email" : "Add your email"}</AdminButton></div>}
      {own && <LinkPicker label="Where it goes" value={own.type === "url" ? own.value || "" : resolveHref(own)} onChange={value => edit({ type: "url", value }, "Change where a footer link goes", `footer-to-${row.id}`)} />}
      {problem && <p role="status" className="studio-link-problem">{problem}</p>}
      {own && /^https?:/i.test(resolveHref(own)) && <p className="studio-hint">Links to another website open in a new tab.</p>}
      {shape === "links" && <>
        <label className="studio-scheme-field studio-footer-word">A few words beside it
          <input data-footer-note value={stored?.note || ""} placeholder={row.id === "footer-contact" && email ? email : "Such as 36 books, or Free over $80"} onChange={e => edit({ note: e.target.value }, "Words beside a footer link", `footer-note-${row.id}`)} />
        </label>
        {pills("Its colour", "link-strong", [{ id: "plain", label: "Like the others" }, { id: "strong", label: "Bright" }], stored?.strong ? "strong" : "plain", next => edit({ strong: next === "strong" }, "Colour of a footer link"))}
      </>}
      {!parent && groups.length > 1 && pills("Which group", "group", groups.map(g => ({ id: g.id, label: g.heading || "No heading" })), group.id,
        next => p.change(d => moveToGroup(d, ctx, row.id, next), { label: "Move a footer link to another group" }))}
      {row.children.length > 0 && <>
        <h3 className="studio-part-sub">Links under it</h3>
        <SortableList items={row.children} getId={c => c.id} onReorder={next => p.change(d => reorderChildren(d, ctx, row.id, next.map(c => c.id)), { label: "Move a footer link" })}>
          <div className="studio-pieces studio-value-rows studio-link-rows">{row.children.map(c => linkRow(c, 1))}</div>
        </SortableList>
      </>}
      {own && !parent && <button type="button" className="studio-piece-add" onClick={() => {
        const item = newMenuItem({ label: "New link", type: "url", value: "" });
        p.change(d => addFooterLink(d, ctx, group.id, item, row.id), { label: "Add a link under another" });
        p.onView(`link:${item.id}`);
      }}><Plus size={16} aria-hidden="true" /> Add a link under it</button>}
      {lead && <button type="button" className="studio-piece-link" data-link-leads onClick={lead.open}><span>{lead.label}</span><ChevronRight size={16} aria-hidden="true" /></button>}
      <button type="button" className="studio-text-button studio-link-remove" onClick={() => {
        p.change(d => removeFooterLink(d, ctx, row.id), { label: `Remove footer link “${row.label}”` });
        p.onNotice(`“${row.label}” is out of the footer.${automatic ? " You can put it back with Add a link." : ""}`, true);
        p.onView(up || "links");
      }}>Take it out of the footer</button>
    </>;
  };

  const pieceLead = (key: FooterPieceId) => {
    const hidden = !footerPieceShown(p.design, p.settings, key), inside = footerSignup(look), accounts = socialLinks(look);
    return <>
      {hidden && <div className="studio-note-row"><span>Hidden on your website.</span><button type="button" className="studio-text-button" onClick={() => p.change(d => toggleFooterPiece(d, key, true), { label: `Show ${FOOTER_PIECE_NAMES[key]}` })}>Show it</button></div>}
      {!hidden && footerPieceSpot(p.design, key) !== null && pills("Where it sits", "footer-spot", FOOTER_SPOTS.map(id => ({ id, label: SPOT_NAMES[id] })), footerPieceSpot(p.design, key) || null,
        next => p.change(d => placeFooterPiece(d, key, next as FooterSpot), { label: `Move ${FOOTER_PIECE_NAMES[key]}: ${SPOT_NAMES[next as FooterSpot].toLowerCase()}` }))}
      {INTRO[key] && <p className="studio-hint studio-piece-intro">{INTRO[key]}</p>}
      {key === "links" && links()}
      {key === "brand" && <>{look.footerLogo !== "image" && word("footerWordmark", "Name")}{word("footerAbout", "A few words under it")}</>}
      {key === "signup" && <>
        {tile === "card" ? <p className="studio-hint studio-piece-intro">The Card layout holds the sign-up, in place of your name and words.</p>
          : shapeHoldsSignup(look) ? <p className="studio-hint studio-piece-intro">This layout has a place for the sign-up.</p>
          : pills("Where it sits", "signup", [{ id: "in", label: "In the footer" }, { id: "above", label: "Just above it" }], hidden ? null : inside ? "in" : "above",
            next => p.change(d => setSignupPlace(d, next === "in"), { label: next === "in" ? "Sign-up in the footer" : "Sign-up just above the footer" }))}
        {tile !== "card" && !shapeHoldsSignup(look) && <p className="studio-hint">{inside && shape ? "It shows in the footer, on every page." : inside ? "It takes the place of your name and words, on every page." : "It shows under the books on your shop page."}</p>}
        {word("newsletterHeading", "Heading")}{word("newsletterText", "Words")}{word("newsletterPlaceholder", "Hint inside the box")}{word("newsletterButton", "Button")}
      </>}
      {key === "contact" && <>
        <div className="studio-kept-in" data-inline><p>{email ? `Your email is ${email}.` : "Your shop has no email yet."}</p><AdminButton to="settings/general/details@gs-identity">{email ? "Change your email" : "Add your email"}</AdminButton></div>
        {tile !== "contact" && pills("Your email", "email", [{ id: "on", label: "Show" }, { id: "off", label: "Hide" }], look.footerShowEmail === true ? "on" : "off",
          next => p.change(d => writeDesignValue(d, "footerShowEmail", next === "on" ? true : undefined, "all"), { label: next === "on" ? "Email in the footer" : "No email in the footer" }))}
        {word("footerLocation", "Address or town")}
      </>}
      {key === "small" && word("footerCopyright", "Copyright line", "{year} is this year and {name} is your shop’s name.")}
      {key === "hours" && <>{word("footerHoursHeading", "Heading")}{word("footerHours", "Your hours", "One line each, such as Mon to Fri 10 to 6")}</>}
      {key === "social" && <><p className="studio-hint studio-piece-intro">{accounts.length ? `${accounts.map(l => l.name).join(", ")}.` : "Add your accounts and their icons show here."}</p></>}
      {key === "payment" && p.paymentIcons}
      {key === "top" && word("backToTop", "Word")}
      {first.map(x => p.renderField(x))}
    </>;
  };

  const title = view === "main" ? "Footer" : piece ? FOOTER_PIECE_NAMES[piece] : link?.row.label || "Link";
  const back = !up ? p.backLabel : up === "main" ? "Footer" : up === "links" ? "Links" : findFooterLink(groups, up.slice(5))?.row.label || "Links";
  // The photo stands under the layout itself where the layout is made for one.
  const rest = shape === "tiles" || shape === "picture" ? more.filter(x => !/^footerPhoto/.test(x.field.key)) : more;
  const topics: TopicPage[] = [
    ...(words.length ? [{ id: "words", title: "Words", icon: "words" as const, hint: words.length === 1 ? "One place to type" : `${words.length} places to type`, changed: words.filter(f => typeof p.design.copy?.[f.key] === "string").length,
      render: () => <div className="studio-part-words">{words.map(f => word(f.key))}</div> }] : []),
    ...topicPages(topicsFor(rest), p.renderField, now?.changed),
  ];
  const page = topics.find(x => x.id === topic);
  if (page) return panel(title, <TopicHead back={title} title={page.title} onBack={() => setTopic(null)} />, page.render());
  return panel(title, up ? <TopicHead back={back} title={title} onBack={() => p.onView(up)} />
    : <header className="studio-inspector-head"><div>
      <button type="button" className="studio-back" onClick={p.onBack} aria-label={`Back to ${back}`}><ArrowLeft size={14} aria-hidden="true" /> {back}</button>
      <h2>{title}</h2>
    </div></header>, <>
    {view === "main" ? main() : piece ? pieceLead(piece) : link ? linkPanel(link) : null}
    {topics.length > 0 && <><h3 className="studio-part-sub">More</h3><TopicList pages={topics} onOpen={setTopic} label={`More about ${title}`} /></>}
    {view === "main" && <button type="button" className="studio-piece-link" data-footer-shared onClick={p.onOpenShared}><span>Sections above the footer<small>{p.sharedCount ? `${p.sharedCount} on every page` : "None yet"}</small></span><ChevronRight size={16} aria-hidden="true" /></button>}
  </>);
}
