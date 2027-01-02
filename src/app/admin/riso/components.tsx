import {
  Fragment, createContext, forwardRef, useCallback, useContext, useEffect, useId, useRef, useState,
  type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode,
  type SelectHTMLAttributes, type TextareaHTMLAttributes,
} from "react";
import { ChevronDown, ChevronRight, Search, X, type LucideIcon } from "lucide-react";
import { createPortal } from "react-dom";
import "../look/one-style.css";
import "../look/one-parts.css";
import "../look/base.css";
import "../look/parts.css";
import "../look/shell.css";
import "../look/pages.css";
import { Glyph, MarkChip, markFor, menuIcon, tileMark, withGlyph, type Mark } from "./bento";
import { FirstPage, ListComing, NoneHere, type Art, type PartTint } from "./parts";
import { useFocusTrap } from "../../lib/useFocusTrap";
export { useFocusTrap };

const cx = (...p: Array<string | false | null | undefined>) => p.filter(Boolean).join(" ");

/* ── Shell ───────────────────────────────────────────────────────────── */

export function AppShell({ appearance = "light", sidebar, topbar, children, mainId = "rp-main", overlay, aside }: {
  appearance?: "light" | "dark";
  sidebar: ReactNode; topbar: ReactNode; children: ReactNode; mainId?: string;
  /** Fixed-position app-level UI (e.g. SyncChip) that must inherit the shell tokens. */ overlay?: ReactNode;
  /** A column beside the page (the Assistant's side chat). */ aside?: ReactNode;
}) {
  return (
    <div className={"rp"} data-rp-appearance={appearance}>
      <a className="rp-skip-link" href={`#${mainId}`}>Skip to content</a>
      <div className="rp-app">
        {sidebar}
        <div className="rp-app-body">
          {topbar}
          <main id={mainId} tabIndex={-1} className="rp-workspace">
            <div className="rp-workspace-inner">{children}</div>
          </main>
        </div>
        {aside}
      </div>
      {overlay}
    </div>
  );
}

export type NavEntry = {
  id: string; label: string; icon: React.ComponentType<{ size?: number; "aria-hidden"?: boolean }>;
  children?: Array<{ id: string; label: string; icon?: React.ComponentType<{ size?: number; "aria-hidden"?: boolean }> }>;
  /** A small group heading shown above this item (e.g. "Settings"). */
  section?: string;
  /** Count of things waiting on this page (e.g. orders to ship); hidden at 0. */
  badge?: number;
  /** The parent page a flattened child item belongs to (e.g. "settings"); phones lay these out as a grid of short links. */
  group?: string;
};

export function Sidebar({ brand, top, items, activeId, activeChildId, onSelect, onSelectChild, open, onClose, footer }: {
  brand: ReactNode; top?: ReactNode; items: NavEntry[]; activeId: string | null; activeChildId?: string;
  onSelect: (id: string) => void; onSelectChild: (parentId: string, childId: string) => void;
  open: boolean; onClose: () => void; footer: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  useFocusTrap(ref, open && typeof window !== "undefined" && window.matchMedia?.("(max-width: 1023px)").matches, onClose);
  return (
    <>
      {open && <div className="rp-scrim" onClick={onClose} aria-hidden="true" />}
      <aside ref={ref} className="rp-sidebar" data-open={open} aria-label="Admin sidebar">
        <div className="rp-sidebar-brand">
          {brand}
          {/* The rail is a drawer on phones and tablets; it closes from here as well as from the scrim and Escape. */}
          <button type="button" className="rp-icon-btn rp-drawer-close" aria-label="Close menu" onClick={onClose}><X size={20} aria-hidden /></button>
        </div>
        {top}
        <nav className="rp-nav" aria-label="Primary">
          <ul className="rp-nav-list">
            {items.map((item) => {
              const active = activeId === item.id;
              const Icon = item.icon;
              return (
                <Fragment key={item.id}>
                {item.section && <li className="rp-nav-section-row" aria-hidden="true"><div className="rp-nav-section">{item.section}</div></li>}
                <li data-group={item.group}>
                  <button
                    type="button" className="rp-nav-item" data-nav={item.id}
                    aria-current={active ? "page" : undefined}
                    aria-expanded={item.children ? active : undefined}
                    onClick={() => onSelect(item.id)}
                  >
                    <Icon size={18} aria-hidden />
                    {item.label}
                    {!!item.badge && (
                      <span className="rp-nav-badge" aria-label={`${item.badge} need attention`}>{item.badge > 99 ? "99+" : item.badge}</span>
                    )}
                    {item.children && <ChevronRight size={14} className="rp-nav-chevron" aria-hidden />}
                  </button>
                  {item.children && active && (
                    <ul className="rp-nav-sublist" aria-label={`${item.label} sections`}>
                      {item.children.map((c) => (
                        <li key={c.id}>
                          <button
                            type="button" className="rp-nav-subitem"
                            aria-current={activeChildId === c.id ? "page" : undefined}
                            onClick={() => onSelectChild(item.id, c.id)}
                          >{c.label}</button>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
                </Fragment>
              );
            })}
          </ul>
        </nav>
        <div className="rp-sidebar-foot">{footer}</div>
      </aside>
    </>
  );
}

export function Topbar({ children }: { children: ReactNode }) {
  return <header className="rp-topbar">{children}</header>;
}

export function Breadcrumbs({ trail }: { trail: Array<{ label: string; onClick?: () => void }> }) {
  return (
    <nav className="rp-breadcrumbs" aria-label="Breadcrumb">
      <ol>
        {trail.map((c, i) => {
          const last = i === trail.length - 1;
          return (
            <li key={`${c.label}-${i}`} style={{ display: "contents" }}>
              {last || !c.onClick
                ? <span aria-current={last ? "page" : undefined}>{c.label}</span>
                : <button type="button" onClick={c.onClick}>{c.label}</button>}
              {!last && <ChevronRight size={12} aria-hidden />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function PageHeader({ title, description, breadcrumbs, actions, eyebrow }: {
  title: string; description?: string; breadcrumbs?: ReactNode; actions?: ReactNode;
  /** A short mono line above the title (bento pages): "Sell · Orders". Shown only where the page style draws it. */
  eyebrow?: string;
}) {
  return (
    <div className="rp-page-header">
      <div>
        {breadcrumbs}
        {eyebrow && <p className="rp-page-eyebrow"><span className="rp-page-eyebrow-square" aria-hidden="true" />{eyebrow}</p>}
        <h1 className="rp-page-title">{title}</h1>
        {description && <p className="rp-page-desc">{description}</p>}
      </div>
      {actions && <div className="rp-page-actions">{actions}</div>}
    </div>
  );
}

/* ── Cards ───────────────────────────────────────────────────────────── */

const FOLD_KEY = "lm:card-folded:";
function readFolded(key: string): boolean {
  try { return localStorage.getItem(FOLD_KEY + key) === "1"; } catch { return false; }
}
function writeFolded(key: string, folded: boolean) {
  try { folded ? localStorage.setItem(FOLD_KEY + key, "1") : localStorage.removeItem(FOLD_KEY + key); } catch { /* storage blocked */ }
}

/**
 * Inside an Overview board widget the widget's own bar carries the title and the fold button, so cards there
 * keep only their description and actions (see OverviewBoard.tsx).
 */
export const CardInWidget = createContext(false);

/**
 * A page that draws its own masthead (the Overview) shows the admin alerts under it, as every other page does
 * under its PageHeader: the shell hands the alerts down through this slot instead of drawing them above the page.
 */
export const PageAlertsSlot = createContext<ReactNode>(null);

/** The warnings, for a page that lists its own jobs (the Overview's "Needs you" row): it claims them while it is on
 *  screen, shows how many there are, and opens the list. Everywhere else they keep their own line. */
export type PageWarnings = { count: number; open: boolean; toggle: () => void; claim: (on: boolean) => void };
export const PageWarningsSlot = createContext<PageWarnings | null>(null);

/**
 * A titled card. Cards with a title can be folded down to just their heading (chevron button); the choice is
 * remembered per browser by `foldKey` (default: the title). Pass `collapsible={false}` to keep a card always open.
 */
export function SectionCard({ title, description, actions, children, bodyClassName, flush, collapsible, foldKey, mark, ...rest }: {
  /** The pastel icon beside the title. Left out, it follows the title's words; `null` = none. */
  mark?: Mark | null;
  title?: string; description?: string; actions?: ReactNode; children: ReactNode; bodyClassName?: string; flush?: boolean;
  collapsible?: boolean; foldKey?: string;
  "data-print"?: "hide";
}) {
  const inWidget = useContext(CardInWidget);
  const canFold = !inWidget && collapsible !== false && !!title;
  const key = foldKey || title || "";
  const [folded, setFolded] = useState(() => canFold && readFolded(key));
  const bodyId = useId();
  const toggle = () => setFolded(f => { writeFolded(key, !f); return !f; });
  const isFolded = canFold && folded;
  const chip = title && !inWidget ? (mark === undefined ? markFor(title) : mark) : null;
  return (
    <section className="rp-card" data-folded={isFolded || undefined} {...rest}>
      {((title && (!inWidget || description)) || actions) && (
        <div className="rp-card-head" style={isFolded ? { borderBottom: 0 } : undefined}>
          {chip && <MarkChip mark={chip} />}
          <div className="rp-card-heading">
            {title && !inWidget && <h2 className="rp-card-title" onClick={canFold ? toggle : undefined} style={canFold ? { cursor: "pointer" } : undefined}>{title}</h2>}
            {description && <p className="rp-card-desc">{description}</p>}
          </div>
          {!isFolded && actions}
          {canFold && (
            <button type="button" className="rp-card-fold" aria-expanded={!isFolded} aria-controls={bodyId}
              aria-label={`${isFolded ? "Expand" : "Collapse"} ${title}`} title={isFolded ? "Expand" : "Collapse"} onClick={toggle}>
              <ChevronDown size={18} aria-hidden style={{ transform: isFolded ? "rotate(-90deg)" : "none", transition: "transform .15s" }} />
            </button>
          )}
        </div>
      )}
      <div id={bodyId} hidden={isFolded} className={flush ? bodyClassName : cx("rp-card-body", bodyClassName)}>{children}</div>
    </section>
  );
}

export function MetricCard({ label, value, footer, tone }: { label: string; value: ReactNode; footer?: ReactNode; tone?: "gold" | "warn" | "danger" }) {
  const mark = tileMark(label);
  return (
    <div className="rp-metric" data-waiting={(tone === "warn" || tone === "danger") || undefined}>
      <span className="cb-tile-icon" data-tint={mark.tint} aria-hidden="true"><mark.icon size={18} /></span>
      <div className="rp-metric-label">{label}</div>
      <div className="rp-metric-value">{value}</div>
      {footer && <div className="rp-metric-foot">{footer}</div>}
    </div>
  );
}

/* ── Buttons ─────────────────────────────────────────────────────────── */

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  size?: "sm" | "md" | "lg"; icon?: ReactNode;
  /** Work in progress: the button is disabled, says so to screen readers and shows a small spinner in place of its icon. */
  busy?: boolean;
};
function makeButton(variant: string) {
  return function RisoButton({ size = "md", icon, className, children, type = "button", busy, disabled, ...rest }: BtnProps) {
    return (
      <button type={type} className={cx("rp-btn", `rp-btn-${variant}`, size === "sm" && "rp-btn-sm", size === "lg" && "rp-btn-lg", className)}
        disabled={disabled || busy || undefined} aria-busy={busy || rest["aria-busy"] || undefined} {...rest}>
        {busy ? <span className="rp-btn-spinner" aria-hidden="true" /> : icon}{children}
      </button>
    );
  };
}
export const PrimaryButton = makeButton("primary");
export const SecondaryButton = makeButton("secondary");
export const GhostButton = makeButton("ghost");
export const InkButton = makeButton("ink");
export const OutlineButton = makeButton("gold-outline");
export const DestructiveButton = makeButton("danger");
export const ConfirmButton = makeButton("success");

export const IconButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { label: string; tone?: "danger" | "success" }>(
  function IconButton({ label, tone, className, children, type = "button", ...rest }, ref) {
    return (
      <button ref={ref} type={type} aria-label={label} title={label} data-tone={tone} className={cx("rp-icon-btn", className)} {...rest}>
        {children}
      </button>
    );
  });

/* ── Fields ──────────────────────────────────────────────────────────── */

type FieldWrap = { label: string; hint?: string; error?: string; hideLabel?: boolean };

function Field({ id, label, hint, error, hideLabel, children }: FieldWrap & { id: string; children: ReactNode }) {
  return (
    <div className="rp-field">
      <label htmlFor={id} className={hideLabel ? "rp-sr-only" : "rp-label"}>{label}</label>
      {children}
      {hint && !error && <span id={`${id}-hint`} className="rp-hint">{withGlyph(hint)}</span>}
      {error && <span id={`${id}-err`} role="alert" className="rp-error-text">{error}</span>}
    </div>
  );
}
const describe = (id: string, hint?: string, error?: string) =>
  error ? `${id}-err` : hint ? `${id}-hint` : undefined;

export function TextField({ label, hint, error, hideLabel, className, ...rest }: FieldWrap & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <Field id={id} label={label} hint={hint} error={error} hideLabel={hideLabel}>
      <input id={id} className={cx("rp-input", className)} aria-invalid={!!error || undefined}
        aria-describedby={describe(id, hint, error)} {...rest} />
    </Field>
  );
}

export function TextArea({ label, hint, error, hideLabel, className, ...rest }: FieldWrap & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <Field id={id} label={label} hint={hint} error={error} hideLabel={hideLabel}>
      <textarea id={id} className={cx("rp-textarea", className)} aria-invalid={!!error || undefined}
        aria-describedby={describe(id, hint, error)} {...rest} />
    </Field>
  );
}

export function SelectField({ label, hint, error, hideLabel, className, children, ...rest }: FieldWrap & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <Field id={id} label={label} hint={hint} error={error} hideLabel={hideLabel}>
      <select id={id} className={cx("rp-select", className)} aria-invalid={!!error || undefined}
        aria-describedby={describe(id, hint, error)} {...rest}>{children}</select>
    </Field>
  );
}

export function SearchField({ label, className, ...rest }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div className={cx("rp-search", className)}>
      <label htmlFor={id} className="rp-sr-only">{label}</label>
      <Search size={16} className="rp-search-icon" aria-hidden />
      <input id={id} type="search" className="rp-input" {...rest} />
    </div>
  );
}

export function Toggle({ label, checked, onChange, disabled }: {
  label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean;
}) {
  return (
    <label className="rp-toggle">
      <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
        className="rp-toggle-track" onClick={() => onChange(!checked)} />
      <span aria-hidden="true">{label}</span>
    </label>
  );
}

export function Checkbox({ label, ...rest }: { label: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  return (
    <label className="rp-check"><input type="checkbox" {...rest} />{label}</label>
  );
}

export type BadgeTone = "neutral" | "primary" | "info" | "success" | "warning" | "danger";
// Status never relies on colour alone: every badge carries a glyph AND a word.
const BADGE_GLYPH: Record<BadgeTone, string> = { neutral: "○", primary: "●", info: "●", success: "✓", warning: "⚠", danger: "✕" };
/**
 * A status pill: glyph + word. `glyph` replaces the tone's glyph with your own (e.g. "▲"), or `false` drops it when the
 * words already carry their own mark (so nothing shows two glyphs). Default unchanged: the tone's glyph.
 */
export function StatusBadge({ tone = "neutral", glyph, children }: { tone?: BadgeTone; glyph?: string | false; children: ReactNode }) {
  const mark = glyph === false ? null : glyph ?? BADGE_GLYPH[tone];
  return <span className="rp-badge" data-tone={tone}>{mark ? <Glyph k={mark} /> : null}{children}</span>;
}

/* ── Data ────────────────────────────────────────────────────────────── */

export type Column<T> = { key: string; header: string; numeric?: boolean; lead?: boolean; render: (row: T) => ReactNode };
export type RowState = "pending" | "failed" | "conflict";

export function DataTable<T>({ columns, rows, rowKey, caption, empty, rowState, sticky, onRowClick, rowProps, stackOnPhone = true }: {
  columns: Column<T>[]; rows: T[]; rowKey: (r: T) => string; caption: string; empty?: ReactNode;
  rowState?: (r: T) => RowState | undefined; sticky?: boolean;
  /** On phones (≤767px) draw each row as a small card, every cell under its column name, instead of a
   *  table that scrolls sideways. On by default; false keeps the table scrolling inside its own box. */
  stackOnPhone?: boolean;
  /** Pointer shortcut: clicking anywhere on a row (outside its own links/buttons). Keep a keyboard
   *  control for the same action inside the row, e.g. a button in the lead cell. */
  onRowClick?: (r: T) => void;
  /** Extra attributes for a row's <tr> (e.g. drag-and-drop handlers). */
  rowProps?: (r: T) => React.HTMLAttributes<HTMLTableRowElement> | undefined;
}) {
  if (!rows.length && empty) return <>{empty}</>;
  return (
    <div className="rp-table-wrap" data-sticky={sticky || undefined} data-stack={stackOnPhone ? "phone" : undefined} tabIndex={0} role="region" aria-label={caption}>
      <table className="rp-table">
        <caption className="rp-sr-only">{caption}</caption>
        <thead><tr>{columns.map((c) => <th key={c.key} data-col={c.key} scope="col" className={c.numeric ? "rp-num" : undefined}>{c.header}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={rowKey(r)} {...rowProps?.(r)} data-row-state={rowState?.(r)} style={onRowClick ? { cursor: "pointer" } : rowProps?.(r)?.style}
              tabIndex={onRowClick ? 0 : undefined}
              data-clickable={onRowClick ? "true" : undefined}
              onKeyDown={onRowClick ? (e) => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); onRowClick(r); } } : undefined}
              onClick={onRowClick ? (e) => { if (!(e.target as HTMLElement).closest?.("a,button,input,select,textarea,label")) onRowClick(r); } : undefined}>{columns.map((c) => <td key={c.key} data-col={c.key} data-label={c.header || undefined} className={cx(c.numeric && "rp-num", c.lead && "rp-lead")}>{c.render(r)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function FilterBar({ children }: { children: ReactNode }) {
  return <div className="rp-filter-bar" role="search">{children}</div>;
}

export function Pagination({ page, pageCount, onPage }: { page: number; pageCount: number; onPage: (p: number) => void }) {
  const last = Math.max(pageCount, 1);
  // First / Last only earn their place once the list is long enough that Previous / Next means many clicks.
  const jumps = last > 4;
  return (
    <nav className="rp-pagination" aria-label="Pagination">
      <span aria-live="polite">Page {page} of {last}</span>
      <span style={{ display: "flex", gap: 8 }}>
        {jumps && <SecondaryButton size="sm" disabled={page <= 1} onClick={() => onPage(1)}>First</SecondaryButton>}
        <SecondaryButton size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</SecondaryButton>
        <SecondaryButton size="sm" disabled={page >= pageCount} onClick={() => onPage(page + 1)}>Next</SecondaryButton>
        {jumps && <SecondaryButton size="sm" disabled={page >= pageCount} onClick={() => onPage(last)}>Last</SecondaryButton>}
      </span>
    </nav>
  );
}

/** Which tab a key moves to: arrows step (wrapping), Home / End jump to the first / last. `null` = not a tab key. */
export function nextTabIndex(key: string, index: number, count: number, vertical = false): number | null {
  if (count < 1) return null;
  // A side menu answers ↑ ↓ too (and ← → still, for when phones lay it out as a row).
  if (key === "ArrowRight" || (vertical && key === "ArrowDown")) return (index + 1) % count;
  if (key === "ArrowLeft" || (vertical && key === "ArrowUp")) return (index + count - 1) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

/**
 * The side menu of a page's sections (calm v4, 12 November 2026): the page's icon and name over one row per section,
 * each with a pastel icon tile, its name, a one-line hint and an optional count. `sections` gives each tab id its hint,
 * icon and (Settings only) group heading; a tab without an entry still shows, with the page's icon.
 */
export type RailInfo = {
  title: string; icon: LucideIcon;
  sections: Record<string, { hint?: string; icon?: LucideIcon; group?: string; /** A fixed tile colour (the Overview's page list); else the tiles take turns. */ tint?: "sky" | "red" | "butter" | "blush" | "mint" }>;
};

/**
 * Where a page's section menu goes: the shell's column beside the page (Dashboard). `undefined` = no shell around
 * (Studio fixture, tests): the tabs draw as a normal row. `null` = the column isn't mounted yet: nothing draws.
 */
export const RailHost = createContext<HTMLElement | null | undefined>(undefined);

/**
 * Settings pages are one page of cards (calm v4: no third-level tabs). Inside, a `switch` tab row draws nothing and
 * every `TabPanel` with `section` shows; the address bar's sub tab still scrolls to its section.
 */
export const FlatSubTabs = createContext(false);

type TabItem<T extends string> = { id: T; label: string; count?: number; unsaved?: boolean; alert?: boolean;
  /** Tiles only: the small line under the figure, and the tile's colour (work waiting, good, wrong). */
  note?: string; tone?: "good" | "attention" | "bad" };

export function Tabs<T extends string>({ tabs, value, onChange, label, idPrefix = "", variant, rail }: {
  /** `unsaved` marks a sub tab holding edits that aren't saved yet (a dot, read out as "unsaved changes").
   *  `alert` draws its count in red (something needs the owner). */
  tabs: Array<TabItem<T>>; value: T; onChange: (id: NoInfer<T>) => void; label: string;
  /** Keeps button ids unique when two tab rows on one page share a tab id (the Overview's "all"). */
  idPrefix?: string;
  /** "page" draws a plain underlined row for a page's own sections; "switch" is the ink bar under a page title
   *  (Settings pages, Shipping, Email sender, Inventory); filter rows keep the boxed look. */
  variant?: "page" | "switch" | "tiles" | "pills";
  /** The page's sections: drawn as the side menu beside the page when the shell has one (`RailHost`). */
  rail?: RailInfo;
}) {
  const host = useContext(RailHost);
  const flat = useContext(FlatSubTabs);
  const vertical = !!rail && host !== undefined;
  // On a phone the row scrolls sideways: bring the picked tab into view without moving the page.
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = row.current;
    const on = box?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!box || !on || box.scrollWidth <= box.clientWidth) return;
    const gap = on.getBoundingClientRect().left - box.getBoundingClientRect().left;
    box.scrollLeft += gap - (box.clientWidth - on.offsetWidth) / 2;
  }, [value, host, tabs.length]);
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const to = nextTabIndex(e.key, i, tabs.length, vertical);
    if (to === null) return;
    e.preventDefault();
    const next = tabs[to];
    onChange(next.id);
    requestAnimationFrame(() => document.getElementById(`rp-tab-${idPrefix}${next.id}`)?.focus());
  };
  const extras = (t: TabItem<T>) => <>
    {t.unsaved && <><span aria-hidden="true" className="rp-tab-unsaved">●</span><span className="rp-sr-only">(unsaved changes)</span></>}
  </>;
  if (rail && host !== undefined) {
    if (!host) return null;
    let lastGroup: string | undefined;
    return createPortal(
      <nav className="rp-subrail" aria-label={label}>
        <div className="rp-subrail-head">
          <span className="rp-subrail-mark" aria-hidden="true"><rail.icon size={20} /></span>
          <span>
            <span className="rp-subrail-title">{rail.title}</span>
            <span className="rp-subrail-count">{tabs.length} {tabs.length === 1 ? "section" : "sections"}</span>
          </span>
        </div>
        <div ref={row} role="tablist" aria-orientation="vertical" aria-label={label} className="rp-subrail-list">
          {tabs.map((t, i) => {
            const info = rail.sections[t.id] || {};
            const Icon = info.icon || rail.icon;
            const group = info.group !== lastGroup ? info.group : undefined;
            lastGroup = info.group;
            const on = value === t.id;
            return (
              <Fragment key={t.id}>
                {group && <span className="rp-subrail-group" aria-hidden="true">{group}</span>}
                <button id={`rp-tab-${idPrefix}${t.id}`} type="button" role="tab" className="rp-subrail-item" data-tone={i % 4} data-tint={info.tint}
                  aria-selected={on} tabIndex={on ? 0 : -1} onClick={() => onChange(t.id)} onKeyDown={(e) => onKey(e, i)}>
                  <span className="rp-subrail-tile" aria-hidden="true"><Icon size={18} /></span>
                  <span className="rp-subrail-text">
                    <span className="rp-subrail-label">{t.label}{extras(t)}</span>
                    {info.hint && <span className="rp-subrail-hint">{info.hint}</span>}
                  </span>
                  {t.count !== undefined && <span className="rp-subrail-pill" data-alert={(t.alert && t.count > 0) || undefined}>{t.count}</span>}
                </button>
              </Fragment>
            );
          })}
        </div>
      </nav>,
      host,
    );
  }
  if (flat && variant === "switch") return null;
  // Tiles: each status with its figure, doubling as the filter. An empty status shows only while it is picked.
  if (variant === "tiles" || variant === "pills") {
    const pills = variant === "pills";
    const shown = tabs.filter((t, i) => i === 0 || t.count === undefined || t.count > 0 || t.id === value || t.note);
    return (
      <div className={pills ? "rp-pills" : "rp-tiles"} role="tablist" aria-label={label}>
        {shown.map((t, i) => {
          const mark = tileMark(t.label, i), waits = !!t.count && (t.tone === "attention" || t.tone === "bad");
          return (
          <button key={t.id} id={`rp-tab-${idPrefix}${t.id}`} type="button" role="tab" className={pills ? "rp-pill" : "rp-tile"} data-waiting={(!pills && waits) || undefined}
            aria-selected={value === t.id} tabIndex={value === t.id ? 0 : -1} onClick={() => onChange(t.id)}
            onKeyDown={(e) => {
              const to = nextTabIndex(e.key, i, shown.length, false);
              if (to === null) return;
              e.preventDefault();
              onChange(shown[to].id);
              requestAnimationFrame(() => document.getElementById(`rp-tab-${idPrefix}${shown[to].id}`)?.focus());
            }}>
            {pills ? <>{t.label}{t.count !== undefined && <span className="rp-pill-count" data-waiting={waits || undefined}>{t.count}</span>}</> : <>
              <span className="cb-tile-icon" data-tint={mark.tint} aria-hidden="true"><mark.icon size={18} /></span>
              <span className="rp-tile-label">{t.label}</span>
              <span className="rp-tile-value">{t.count ?? "–"}</span>
              {t.note && <span className="rp-tile-note">{t.note}</span>}
            </>}
          </button>
          );
        })}
      </div>
    );
  }
  return (
    <div ref={row} className="rp-tabs" data-variant={variant} role="tablist" aria-label={label}>
      {tabs.map((t, i) => (
        <button key={t.id} id={`rp-tab-${idPrefix}${t.id}`} type="button" role="tab" className="rp-tab"
          aria-selected={value === t.id} tabIndex={value === t.id ? 0 : -1}
          onClick={() => onChange(t.id)} onKeyDown={(e) => onKey(e, i)}>
          {t.label}{t.count !== undefined && <span className="rp-tab-count">{t.count}</span>}
          {extras(t)}
        </button>
      ))}
    </div>
  );
}

/**
 * The content of one sub tab, labelled by its `Tabs` button (`tabId` = that tab's id). Hidden tabs stay mounted, so
 * edits typed on one sub tab survive switching to another. `section` = one of a Settings page's topics: on a flat
 * page (`FlatSubTabs`) it always shows, and the one the address names scrolls into view.
 */
export function TabPanel({ tabId, active, children, section }: { tabId: string; active: boolean; children: ReactNode; section?: boolean }) {
  const flat = useContext(FlatSubTabs) && !!section;
  const ref = useRef<HTMLDivElement>(null);
  const mounted = useRef(false);
  useEffect(() => {
    const first = !mounted.current;
    mounted.current = true;
    if (!flat || !active) return;
    // On opening the page only a sub tab the address names (the first one has no slug) moves it; later, a section that
    // becomes the chosen one (a button or an alert asked for it) always scrolls into view.
    if (first && typeof window !== "undefined" && window.location.hash.split("/").length < 3) return;
    ref.current?.scrollIntoView({ block: "start" });
  }, [flat, active]);
  if (flat) return <div ref={ref} id={`rp-panel-${tabId}`} className="rp-flat-section">{children}</div>;
  return <div role="tabpanel" id={`rp-panel-${tabId}`} aria-labelledby={`rp-tab-${tabId}`} hidden={!active}>{children}</div>;
}

/* ── Overlays ────────────────────────────────────────────────────────── */

export function Dialog({ open, onClose, title, description, footer, footerStart, badge, lead, children, size, variant = "dialog", appearance }: {
  open: boolean; onClose: () => void; title: string; description?: string; footer?: ReactNode;
  /** A destructive action, alone on the far left of the footer. */ footerStart?: ReactNode; badge?: string;
  /** In place of the icon by the title, e.g. a customer's initials. */ lead?: ReactNode;
  children: ReactNode; size?: "md" | "lg"; variant?: "dialog" | "drawer"; appearance?: "light" | "dark";
}) {
  // `appearance` set = mounted outside an AppShell (owns its tokens); unset = inherits the shell's.
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useFocusTrap(ref, open, onClose);
  if (!open) return null;
  const named = markFor(title), mark = lead ? null : named;
  return (
    <div className={appearance ? "rp rp-dialog-root" : "rp-dialog-root"} data-variant={variant} data-rp-appearance={appearance} style={appearance ? { background: "transparent" } : undefined}>
      <div className="rp-dialog-scrim" onClick={onClose} aria-hidden="true" />
      <div ref={ref} className="rp-dialog" data-size={size} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <div className="rp-dialog-head" data-tint={named?.tint || "sky"}>
          {lead}{mark && <MarkChip mark={mark} size={20} />}
          <div>
            <h2 id={titleId} className="rp-dialog-title">{badge && !mark && !lead && <span className="rp-dialog-badge" aria-hidden="true">{badge}</span>}{title}</h2>
            {description && <p className="rp-card-desc">{description}</p>}
          </div>
          <IconButton label="Close dialog" onClick={onClose}><X size={18} aria-hidden /></IconButton>
        </div>
        <div className="rp-dialog-body">{children}</div>
        {(footer || footerStart) && <div className="rp-dialog-foot">{footerStart && <span className="rp-foot-start">{footerStart}</span>}{footer}</div>}
      </div>
    </div>
  );
}

export const Drawer = (p: Omit<Parameters<typeof Dialog>[0], "variant">) => <Dialog {...p} variant="drawer" />;

/** Compact confirm dialog for destructive actions. */
export function ConfirmDialog({ open, title, message, confirmLabel = "Delete", onConfirm, onCancel, appearance, safe, lead }: {
  /** In place of the icon, e.g. the cover of the book it is about. */
  lead?: ReactNode;
  /** Nothing is lost by saying yes (an email goes again, a note clears): the button is black, not red. */
  safe?: boolean;
  open: boolean; title: string; message: string; confirmLabel?: string;
  onConfirm: () => void; onCancel: () => void; appearance?: "light" | "dark";
}) {
  return (
    <Dialog open={open} onClose={onCancel} title={title} appearance={appearance} lead={lead}
      footer={<>
        <SecondaryButton data-autofocus onClick={onCancel}>Cancel</SecondaryButton>
        {safe ? <PrimaryButton onClick={onConfirm}>{confirmLabel}</PrimaryButton> : <DestructiveButton onClick={onConfirm}>{confirmLabel}</DestructiveButton>}
      </>}>
      <p className="rp-card-desc" style={{ margin: 0, fontSize: "14px" }}>{message}</p>
    </Dialog>
  );
}

/* ── Toast (uses a polite live region; auto-dismiss, optional Undo) ──── */

type ToastOpts = { actionLabel?: string; onAction?: () => void; tone?: "ok" | "warn" | "err" };
type ToastItem = { id: number; message: string } & ToastOpts;
const ToastCtx = createContext<(m: string, o?: ToastOpts) => void>(() => {});
export const useRisoToast = () => useContext(ToastCtx);

/** Milliseconds a message stays: longer with an Undo button, longest for problems (they are the ones people need to read). */
export const toastLifetime = (o?: ToastOpts) => (o?.tone === "err" || o?.tone === "warn" ? 10000 : o?.onAction ? 8000 : 4000);
const MAX_TOASTS = 4;

function ToastCard({ t, onClose }: { t: ToastItem; onClose: () => void }) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const start = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(onClose, toastLifetime(t));
  }, [onClose, t]);
  const stop = useCallback(() => { if (timer.current) clearTimeout(timer.current); timer.current = null; }, []);
  useEffect(() => { start(); return stop; }, [start, stop]);
  return (
    <div className="rp-toast" data-tone={t.tone} onMouseEnter={stop} onMouseLeave={start} onFocus={stop} onBlur={start}>
      <span className="rp-toast-text">{t.message}</span>
      {t.onAction && (
        <SecondaryButton size="sm" className="rp-toast-do"
          onClick={() => { t.onAction?.(); onClose(); }}>
          {t.actionLabel || "Undo"}
        </SecondaryButton>
      )}
      <button type="button" className="rp-toast-x" aria-label="Dismiss message" onClick={onClose}><X size={16} aria-hidden /></button>
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((message: string, o?: ToastOpts) => {
    const id = Date.now() + Math.random();
    setItems((s) => [...s, { id, message, ...o }].slice(-MAX_TOASTS));
  }, []);
  const close = useCallback((id: number) => setItems((s) => s.filter((t) => t.id !== id)), []);
  const problems = items.filter((t) => t.tone === "err");
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="rp rp-toast-stack">
        <div className="rp-toasts" aria-live="polite" role="status">
          {items.filter((t) => t.tone !== "err").map((t) => <ToastCard key={t.id} t={t} onClose={() => close(t.id)} />)}
        </div>
        {/* Problems are announced at once, in their own region */}
        <div className="rp-toasts" aria-live="assertive" role="alert">
          {problems.map((t) => <ToastCard key={t.id} t={t} onClose={() => close(t.id)} />)}
        </div>
      </div>
    </ToastCtx.Provider>
  );
}

/* ── States ──────────────────────────────────────────────────────────── */

/** What a page's short sign draws on its empty page. A sign that isn't here (waiting for figures, no change) stays quiet. */
const STATE_PICTURES: Record<string, [Art, PartTint]> = {
  "📚": ["shelf", "sky"], "📦": ["parcel", "sky"], "🚚": ["truck", "sky"], "🌍": ["globe", "sky"], "▦": ["list", "sky"],
  "🏷️": ["tag", "mint"], "🎁": ["gift", "mint"], "💳": ["card", "mint"], "%": ["receipt", "mint"], "✓": ["star", "mint"],
  "👥": ["people", "lilac"], "🏪": ["store", "lilac"], "📭": ["letter", "lilac"], "🔒": ["shield", "lilac"],
  "🔗": ["link", "sky"], "📅": ["calendar", "sky"], "⭐": ["star", "lilac"],
};

/** Nothing to show. With an `icon` it is a first page, in colour with a drawing; without one a search, a filter or a period
 *  found none, and it stays grey. `inline` is the grey one in a small card, on the left. `big` is for a whole page with nothing in it: it stands on
 *  the page itself, in place of the page's card and filters. */
export function EmptyState({ title, description, action, icon, inline, big }: { title: string; description?: string; action?: ReactNode; icon?: string; inline?: boolean; big?: boolean }) {
  const picture = !inline && icon ? STATE_PICTURES[icon] : undefined;
  if (!picture) return <NoneHere title={title} line={description} action={action} left={inline} />;
  return <FirstPage small={!big} title={title} line={description} action={action} art={picture[0]} tint={picture[1]} />;
}

/** `page` draws the search and filters above the list too, for a page that has them. */
export function LoadingState({ label = "Loading…", page }: { label?: string; page?: boolean }) {
  return <ListComing label={label} page={page} rows={page ? 5 : 3} />;
}

/** A page-shaped placeholder (title, a row of figures, a table) shown while a page opens, so the layout doesn't jump when content arrives. */
export function PageSkeleton({ label = "Opening page…" }: { label?: string }) {
  return (
    <div className="rp-page-skeleton" role="status" aria-live="polite" aria-busy="true">
      <span className="rp-sr-only">{label}</span>
      <div aria-hidden className="rp-page-skeleton-body">
        <div className="rp-skeleton rp-page-skeleton-title" />
        <div className="rp-page-skeleton-figures">
          {[0, 1, 2, 3].map((i) => <div key={i} className="rp-skeleton rp-page-skeleton-figure" />)}
        </div>
        <div className="rp-page-skeleton-table">
          {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="rp-skeleton rp-page-skeleton-row" />)}
        </div>
      </div>
    </div>
  );
}

/** It could not be fetched. A short `description` with no title is the title. `retryLabel` renames the button; `action` adds a second
 *  one beside it (e.g. a way out of a full-screen view). */
export function ErrorState({ title, description, onRetry, retryLabel = "Try again", action }: { title?: string; description?: string; onRetry?: () => void; retryLabel?: string; action?: ReactNode }) {
  const short = !title && !!description && description.length < 60;
  const retry = onRetry && <PrimaryButton onClick={onRetry}>{retryLabel}</PrimaryButton>;
  return (
    <FirstPage small alert tint="apricot" art="apart" title={title || (short ? description.replace(/\.$/, "") : "Something went wrong")}
      line={(!short && description) || (onRetry && "Nothing is lost. Check the connection, then try again.") || undefined} action={(retry || action) && <>{retry}{action}</>} />
  );
}

/** True for Ctrl+S / ⌘S pressed on its own (no Shift or Alt). */
export function isSaveShortcut(e: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">) {
  return (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "s";
}

/** Save bars on screen, oldest first; Ctrl/⌘+S goes to the first one the owner can actually see. */
const saveBars: Array<{ el: HTMLElement | null; save: () => void }> = [];
let saveListening = false;
function onSaveKey(e: KeyboardEvent) {
  if (e.defaultPrevented || !isSaveShortcut(e)) return;
  const bar = saveBars.find((b) => b.el && b.el.getClientRects().length > 0);
  if (!bar) return;
  // A dialog that does not hold the bar owns the keyboard (its own form, its own Save).
  const modal = document.querySelector('[aria-modal="true"]');
  if (modal && !modal.contains(bar.el)) return;
  e.preventDefault(); // never open the browser's "Save page" box over unsaved settings
  bar.save();
}

export function SaveBar({ dirty, saving, onSave, onDiscard, message }: {
  dirty: boolean; saving?: boolean; onSave: () => void; onDiscard: () => void; message?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const latest = useRef({ saving, onSave });
  latest.current = { saving, onSave };
  useEffect(() => {
    if (!dirty) return;
    const entry = { el: ref.current, save: () => { if (!latest.current.saving) latest.current.onSave(); } };
    saveBars.push(entry);
    if (!saveListening) { document.addEventListener("keydown", onSaveKey); saveListening = true; }
    return () => {
      saveBars.splice(saveBars.indexOf(entry), 1);
      if (!saveBars.length) { document.removeEventListener("keydown", onSaveKey); saveListening = false; }
    };
  }, [dirty]);
  if (!dirty) return null;
  const mac = typeof navigator !== "undefined" && /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent || "");
  return (
    <div className="rp-savebar" role="region" aria-label="Unsaved changes" ref={ref}>
      <span role="status">{message || "You have unsaved changes."}</span>
      <span style={{ display: "flex", gap: 8 }}>
        <SecondaryButton onClick={onDiscard} disabled={saving}>Discard</SecondaryButton>
        <PrimaryButton onClick={onSave} disabled={saving} aria-keyshortcuts="Control+S Meta+S" title={`Save changes (${mac ? "⌘S" : "Ctrl+S"})`}>
          {saving ? "Saving…" : "Save changes"}
        </PrimaryButton>
      </span>
    </div>
  );
}


/* ── SectionHead, TabBar, SyncChip ───────────────────────────────────── */

export function SectionHead({ kicker, title, subcopy, actions, tone }: {
  kicker?: string; title: string; subcopy?: string; actions?: ReactNode; tone?: "muted" | "danger";
}) {
  return (
    <div className="rp-sec-head" data-tone={tone}>
      <div>
        {kicker && <div className="rp-kicker">{kicker}</div>}
        <h2 className="rp-sec-title">{title}</h2>
        {subcopy && <p className="rp-page-desc" style={{ marginTop: 6 }}>{subcopy}</p>}
      </div>
      {actions && <div className="rp-page-actions">{actions}</div>}
    </div>
  );
}

export function TabBar<T extends string>({ tabs, value, onChange, label }: {
  tabs: Array<{ id: T; label: string }>; value: T; onChange: (id: T) => void; label: string;
}) {
  return (
    <div className="rp-tab-bar" role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <button key={t.id} type="button" role="tab" className="rp-tab-btn" aria-selected={value === t.id}
          onClick={() => onChange(t.id)}>{t.label}</button>
      ))}
    </div>
  );
}

export function useOnline() {
  const [online, setOnline] = useState(typeof navigator === "undefined" ? true : navigator.onLine);
  useEffect(() => {
    const up = () => setOnline(true), down = () => setOnline(false);
    window.addEventListener("online", up); window.addEventListener("offline", down);
    return () => { window.removeEventListener("online", up); window.removeEventListener("offline", down); };
  }, []);
  return online;
}

/** Shown only when there is something the user could not otherwise know. */
export function SyncChip({ state, onRetry, lastSync }: { state: "offline" | "failed" | "pending" | null; onRetry?: () => void; lastSync?: string }) {
  if (!state) return null;
  const copy = {
    offline: ["⚠", "You're offline", "Changes you make now aren't lost — we keep them on this device and retry when you're back online."],
    failed: ["✕", "Some changes didn't upload", "Nothing is lost — they're saved on this device and we keep retrying."],
    pending: ["↑", "Uploading changes", "Your latest changes are on their way to the cloud."],
  }[state];
  return (
    <div className="rp-sync-chip" data-state={state} role="status" aria-live="polite">
      <span className="rp-sync-ico" aria-hidden="true">{copy[0]}</span>
      <div>
        <div className="rp-sync-title">{copy[1]}</div>
        <div className="rp-sync-detail">{copy[2]}</div>
        {lastSync && <div className="rp-sync-meta">Last upload {lastSync}</div>}
      </div>
      {state === "failed" && onRetry && <PrimaryButton size="lg" onClick={onRetry}>Try again now</PrimaryButton>}
    </div>
  );
}

/* ── ActionMenu: keyboard-accessible overflow menu ───────────────────── */

export type MenuAction = { label: string; onSelect: () => void; tone?: "danger"; icon?: ReactNode };

export function ActionMenu({ label, actions }: { label: string; actions: MenuAction[] }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    // Opens towards the left; a button near the left edge (a phone) opens it to the right instead, so it is never cut off.
    const menu = wrap.current?.querySelector<HTMLElement>('[role="menu"]');
    if (menu && menu.getBoundingClientRect().left < 8) { menu.style.right = "auto"; menu.style.left = "0"; }
    // A list that scrolls sideways cuts off whatever reaches past its edge, so there the menu opens above the page, beside its button.
    const list = menu?.closest(".rp-table-wrap");
    const lifted = !!menu?.showPopover && !!list && menu.getBoundingClientRect().bottom > list.getBoundingClientRect().bottom;
    const place = () => {
      if (!menu || !btn.current) return;
      const at = btn.current.getBoundingClientRect(), { offsetHeight: height, offsetWidth: width } = menu;
      const below = at.bottom + 8 + height <= window.innerHeight;
      Object.assign(menu.style, { top: `${below ? at.bottom + 8 : Math.max(8, at.top - 8 - height)}px`, left: `${Math.max(8, at.right - width)}px` });
    };
    if (lifted) {
      menu.popover = "manual";
      Object.assign(menu.style, { position: "fixed", margin: "0", inset: "auto" });
      menu.showPopover();
      place();
      window.addEventListener("scroll", place, { capture: true, passive: true });
      window.addEventListener("resize", place);
    }
    wrap.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: lifted });
    const away = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", away);
    return () => {
      document.removeEventListener("mousedown", away);
      window.removeEventListener("scroll", place, { capture: true });
      window.removeEventListener("resize", place);
    };
  }, [open]);
  const onKey = (e: React.KeyboardEvent) => {
    const items = Array.from(wrap.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') || []);
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") { setOpen(false); btn.current?.focus(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length]?.focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length]?.focus(); }
    else if (e.key === "Tab") setOpen(false);
  };
  return (
    <div className="rp-menu-wrap" ref={wrap} onKeyDown={open ? onKey : undefined}>
      <IconButton ref={btn} label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <span aria-hidden="true" style={{ fontWeight: 800, letterSpacing: 1 }}>⋯</span>
      </IconButton>
      {open && (
        <div className="rp-menu" role="menu" aria-label={label}>
          {actions.map(a => (
            <button key={a.label} type="button" role="menuitem" className="rp-menu-item" data-tone={a.tone}
              onClick={() => { setOpen(false); btn.current?.focus(); a.onSelect(); }}>
              {a.icon || menuIcon(a.label)}{a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Promise-based replacement for window.confirm: `if (!(await ask({...}))) return;` then render `node`. */
export function useConfirm() {
  const [state, setState] = useState<null | { title: string; message: string; confirmLabel?: string; safe?: boolean; resolve: (v: boolean) => void }>(null);
  // The question on screen. A new ask() answers the one it replaces with "no", so an earlier await never hangs.
  const pending = useRef<((v: boolean) => void) | null>(null);
  const ask = useCallback((opts: { title: string; message: string; confirmLabel?: string; /** Sends or opens something, and deletes nothing: the button isn't red. */ safe?: boolean }) =>
    new Promise<boolean>((resolve) => {
      pending.current?.(false);
      pending.current = resolve;
      setState({ ...opts, resolve });
    }), []);
  const done = (v: boolean) => {
    const resolve = pending.current || state?.resolve;
    pending.current = null;
    resolve?.(v);
    setState(null);
  };
  const node = (
    <ConfirmDialog open={!!state} title={state?.title || ""} message={state?.message || ""} confirmLabel={state?.confirmLabel} safe={state?.safe}
      onConfirm={() => done(true)} onCancel={() => done(false)} />
  );
  return [ask, node] as const;
}

/* ── usePrompt: Riso replacement for window.prompt (returns string | null) ── */
export function usePrompt() {
  const [state, setState] = useState<null | { title: string; label: string; value: string; confirmLabel?: string; resolve: (v: string | null) => void }>(null);
  const ask = useCallback((opts: { title: string; label: string; defaultValue?: string; confirmLabel?: string }) =>
    new Promise<string | null>((resolve) => setState({ title: opts.title, label: opts.label, value: opts.defaultValue || "", confirmLabel: opts.confirmLabel, resolve })), []);
  const done = (v: string | null) => { state?.resolve(v); setState(null); };
  const node = (
    <Dialog open={!!state} onClose={() => done(null)} title={state?.title || ""}
      footer={<>
        <SecondaryButton onClick={() => done(null)}>Cancel</SecondaryButton>
        <PrimaryButton onClick={() => done(state?.value ?? "")}>{state?.confirmLabel || "Save"}</PrimaryButton>
      </>}>
      <div className="rp-field">
        <label className="rp-label" htmlFor="rp-prompt-input">{state?.label}</label>
        <input id="rp-prompt-input" className="rp-input" data-autofocus value={state?.value || ""}
          onChange={(e) => setState((s) => (s ? { ...s, value: e.target.value } : s))}
          onKeyDown={(e) => { if (e.key === "Enter") done(state?.value ?? ""); }} />
      </div>
    </Dialog>
  );
  return [ask, node] as const;
}
