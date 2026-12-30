import { Fragment, useEffect, useId, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { Dialog } from "../riso/components";
import { KindMark } from "./studioMarks";
import { KIND_LABEL, paletteGroups, pushRecent, suggestSearches, warmSearchIndex, type PaletteGroup, type SearchEntry } from "./studioSearch";
import { knownAnswers, partsToAdd } from "./studioAnswers";

const RECENT_KEY = "studio-find-recent";
const readRecent = (): string[] => {
  try { const v = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"); return Array.isArray(v) ? v.filter(x => typeof x === "string") : []; }
  catch { return []; }
};
const writeRecent = (list: string[]) => { try { localStorage.setItem(RECENT_KEY, JSON.stringify(list)); } catch { /* storage blocked */ } };

/**
 * "Find anything" — one search box over every Style control, text label, page part, page, book,
 * section and action. Before typing it offers commands for the current selection, recent results
 * and shortcuts; ">" lists commands only.
 */
export type FindFilter = "all" | "style" | "text" | "page" | "action";

const FIND_FILTERS: { id: FindFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "style", label: "Look" },
  { id: "text", label: "Words" },
  { id: "page", label: "On page" },
  { id: "action", label: "Actions" },
];

function matchesFindFilter(entry: SearchEntry, filter: FindFilter): boolean {
  if (filter === "all") return true;
  if (filter === "style") return entry.kind === "style";
  if (filter === "text") return entry.kind === "text";
  if (filter === "page") return entry.kind === "element" || entry.kind === "section" || entry.kind === "page" || entry.kind === "book";
  if (filter === "action") return entry.kind === "action" || entry.kind === "area" || entry.kind === "menu";
  return true;
}

/** What was asked in an owner's own words comes first: a known answer, then sections to add; the matching settings follow. */
export function askedGroups(index: SearchEntry[], query: string, parts: { type: string; label: string }[] = [], found: PaletteGroup[] = paletteGroups(index, query)): PaletteGroup[] {
  if (!query.trim() || query.trimStart().startsWith(">")) return found;
  const answers = knownAnswers(index, query), adds = partsToAdd(parts, query), sure = adds.some(a => a.bias);
  const shown = new Set(answers.map(e => e.id));
  const rest = found.map(g => ({ ...g, entries: g.entries.filter(e => !shown.has(e.id)) }));
  const add = adds.length ? [{ title: "Add to this page", entries: adds }] : [];
  return [...(answers.length ? [{ title: "Most likely", entries: answers }] : []), ...(sure ? add : []), ...rest, ...(sure ? [] : add)].filter(g => g.entries.length);
}

export function StudioSearch({ open, onClose, index, context = [], onPick, initialQuery = "", previewValue, quickTasks, parts }: {
  open: boolean; onClose: () => void; index: SearchEntry[]; context?: SearchEntry[]; onPick: (entry: SearchEntry, query: string) => void;
  initialQuery?: string;
  /** Kinds of section Find may offer to add to the page. */
  parts?: { type: string; label: string }[];
  previewValue?: (entry: SearchEntry) => { text?: string; color?: string } | null;
  quickTasks?: { id: string; label: string; onClick: () => void }[];
}) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<FindFilter>("all");
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<string[]>(readRecent);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const filteredIndex = useMemo(() => filter === "all" ? index : index.filter(e => matchesFindFilter(e, filter)), [index, filter]);
  const groups = useMemo(() => {
    const raw = paletteGroups(filteredIndex, q, { context: filter === "all" ? context : [], recent });
    if (filter === "all") return askedGroups(index, q, parts, raw);
    return raw.map(g => ({ ...g, entries: g.entries.filter(e => matchesFindFilter(e, filter)) })).filter(g => g.entries.length > 0);
  }, [filteredIndex, index, parts, q, context, recent, filter]);
  const results = useMemo(() => groups.flatMap(g => g.entries), [groups]);
  useEffect(() => {
    if (open) {
      setQ(initialQuery);
      setFilter("all");
      setActive(0);
      setRecent(readRecent());
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open, initialQuery]);
  useEffect(() => { setActive(0); }, [q, filter]);
  // The first keystroke shouldn't wait for the index to be read: do that once the box has appeared.
  useEffect(() => {
    if (!open || !index.length) return;
    const id = setTimeout(() => warmSearchIndex(index), 60);
    return () => clearTimeout(id);
  }, [open, index]);
  useEffect(() => { document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" }); }, [active, listId]);

  const pick = (entry?: SearchEntry) => {
    if (!entry) return;
    // Selection commands only make sense for the current selection, so they aren't remembered.
    if (entry.target.type !== "context" && entry.target.type !== "add") { const next = pushRecent(recent, entry.id); setRecent(next); writeRecent(next); }
    onClose(); onPick(entry, q);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive(i => Math.min(results.length - 1, i + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive(i => Math.max(0, i - 1)); }
    // Enter during IME composition confirms the typed characters; it must not open a result.
    else if (e.key === "Enter" && !e.nativeEvent.isComposing && e.keyCode !== 229) { e.preventDefault(); pick(results[active]); }
  };

  const browse: [string, string][] = [["tab:style", "Browse Theme settings"], ["tab:text", "Browse Text & labels"], ["tab:sections", "Browse Page layout"]];
  let n = -1;
  return (
    <Dialog open={open} onClose={onClose} title="Find anything" description="Use your own words, like “logo size” or “footer words”.">
      <div className="studio-find">
        <div className="studio-find-box">
          <Search size={16} aria-hidden />
          <input ref={inputRef} role="combobox" aria-expanded={results.length > 0} aria-controls={listId} aria-activedescendant={results.length ? `${listId}-${active}` : undefined}
            aria-label="Find a setting, text, page, section or action" autoComplete="off" spellCheck={false}
            placeholder="Search settings, words, pages, books, sections…  (> for commands)" value={q} onChange={e => setQ(e.target.value)} onKeyDown={onKeyDown} />
        </div>
        <div className="studio-find-filters" data-studio-find-filters role="tablist" aria-label="Filter search results">
          {FIND_FILTERS.map(f => (
            <button key={f.id} type="button" role="tab" aria-selected={filter === f.id}
              className="studio-find-filter-btn" onClick={() => setFilter(f.id)}>
              {f.label}
            </button>
          ))}
        </div>
        {!q.trim() && filter === "all" && quickTasks && quickTasks.length > 0 && (
          <div className="studio-find-quick" aria-label="Quick jumps">
            {quickTasks.slice(0, 6).map(t => (
              <button key={t.id} type="button" className="studio-find-chip" onClick={() => { onClose(); t.onClick(); }}>
                {t.label}
              </button>
            ))}
          </div>
        )}
        <ul id={listId} role="listbox" aria-label="Results" className="studio-find-list">
          {groups.map(g => (
            <Fragment key={g.title}>
              {(groups.length > 1 || !q || g.note) && <li role="presentation" className="studio-find-group">{g.note || g.title}</li>}
              {g.entries.map(r => {
                const i = ++n;
                const pv = previewValue?.(r);
                return (
                  <li key={`${g.title}:${r.id}`} id={`${listId}-${i}`} role="option" aria-selected={i === active} className="studio-find-row"
                    data-active={i === active || undefined} onMouseEnter={() => setActive(i)} onClick={() => pick(r)}>
                    <KindMark kind={r.kind} words={r.title} /><span className="rp-sr-only studio-find-kind">{KIND_LABEL[r.kind]}</span>
                    <span className="studio-find-main"><strong>{r.title}</strong><small>{r.trail || r.where}</small></span>
                    {pv?.color && <span className="studio-find-swatch" style={{ background: pv.color }} title={pv.color} aria-hidden="true" />}
                    {pv?.text && <span className="studio-find-val">{pv.text}</span>}
                    {r.keys && <kbd className="studio-find-keys">{r.keys}</kbd>}
                  </li>
                );
              })}
            </Fragment>
          ))}
        </ul>
        {q.trim() && !results.length && (
          <div className="studio-empty studio-find-empty" role="status">
            <p>{q.trimStart().startsWith(">") ? <>No command matches “{q.trimStart().slice(1).trim()}”. Delete the &gt; to search everything.</> : <>Nothing matches “{q.trim()}”. Try one of these:</>}</p>
            <div className="studio-find-suggest">
              {suggestSearches(q).map(s => <button key={s} type="button" className="studio-find-chip" onClick={() => { setQ(s); inputRef.current?.focus(); }}>{s}</button>)}
            </div>
            <p>Or look through everything yourself:{" "}
              {browse.map(([id, label]) => <button key={id} type="button" className="studio-find-chip" onClick={() => pick(index.find(e => e.id === id))}>{label}</button>)}
            </p>
          </div>
        )}
        <p className="studio-hint" aria-hidden="true">↑ ↓ to move · Enter to open · Esc to close · &gt; for commands</p>
      </div>
    </Dialog>
  );
}
