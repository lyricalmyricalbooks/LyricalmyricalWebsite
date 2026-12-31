// Add (from Colophon's designer, 31 December 2026): what should this part do? Each answer shows ready designs, drawn by the shop itself
// in its own fonts, colours and book photos; a click adds the one in the picture. The old screen keeps its side panel (StudioSectionLibrary).
import { useEffect, useMemo, useRef, useState } from "react";
import { Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { useFocusTrap } from "../../lib/useFocusTrap";
import { DRAWN_ONLY, PictureGroup, type LibraryProps } from "./StudioSectionLibrary";
import { StudioAiDraft } from "./StudioAiDraft";
import { PART_KINDS, partDesigns, partGroups, type PartKind } from "./partDesigns";
import { placementHint, sharedBlockUsage } from "./sectionLibrary";
import { partWords } from "./studioAnswers";
import type { Section } from "./studioModel";

type View = PartKind | "saved" | "ai" | "all";

export function StudioAddPart(p: Omit<LibraryProps, "onPreview" | "onDraftPreview" | "at" | "total" | "surfaceLabel"> & {
  /** Where the part goes, in words: "It goes at the end of this page." */
  place: string;
}) {
  const root = useRef<HTMLDivElement>(null), body = useRef<HTMLDivElement>(null);
  useFocusTrap(root, true, p.onClose);
  const [q, setQ] = useState("");
  const [view, setView] = useState<View>(p.draftOpen && p.onAddDraft ? "ai" : "sell");
  const [draft, setDraft] = useState<{ n: number; section: Section } | null>(null), drafts = useRef(0);
  // Find anything › Draft a section with AI, asked while this is already open.
  useEffect(() => { if (p.draftOpen && p.onAddDraft) { setQ(""); setView("ai"); } }, [p.draftOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  const designs = useMemo(() => partDesigns(p.registry), [p.registry]);
  const meta = useMemo(() => new Map(p.registry.map(m => [m.type, m])), [p.registry]);
  const presets: any[] = p.design.sectionPresets || [], shared = p.design.sharedBlocks || [];
  const typed = q.trim(), everywhere = Boolean(typed) || view === "all";
  const groups = useMemo(() => !everywhere && (view === "saved" || view === "ai") ? [] : partGroups(designs, q, everywhere ? null : view as PartKind, d => `${meta.get(d.type)?.label || ""} ${partWords(d.type)}`), [designs, q, view, everywhere, meta]);
  const saved = typed ? presets.filter(x => String(x.name || "").toLowerCase().includes(typed.toLowerCase())) : view === "saved" || view === "all" ? presets : [];
  const go = (next: View) => { setQ(""); setView(next); body.current?.scrollTo?.(0, 0); };
  const tab = (id: View, label: string) => <button key={id} type="button" aria-pressed={!typed && view === id} data-add-view={id} data-autofocus={view === id ? "" : undefined} onClick={() => go(id)}>{label}</button>;

  return <div className="studio-add-root">
    <div className="studio-add-scrim" aria-hidden="true" onClick={p.onClose} />
    <div ref={root} className="studio-add studio-library" role="dialog" aria-modal="true" aria-labelledby="studio-add-title" tabIndex={-1} data-studio-library data-studio-add>
      <header className="studio-add-head">
        <div><h2 id="studio-add-title">What should this part do?</h2><p>Shown in your own fonts and colours, ready to fill in. <span data-add-place>{p.place}</span></p></div>
        <label className="studio-library-search"><Search size={16} aria-hidden />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Find a part" aria-label="Find a part" onKeyDown={e => { if (e.key === "Escape" && q) { e.stopPropagation(); e.nativeEvent.stopPropagation(); setQ(""); } }} /></label>
        <button type="button" className="studio-add-close" aria-label="Close" title="Close (Esc)" onClick={p.onClose}><X size={18} aria-hidden /></button>
      </header>
      <nav className="studio-add-nav" aria-label="What the part does">
        {PART_KINDS.map(k => tab(k.id, k.label))}
        <hr aria-hidden="true" />
        {(presets.length > 0 || shared.length > 0) && tab("saved", "Saved by you")}
        {p.onAddDraft && tab("ai", "Draft with AI")}
        {tab("all", "Everything")}
      </nav>
      <div className="studio-add-body" ref={body}>
        {view === "ai" && !typed && p.onAddDraft && <div className="studio-add-ai">
          <StudioAiDraft key={p.draftOpen || 0} startOpen sheet onPreview={section => setDraft(section ? { n: ++drafts.current, section } : null)} onAdd={p.onAddDraft} />
          {draft && <PictureGroup key={draft.n} className="studio-library-group" draw={p.draw} parts={[{ id: "draft", section: () => draft.section }]}>{shot => shot("draft", draft.section.type)}</PictureGroup>}
        </div>}
        {saved.length > 0 && <PictureGroup className="studio-library-group" draw={p.draw} parts={saved.filter(x => x.section?.type && !DRAWN_ONLY.has(x.section.type)).map(x => ({ id: String(x.id), section: () => x.section }))}>{shot => <>
          {everywhere && <h3>Saved by you</h3>}
          <div className="studio-library-grid">{saved.map(preset => <div key={preset.id} className="studio-library-item">
            <button type="button" className="studio-library-card" onClick={() => p.onPickPreset(preset)}>{shot(String(preset.id), preset.section?.type)}<span className="studio-library-name">{preset.name}</span></button>
            <div className="studio-library-actions">
              <button type="button" className="studio-link-button" aria-label={`Rename ${preset.name}`} onClick={() => p.onRenamePreset(preset)}><Pencil size={14} aria-hidden /> Rename</button>
              <button type="button" className="studio-link-button" aria-label={`Delete ${preset.name}`} onClick={() => p.onDeletePreset(preset)}><Trash2 size={14} aria-hidden /> Delete</button>
            </div>
          </div>)}</div>
        </>}</PictureGroup>}
        {groups.map(group => <PictureGroup key={group.id} className="studio-library-group" draw={p.make && p.draw} parts={group.items.filter(d => !DRAWN_ONLY.has(d.type)).map(d => ({ id: d.id, section: () => p.make!(d.id) }))}>{shot => <>
          {everywhere && <h3>{group.label}</h3>}
          <div className="studio-library-grid" data-add-kind={group.id}>{group.items.map(d => {
            const hint = placementHint(meta.get(d.type)!, p.surface);
            return <div key={d.id} className="studio-library-item" data-library-design={d.id} data-library-type={d.id === d.type ? d.type : undefined}>
              <button type="button" className="studio-library-card" title={d.description} onClick={() => p.onPick(d.id)}>
                {shot(d.id, d.type)}
                <span className="studio-library-name">{d.label}</span>
                {hint?.elsewhere && <small>{hint.note.split(/ [—–] /)[0]}</small>}
              </button>
              {hint?.elsewhere && <button type="button" className="studio-link-button studio-library-there" onClick={() => p.onPickBestPlace(d.id)}><Plus size={15} aria-hidden /> Add it there instead</button>}
            </div>;
          })}</div>
        </>}</PictureGroup>)}
        {typed && !groups.length && !saved.length && <p className="studio-hint">Nothing matches “{typed}”. Try another word, or open Everything.</p>}
        {view === "saved" && !typed && shared.length > 0 && <section className="studio-library-group">
          <h3>Shared between pages</h3>
          <p className="studio-hint">Their words and pictures are the same everywhere they are placed. Deleting one leaves an ordinary copy in each place.</p>
          {shared.map((item: any) => {
            const uses = sharedBlockUsage(p.design, item.id).length;
            return <div key={item.id} className="studio-add-row">
              <p>{item.name}<small>{uses ? `Used in ${uses} ${uses === 1 ? "place" : "places"}` : "Not used"}</small></p>
              <div className="studio-library-actions">
                <button type="button" className="studio-link-button" aria-label={`Rename shared block ${item.name}`} onClick={() => p.onRenameShared(item)}><Pencil size={14} aria-hidden /> Rename</button>
                <button type="button" className="studio-link-button" aria-label={`Delete shared block ${item.name}`} onClick={() => p.onDeleteShared(item)}><Trash2 size={14} aria-hidden /> Delete</button>
              </div>
            </div>;
          })}
        </section>}
      </div>
    </div>
  </div>;
}
