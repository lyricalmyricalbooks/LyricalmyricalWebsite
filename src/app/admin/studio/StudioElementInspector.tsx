import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ChevronRight, ClipboardPaste, Copy, Lock, RotateCcw, X } from "lucide-react";
import { IconButton, useFocusTrap } from "../riso/components";
import { StudioCopyField } from "./StudioCopyField";
import { ELEMENT_TABS, visibleTabs, type ElementRef, type ElementTabId, type ElementTabs, type PickedField } from "./elementCatalog";
import { TARGET_LABELS } from "./targetLabels";
import { STYLE_GROUPS } from "./styleSchema";
import { EXTRA_STYLE_CATEGORIES } from "./settingsMap";
import { ScopeChips } from "./StudioInspectorParts";

export type PartTools = {
  changed: number;
  /** What to say when nothing is set here ("Default look", "Same as all pages"…). */
  idle: string;
  onReset: () => void;
  /** Only parts with their own styling can share a look. */
  onCopyLook?: () => void;
  onPasteLook?: () => void;
  /** The part whose look is waiting to be pasted (not this one). */
  pasteFrom?: string;
};

export type ElementPanelProps = {
  element: ElementRef;
  /** Where the part sits ("Header", "Footer"…), shown as a breadcrumb. */
  path: string[];
  tabs: ElementTabs;
  design: any;
  /** Published shop settings (Text & labels defaults that come from the shop's own text). */
  settings?: any;
  deviceLabel: string;
  device?: "desktop" | "tablet" | "mobile";
  onDevice?: (device: "desktop" | "tablet" | "mobile") => void;
  scope: "all" | "page";
  pageLabel: string;
  onScope: (scope: "all" | "page") => void;
  renderField: (picked: PickedField) => ReactNode;
  /** A tab's settings, essentials first with the rest under All settings (used when not searching). */
  renderFields?: (list: PickedField[]) => ReactNode;
  onCopy: (key: string, value: string | undefined) => void;
  /** How many of the part's settings differ from the default, Reset part, and Copy look / Paste look. */
  tools?: PartTools;
  onOpenTheme: () => void;
  onOpenText: (group: string) => void;
  onOpenTarget: (target: string) => void;
  onClose: () => void;
  /** Returns to the Page layout outline (the list of parts and sections), closing this part. */
  onBack?: () => void;
  /** The tab to open on, when the part was opened for something in particular. */
  initialTab?: ElementTabId;
  /** Shown inside Studio's own panel, which has the Close button and never covers the page. */
  docked?: boolean;
  /** Everyday choices for this part that live in another list (a card's photo shape, Hide). */
  extras?: ReactNode;
  /** Where Back goes, shown above the name (the page being edited). */
  backLabel?: string;
};

/**
 * One inspector for a built-in part of the page: its Words, Style, Layout and Visibility in tabs,
 * using the same controls as Theme settings and Text & labels (so changes, resets and undo match).
 */
export function StudioElementInspector(p: ElementPanelProps) {
  const available = visibleTabs(p.tabs);
  const first = () => { const tabs = visibleTabs(p.tabs); return (p.initialTab && tabs.includes(p.initialTab) ? p.initialTab : tabs[0]) || null; };
  const [tab, setTab] = useState<ElementTabId | null>(first);
  const [search, setSearch] = useState("");
  useEffect(() => { setTab(first()); setSearch(""); }, [p.element.key, p.initialTab]); // eslint-disable-line react-hooks/exhaustive-deps
  const current = tab && available.includes(tab) ? tab : available[0] || null;
  const [small, setOverlay] = useState(() => !!window.matchMedia?.("(max-width: 767px)").matches);
  const overlay = small && !p.docked;
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const media = window.matchMedia?.("(max-width: 767px)");
    if (!media) return;
    const update = () => setOverlay(media.matches); media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useFocusTrap(ref as any, overlay, p.onClose);

  const q = search.trim().toLowerCase();
  const words = useMemo(() => p.tabs.words.filter(f => !q || `${f.label} ${f.default} ${f.key}`.toLowerCase().includes(q)), [p.tabs.words, q]);
  const picked = current && current !== "words" ? p.tabs[current].filter(x => !q || `${x.field.label} ${x.field.key}`.toLowerCase().includes(q)) : [];
  const count = current === "words" ? p.tabs.words.length : current ? p.tabs[current].length : 0;
  const links = p.element.target.split("|").filter(t => /^(menus:|pages)/.test(t));
  const styled = available.some(id => id !== "words");

  return <aside ref={ref as any} className="studio-inspector studio-element-inspector" role={overlay ? "dialog" : undefined} aria-modal={overlay || undefined}
    aria-label={`${p.element.label} settings`} tabIndex={-1} data-studio-element-inspector>
    <header className="studio-inspector-head">
      <div>{p.onBack && <button type="button" className="studio-back" onClick={p.onBack} aria-label={`Back to ${p.backLabel || "Page layout"}`}><ArrowLeft size={14} aria-hidden="true" /> {p.backLabel || "Page layout"}</button>}<h2>{p.element.label || "Page part"}</h2><p className="studio-inspector-sub">{p.path.length ? `Built in · ${p.path.filter((x, i) => x !== p.path[i - 1]).join(" › ")}` : "Built in"}</p></div>
      {!p.docked && <IconButton label="Close settings" onClick={p.onClose}><X size={17} /></IconButton>}
    </header>
    {available.length > 1 && <div className="studio-tabs" role="tablist" aria-label={`${p.element.label} settings`}>
      {ELEMENT_TABS.filter(t => available.includes(t.id)).map(t => <button key={t.id} role="tab" aria-selected={current === t.id}
        onClick={() => { setTab(t.id); setSearch(""); }}>{t.label}</button>)}
    </div>}
    {p.tabs.required && <p className="studio-element-note"><Lock size={12} aria-hidden="true" /> Shoppers need this part, so it can be restyled but not hidden.</p>}
    {styled && <ScopeChips scope={p.scope} onScope={p.onScope} pageLabel={p.pageLabel} device={p.device} onDevice={p.onDevice} />}
    {styled && p.tools && <div className="studio-part-tools" data-studio-part-tools>
      <span className="studio-part-changed" data-changed={p.tools.changed || undefined}>
        {p.tools.changed ? `${p.tools.changed} changed` : p.tools.idle}
        {p.tools.changed > 0 && <button type="button" className="studio-part-tool" onClick={p.tools.onReset}><RotateCcw size={13} aria-hidden="true" /> Reset part</button>}
      </span>
      {p.tools.onCopyLook && <span className="studio-part-look">
        <button type="button" className="studio-part-tool" onClick={p.tools.onCopyLook} title="Copy this part's colours, type and spacing"><Copy size={13} aria-hidden="true" /> Copy look</button>
        {p.tools.pasteFrom && p.tools.onPasteLook && <button type="button" className="studio-part-tool studio-part-paste" onClick={p.tools.onPasteLook}
          title={`Make this part look like ${p.tools.pasteFrom}`}><ClipboardPaste size={13} aria-hidden="true" /> Paste look</button>}
      </span>}
    </div>}
    <div className="studio-inspector-body">
      {p.extras}
      {!available.length && <p className="studio-hint">This part is edited elsewhere — use the links below.</p>}
      {count > 8 && <input className="studio-search" aria-label={`Search ${current} settings`} placeholder="Find a setting…" value={search} onChange={e => setSearch(e.target.value)} />}
      {current === "words" && <>
        <p className="studio-hint">Words change on every page.</p>
        {words.map(f => <StudioCopyField key={f.key} field={f} design={p.design} settings={p.settings} onChange={value => p.onCopy(f.key, value)} />)}
      </>}
      {current && current !== "words" && <>
        {!q && p.renderFields ? p.renderFields(picked) : picked.map(x => p.renderField(x))}
      </>}
      {q && !words.length && !picked.length && <p className="studio-empty">No settings match “{search}”.</p>}
      <div className="studio-element-links" aria-label="Related settings">
        <span className="studio-element-links-title">Related</span>
        {/* A whole-page part spans several categories (colours, fonts, spacing): one button each, so "Space between sections" opens Layout & spacing. */}
        {p.tabs.styleGroups.length > 1 && !p.element.region
          ? p.tabs.styleGroups.map(g => <button key={g} type="button" className="studio-link-button" onClick={() => p.onOpenTarget(`style:${g}`)}>{styleGroupTitle(g)} <ChevronRight size={14} aria-hidden="true" /></button>)
          : p.tabs.styleGroups.length > 0 && <button type="button" className="studio-link-button" onClick={p.onOpenTheme}>All {p.element.label || "part"} settings in Theme <ChevronRight size={14} aria-hidden="true" /></button>}
        {p.tabs.copyGroups.map(g => <button key={g} type="button" className="studio-link-button" onClick={() => p.onOpenText(g)}>Words · {g} <ChevronRight size={14} aria-hidden="true" /></button>)}
        {links.map(t => <button key={t} type="button" className="studio-link-button" onClick={() => p.onOpenTarget(t)}>{TARGET_LABELS[t] || t} <ChevronRight size={14} aria-hidden="true" /></button>)}
      </div>
    </div>
  </aside>;
}

export function styleGroupTitle(id: string): string {
  return EXTRA_STYLE_CATEGORIES[id]?.title || STYLE_GROUPS.find(g => g.id === id)?.title || id;
}
