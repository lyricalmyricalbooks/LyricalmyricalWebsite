// A built-in part of the page (the header, the buy card, the bag) in the new screen: its words and few everyday settings
// first, then a short list of the other things in it, each on its own page. The old screen's tabs are StudioElementInspector.
import { useContext, useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronRight, ClipboardPaste, Copy, Lock, RotateCcw } from "lucide-react";
import { StudioCopyField } from "./StudioCopyField";
import { styleGroupTitle, type ElementPanelProps } from "./StudioElementInspector";
import { ScopeChips } from "./StudioInspectorParts";
import { splitEssentials } from "./essentials";
import { SampleNote, samplesForKeys } from "./settingSamples";
import { topicsFor } from "./settingTopics";
import { SettingValues, TopicHead, TopicList, TopicSettings, topicPages, type TopicPage } from "./StudioTopics";
import { TARGET_LABELS } from "./targetLabels";
import type { PickedField } from "./elementCatalog";

/** This many words, or settings outside the everyday ones, still fit on the first page. */
const FEW_WORDS = 4, FEW_SETTINGS = 5;

export function StudioPartPanel(p: ElementPanelProps & {
  /** The everyday settings (colours, size, spacing box, alignment), without a list of the rest. */
  renderEssentials: (list: PickedField[]) => React.ReactNode;
  canHide?: boolean;
  /** The topic to open on ("words" or a topic's id), asked for by the right-click menu or Edit words. */
  openAt?: { id: string; nonce: number } | null;
}) {
  const now = useContext(SettingValues), name = p.element.label || "Page part";
  const [open, setOpen] = useState<string | null>(null), [search, setSearch] = useState("");
  const body = useRef<HTMLDivElement>(null);
  const all = [...p.tabs.visibility, ...p.tabs.style, ...p.tabs.layout];
  // One element's own box: its colours, size and spacing lead. A wider part (the header) is only its list of things.
  const everyday = p.element.region ? splitEssentials(all) : null;
  // Hide is one of the buttons at the top, so the same switch is not listed again.
  const rest = (everyday ? everyday.rest : all).filter(x => !p.canHide || !/^regions\..*Visible$/.test(x.field.key)), topics = topicsFor(rest);
  const manyWords = p.tabs.words.length > FEW_WORDS, flat = topics.length === 1 || rest.length <= FEW_SETTINGS;
  const flatSamples = samplesForKeys(all.map(x => x.field.key));
  const words = () => <>{p.tabs.words.map(f => <StudioCopyField key={f.key} field={f} design={p.design} settings={p.settings} onChange={value => p.onCopy(f.key, value)} />)}
    <p className="studio-hint">Words change on every page.</p></>;
  const pages: TopicPage[] = [
    ...(manyWords ? [{ id: "words", title: "Words", icon: "words" as const, hint: `${p.tabs.words.length} places to type`, changed: p.tabs.words.filter(f => typeof p.design.copy?.[f.key] === "string").length, render: words }] : []),
    ...(flat ? [] : topicPages(topics, p.renderField, now?.changed)),
  ];
  useEffect(() => { setOpen(null); setSearch(""); }, [p.element.key]);
  useEffect(() => { if (p.openAt) setOpen(p.openAt.id); }, [p.openAt?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps
  const page = pages.find(x => x.id === open);
  useEffect(() => { body.current?.scrollTo?.({ top: 0 }); }, [page?.id, p.element.key]);

  const q = search.trim().toLowerCase();
  const found = q ? all.filter(x => `${x.field.label} ${x.field.key}`.toLowerCase().includes(q)) : [];
  const links = p.element.target.split("|").filter(t => /^(menus:|pages)/.test(t)), styled = all.length > 0;
  const scope = styled && <ScopeChips scope={p.scope} onScope={p.onScope} pageLabel={p.pageLabel} device={p.device} onDevice={p.onDevice} />;

  return <aside className="studio-inspector studio-element-inspector" aria-label={`${name} settings`} tabIndex={-1} data-studio-element-inspector>
    {page ? <TopicHead back={name} title={page.title} onBack={() => setOpen(null)} />
      : <header className="studio-inspector-head"><div>
        {p.onBack && <button type="button" className="studio-back" onClick={p.onBack} aria-label={`Back to ${p.backLabel || "Page layout"}`}><ArrowLeft size={14} aria-hidden="true" /> {p.backLabel || "Page layout"}</button>}
        <h2>{name}</h2>
      </div></header>}
    {page?.id !== "words" && scope}
    <div className="studio-inspector-body" ref={body}>
      {page ? page.render() : <>
        {p.tabs.required && <p className="studio-element-note"><Lock size={12} aria-hidden="true" /> Shoppers need this part, so it can be restyled but not hidden.</p>}
        {p.extras}
        {all.length > 12 && <input className="studio-search" aria-label={`Search ${name} settings`} placeholder="Find a setting…" value={search} onChange={e => setSearch(e.target.value)} />}
        {q ? <>{found.map(p.renderField)}{!found.length && <p className="studio-empty">No settings match “{search}”.</p>}</> : <>
          {!manyWords && p.tabs.words.length > 0 && <div className="studio-part-words" data-part-words>{words()}</div>}
          {everyday && p.renderEssentials(all)}
          {flat && flatSamples && <SampleNote key={p.element.key} choices={flatSamples} />}
          {flat && topics.map(t => <TopicSettings key={t.id} topic={t} renderField={p.renderField} />)}
          {pages.length > 0 && <TopicList pages={pages} onOpen={setOpen} label={`More about ${name}`} />}
          {!styled && !p.tabs.words.length && <p className="studio-hint">This part is edited elsewhere. Use the links below.</p>}
        </>}
        {styled && p.tools && !q && (p.tools.changed > 0 || p.tools.onCopyLook) && <div className="studio-part-tools" data-studio-part-tools>
          {p.tools.onCopyLook && <button type="button" className="studio-part-tool" onClick={p.tools.onCopyLook} title="Copy this part's colours, type and spacing"><Copy size={13} aria-hidden="true" /> Copy look</button>}
          {p.tools.pasteFrom && p.tools.onPasteLook && <button type="button" className="studio-part-tool studio-part-paste" onClick={p.tools.onPasteLook} title={`Make this part look like ${p.tools.pasteFrom}`}><ClipboardPaste size={13} aria-hidden="true" /> Paste look</button>}
          {p.tools.changed > 0 && <button type="button" className="studio-part-tool" onClick={p.tools.onReset}><RotateCcw size={13} aria-hidden="true" /> Reset part</button>}
        </div>}
        {!q && <div className="studio-element-links" aria-label="Related settings">
          {p.tabs.styleGroups.length > 1 && !p.element.region
            ? p.tabs.styleGroups.map(g => <button key={g} type="button" className="studio-link-button" onClick={() => p.onOpenTarget(`style:${g}`)}>{styleGroupTitle(g)} <ChevronRight size={14} aria-hidden="true" /></button>)
            : p.tabs.styleGroups.length > 0 && <button type="button" className="studio-link-button" onClick={p.onOpenTheme}>All {name} settings in Theme <ChevronRight size={14} aria-hidden="true" /></button>}
          {p.tabs.copyGroups.map(g => <button key={g} type="button" className="studio-link-button" onClick={() => p.onOpenText(g)}>Words · {g} <ChevronRight size={14} aria-hidden="true" /></button>)}
          {links.map(t => <button key={t} type="button" className="studio-link-button" onClick={() => p.onOpenTarget(t)}>{TARGET_LABELS[t] || t} <ChevronRight size={14} aria-hidden="true" /></button>)}
        </div>}
      </>}
    </div>
  </aside>;
}
