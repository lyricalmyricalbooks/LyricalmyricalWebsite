import { Fragment, useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, ChevronDown, ChevronRight, Eye, Pin, X } from "lucide-react";
import type { ShopMapBlock } from "./settingsMap";
import { StudioMark } from "./studioMarks";

// Presentation-only pieces for Studio's friendlier Theme settings / Text & labels homes.
// They never edit the design themselves; StudioEditor passes the existing editors in as children.

export type HomeCategory = { id: string; title: string; blurb: string; changed?: number; onPage?: boolean; preview?: ReactNode; status?: string };
export type HomeHeading = { id: string; title: string; blurb?: string; advanced?: boolean; band?: string; categories: HomeCategory[] };
export type QuickTask = { id: string; label: string; onClick: () => void };
export type PinnedSettingItem = { id: string; label: string; groupTitle: string; onOpen: () => void; onUnpin: () => void };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function ChangedBadge({ count, label = "changed" }: { count?: number; label?: string }) {
  if (!count) return null;
  return <span className="studio-changed-badge"><span aria-hidden="true">● </span>{count} {label}</span>;
}

/**
 * "Where is it on the shop?": a small drawing of a shop page (top, content, bottom, pop-ups, whole-site
 * look). Each block jumps to the heading below that holds those categories. It edits nothing.
 */
export function ShopMap({ blocks }: { blocks: ShopMapBlock[] }) {
  const jump = (heading: string) => {
    const el = document.getElementById(`studio-heading-${heading}`);
    const target = el?.closest("section") ?? el;
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    target.classList.add("studio-flash");
    window.setTimeout(() => target.classList.remove("studio-flash"), 1600);
  };
  return (
    <section className="studio-shop-map" aria-label="Where is it on the shop?">
      <strong>Where is it on the shop?</strong>
      <div className="studio-shop-map-grid">
        {blocks.map((b) => (
          <button key={b.heading} type="button" className="studio-shop-map-block" data-shape={b.shape}
            aria-label={`Jump to ${b.label}`} onClick={() => jump(b.heading)}>
            <b>{b.label}</b><span>{b.note}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** Category cards under task headings. Advanced headings stay folded until asked for. */
export function SettingsHome({ headings, onOpen, changedTotal, onOpenChanged, changedNoun = "setting", onShowOnPage, map, quickTasks, pinned, onHoverCategory }: {
  headings: HomeHeading[]; onOpen: (id: string) => void;
  /** The shop drawing shown above the headings (Theme settings only). */
  map?: ShopMapBlock[];
  changedTotal?: number; onOpenChanged?: () => void; changedNoun?: string;
  /** "Show on page": open the page where this category's part appears and select it. */
  onShowOnPage?: (id: string) => void;
  quickTasks?: QuickTask[];
  pinned?: PinnedSettingItem[];
  onHoverCategory?: (id: string | null) => void;
}) {
  const [showAdvanced, setShowAdvanced] = useState<Record<string, boolean>>({});
  return (
    <div className="studio-settings-home">
      {quickTasks && quickTasks.length > 0 && (
        <section className="studio-quick-tasks" data-studio-quick-tasks aria-label="Common tasks">
          <span className="studio-quick-tasks-label">Common tasks</span>
          <div className="studio-quick-tasks-list">
            {quickTasks.map((t) => (
              <button key={t.id} type="button" className="studio-quick-task-chip" onClick={t.onClick}>
                {t.label}
              </button>
            ))}
          </div>
        </section>
      )}
      {pinned && pinned.length > 0 && (
        <section className="studio-pinned" data-studio-pinned aria-label="Pinned settings">
          <span className="studio-quick-tasks-label"><Pin size={11} aria-hidden="true" /> Pinned settings</span>
          <div className="studio-pinned-list">
            {pinned.map((p) => (
              <div key={p.id} className="studio-pinned-row">
                <button type="button" className="studio-pinned-open" onClick={p.onOpen}>
                  <strong>{p.label}</strong>
                  <small>{p.groupTitle}</small>
                </button>
                <button type="button" className="studio-pinned-unpin" aria-label={`Unpin ${p.label}`} onClick={p.onUnpin}>
                  <X size={12} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
      {map && <ShopMap blocks={map} />}
      {Boolean(changedTotal) && onOpenChanged && (
        <button type="button" className="studio-changed-link" onClick={onOpenChanged}>
          <span><strong>What I've changed</strong><small>{plural(changedTotal!, changedNoun)} {changedTotal === 1 ? "differs" : "differ"} from the default, all in one list</small></span>
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      )}
      {headings.map((h) => {
        const open = !h.advanced || showAdvanced[h.id];
        const changed = h.categories.reduce((n, c) => n + (c.changed || 0), 0);
        return (
          <Fragment key={h.id}>
          {h.band && <h2 className="studio-settings-band">{h.band}</h2>}
          <section className="studio-settings-heading" aria-labelledby={`studio-heading-${h.id}`}>
            <div className="studio-settings-heading-title">
              {h.title ? <h3 id={`studio-heading-${h.id}`}>{h.title}</h3> : <span id={`studio-heading-${h.id}`} className="rp-sr-only">{h.band}</span>}
              {h.advanced && <ChangedBadge count={changed} />}
            </div>
            {h.advanced && (
              <button type="button" className="studio-advanced-toggle" aria-expanded={Boolean(open)}
                onClick={() => setShowAdvanced((s) => ({ ...s, [h.id]: !s[h.id] }))}>
                {open ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
                {open ? "Hide" : "Show"} {h.categories.length} advanced {h.categories.length === 1 ? "category" : "categories"}
              </button>
            )}
            {open && <div className="studio-category-cards">
              {h.categories.map((c, i) => (
                <div key={c.id} className="studio-category-item"
                  onMouseEnter={() => onHoverCategory?.(c.id)}
                  onMouseLeave={() => onHoverCategory?.(null)}>
                  <button type="button" className="studio-category-card" title={c.blurb || undefined} onClick={() => onOpen(c.id)}>
                    <StudioMark words={c.title} index={i} />
                    <span className="studio-category-card-text">
                      <span className="studio-category-card-title-row">
                        <strong>{c.title}</strong>
                        {c.status && <span className="studio-cat-status">{c.status}</span>}
                      </span>
                      {c.blurb && <small>{c.blurb}</small>}
                      {c.preview && <span className="studio-cat-preview">{c.preview}</span>}
                    </span>
                    <span className="studio-category-card-side"><ChangedBadge count={c.changed} /><ChevronRight size={15} aria-hidden="true" /></span>
                  </button>
                  {c.onPage && onShowOnPage && <button type="button" className="studio-show-on-page" aria-label={`Show ${c.title} on the page`}
                    onClick={() => onShowOnPage(c.id)}><Eye size={13} aria-hidden="true" /> Show on page</button>}
                </div>
              ))}
            </div>}
          </section>
          </Fragment>
        );
      })}
    </div>
  );
}

/** Title strip at the top of an opened category. */
export function CategoryHeader({ title, blurb, backLabel, onBack, extra }: {
  title: string; blurb?: string; backLabel: string; onBack: () => void; extra?: ReactNode;
}) {
  return (
    <div className="studio-category-header">
      <button type="button" className="studio-back" onClick={onBack}><ArrowLeft size={14} aria-hidden="true" /> {backLabel}</button>
      <h3>{title}</h3>
      {blurb && <p className="studio-hint">{blurb}</p>}
      {extra}
    </div>
  );
}

/**
 * A short, collapsible list inside a category. Opens by default when asked, when it holds the field
 * Find anything is jumping to (`focusKey`), or when the owner opens it.
 */
export function SettingsSubsection({ title, count, changed, defaultOpen = false, keys, focusKey, children, noun = "setting" }: {
  title: string; count: number; changed?: number; defaultOpen?: boolean;
  keys: string[]; focusKey?: { key: string; nonce: number } | null; children: ReactNode;
  noun?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  useEffect(() => { if (focusKey && keys.includes(focusKey.key)) setOpen(true); }, [focusKey]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!title) return <div className="studio-subsection-body">{children}</div>;
  return (
    <section className="studio-subsection">
      <button type="button" className="studio-subsection-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
        <span>{title}</span>
        <small>{plural(count, noun)}</small>
        <ChangedBadge count={changed} />
      </button>
      {open && <div className="studio-subsection-body">{children}</div>}
    </section>
  );
}

/** Three-line orientation card, opened from Theme actions › Show Studio tips. First visits get the one-line
 *  click hint on Page layout instead, so the panel opens on the page, not on instructions. */
export function StudioTips({ forceOpen = 0 }: { forceOpen?: number }) {
  const [hidden, setHidden] = useState(true);
  useEffect(() => { if (forceOpen) setHidden(false); }, [forceOpen]);
  if (hidden) return null;
  return (
    <aside className="studio-tips" aria-label="How Studio works">
      <strong>How Studio works</strong>
      <ol>
        <li>Click anything in the preview to edit it. Double-click text to type.</li>
        <li><b>Save draft</b> keeps it private. <b>Publish</b> puts it live.</li>
        <li><kbd>Ctrl</kbd> <kbd>K</kbd> finds any setting.</li>
      </ol>
      <button type="button" className="studio-reset" onClick={() => setHidden(true)}>Hide tips</button>
    </aside>
  );
}

const HINT_KEY = "studio-click-hint-dismissed";
const readHintHidden = () => { try { return window.localStorage.getItem(HINT_KEY) === "1"; } catch { return false; } };

/** One line at the top of Page layout: the preview itself is the quickest way to find a setting. */
export function PreviewClickHint() {
  const [hidden, setHidden] = useState(readHintHidden);
  if (hidden) return null;
  const dismiss = () => { setHidden(true); try { window.localStorage.setItem(HINT_KEY, "1"); } catch { /* private mode */ } };
  return (
    <p className="studio-click-hint" role="note">
      <span>Tip: click anything in the preview to edit it.</span>
      <button type="button" className="studio-click-hint-close" aria-label="Hide this tip" onClick={dismiss}><X size={13} aria-hidden="true" /></button>
    </p>
  );
}

/** Concise orientation guide shown inside the Help & keyboard shortcuts dialog. */
export function StudioQuickGuide({ newScreen = false }: { newScreen?: boolean }) {
  if (newScreen) return (
    <aside className="studio-help-guide" aria-label="How Studio works">
      <h3>How Studio works</h3>
      <ol>
        <li><b>Click anything on the page</b> to change it. Click words and type: their size, bold, italic and colour are in the bar above them.</li>
        <li><b>Parts</b> lists everything on the page. <b>Add</b> puts something new on it. <b>Look</b> changes colours, fonts and buttons on every page. <b>Find</b> takes you to any setting.</li>
        <li><b>Every change saves by itself</b> as a private draft. Shoppers see it when you press <b>Publish</b>.</li>
        <li>Pages, menus, words, photos and saved themes are under <b>⋯</b>, with <b>What's left to do</b> and the old designer.</li>
      </ol>
    </aside>
  );
  return (
    <aside className="studio-help-guide" aria-label="How Studio works">
      <h3>How Studio works</h3>
      <ol>
        <li><b>Click anything in the preview</b> to open its settings, or use <b>Style</b> and <b>Words</b> beside any part in Page layout. Double-click text to type over it.</li>
        <li><b>Theme settings</b> change the look of every page (or switch scope to <b>This page</b>); <b>Page layout</b> adds and arranges sections.</li>
        <li><b>Save draft</b> keeps your work private. <b>Publish</b> puts it live. Press <kbd>Ctrl</kbd> <kbd>K</kbd> to find any setting or action.</li>
        <li>Not sure where to start? Open <b>Health</b> (in the left rail) › <b>Setup</b> for a launch checklist.</li>
      </ol>
    </aside>
  );
}
