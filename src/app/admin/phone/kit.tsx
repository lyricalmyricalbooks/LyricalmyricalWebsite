// The phone app's parts. Every screen is made of these, so they all move, press and read the same way (README.md).
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { Ic, type IconName } from "./icons";
import type { LinkPage } from "../../../shared/linkPage";
import type { AdminAlert } from "../adminAlerts";
import type { Nav } from "./nav";

export type ToastOpts = { bad?: boolean; label?: string; run?: () => void };
export type PhoneApp = Nav & {
  toast: (text: string, opts?: ToastOpts) => void;
  online: boolean;
  /** Dashboard's own actions: the book editor, the page editor, the shop's wall, and so on. */ admin: PhoneBridge;
};
export type PhoneBridge = {
  appearance: "light" | "dark";
  user: { name: string; email: string };
  settings: any;
  /** The shop's settings as they are stored (`null` until they are read), and the one way to save a part of them. */ saved: any; settingsFailed: boolean; loadSettings: () => void;
  saveSection: (section: string, data: any) => Promise<boolean>;
  badges: { pendingReviews: number | null; unreadMessages: number | null; openPrivacyRequests: number | null; askingShops?: number | null };
  alerts: AdminAlert[]; checkAgain: () => void;
  wallOn: boolean; checkoutPaused: boolean;
  setWall: (on: boolean) => Promise<boolean>;
  toggleTheme: () => void; signOut: () => void; openHelp: () => void; openSite: () => void;
  openStudio: () => void; editBook: (book: any, tab?: string) => void; addBook: () => void;
  refreshBadges: () => void; desktopView: () => void;
  settingsLoading: boolean; linkPageSaved: (page: LinkPage) => void;
};
export const PhoneContext = createContext<PhoneApp | null>(null);
export function usePh(): PhoneApp { const v = useContext(PhoneContext); if (!v) throw new Error("usePh outside the phone app"); return v; }

/** Joins class names, leaving out what is off. */
export const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(" ");
const buzz = (ms: number) => { try { navigator.vibrate?.(ms); } catch { /* not allowed here */ } };

/* ── Screens ───────────────────────────────────────────────────────── */

/** A page: its top, what scrolls, and its buttons at the foot. `raw` is drawn without the scrolling body. */
export function Screen({ top, children, foot, raw, cls }: { top?: ReactNode; children?: ReactNode; foot?: ReactNode; raw?: ReactNode; cls?: string }) {
  const body = useRef<HTMLDivElement>(null);
  const [moved, setMoved] = useState(false);
  const { online } = usePh();
  return (
    <div className={cx("scr", cls, moved && "s1")} data-moved={moved || undefined}>
      {top}
      {!online && <div className="offline"><Ic n="cloudoff" /><span>No signal. You can look, but changes need a connection.</span></div>}
      {raw}
      {children !== undefined && <div className="bd" ref={body} onScroll={(e) => setMoved(e.currentTarget.scrollTop > (cls?.includes("bk") ? 230 : 40))}>{children}</div>}
      {foot && <footer className="ft">{foot}</footer>}
    </div>
  );
}

/** A tab's top: its name once you scroll, the Assistant, Find, and the menu. */
export function TabTop({ title, extra }: { title: string; extra?: ReactNode }) {
  const ph = usePh();
  return (
    <header className="hd tab">
      <span className="mid" aria-hidden="true">{title}</span>
      {extra}
      <Round n="spark" label="Ask the assistant" onClick={() => ph.go("#assistant")} c="ai" />
      <Round n="search" label="Find anything" onClick={() => ph.go("#m/find")} />
      <Round n="grid" label="Everything else" onClick={() => ph.go("#m/more")} />
    </header>
  );
}
/** A page's top: Back (or Close), its name, and one more button. */
export function PageTop({ title = "", right, close, onBack }: { title?: ReactNode; right?: ReactNode; close?: boolean; onBack?: () => void }) {
  const ph = usePh();
  return (
    <header className="hd">
      <Round n={close ? "x" : "back"} label={close ? "Close" : "Back"} onClick={onBack || ph.back} />
      <span className="mid">{title}</span>
      {right || <span style={{ width: 48 }} />}
    </header>
  );
}
export const Round = ({ n, label, onClick, c, disabled }: { n: IconName; label: string; onClick?: () => void; c?: string; disabled?: boolean }) =>
  <button type="button" className={cx("rb", c)} aria-label={label} onClick={onClick} disabled={disabled}><Ic n={n} /></button>;

export const Big = ({ title, sub }: { title: ReactNode; sub?: ReactNode }) => <div className="top"><h1>{title}</h1>{sub != null && sub !== "" && <p>{sub}</p>}</div>;
export const Sec = ({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) =>
  <div className="sec"><h2>{title}</h2>{action && <button type="button" onClick={onAction}>{action}</button>}</div>;
export const Card = ({ children, cls }: { children: ReactNode; cls?: string }) => <div className={cx("card", cls)}>{children}</div>;
export const Gap = ({ big }: { big?: boolean }) => <div className={big ? "gap2" : "gap"} />;

/* ── Lists ─────────────────────────────────────────────────────────── */

export const List = ({ children, label }: { children: ReactNode; label?: string }) => <div className="list" role={label ? "group" : undefined} aria-label={label}>{children}</div>;

/** One line in a list. Tapping it does `onClick`; `icon` or `pic` starts it, `end` closes it. */
export function Row({ t, d, d2, icon, pic, end, onClick, lo, bad, wrap, next = !!onClick, href, pressed, disabled, label }: {
  t: ReactNode; d?: ReactNode; d2?: ReactNode; icon?: IconName; pic?: ReactNode; end?: ReactNode; onClick?: () => void; lo?: boolean; bad?: boolean; wrap?: boolean; next?: boolean; href?: string; pressed?: boolean; disabled?: boolean; label?: string;
}) {
  const inside = <>
    {pic}{icon && (lo ? <Ic n={icon} /> : <span className="av"><Ic n={icon} /></span>)}
    <span className="m"><span className="t">{t}</span>{d != null && d !== "" && <span className="d">{d}</span>}{d2 != null && d2 !== "" && <span className="d b6 inky">{d2}</span>}</span>
    {end != null && end !== "" && <span className="e">{end}</span>}
    {next && !bad && <Ic n="next" c="g" />}
  </>;
  const cls = cx("row", lo && "lo", bad && "bad", wrap && "wr");
  if (href) return <a className={cls} href={href} target={/^https?:/.test(href) ? "_blank" : undefined} rel="noreferrer" aria-label={label}>{inside}</a>;
  if (!onClick) return <div className={cls}>{inside}</div>;
  return <button type="button" className={cls} onClick={onClick} aria-pressed={pressed} disabled={disabled} aria-label={label}>{inside}</button>;
}

/** A row you can push aside: right for its next step, left for the other one. The same steps are on the row's own page. */
export function SwipeRow({ right, left, children }: { right?: { icon: IconName; label: string; run: () => void }; left?: { icon: IconName; label: string; run: () => void }; children: ReactNode }) {
  const [x, setX] = useState(0);
  const from = useRef<{ x: number; y: number; id: number; on: boolean } | null>(null);
  const moved = useRef(0);
  const lim = (d: number) => (d > 0 ? (right ? Math.min(d, 150) : 0) : left ? Math.max(d, -150) : 0);
  const end = (e: PointerEvent, ok: boolean) => {
    const s = from.current; from.current = null;
    if (!s?.on) return;
    const d = lim(e.clientX - s.x);
    setX(0);
    if (ok && Math.abs(d) > 96) { buzz(10); window.setTimeout(d > 0 ? right!.run : left!.run, 120); }
  };
  return (
    <div className={cx("sw", x > 0 && "r", x < 0 && "l", Math.abs(x) > 96 && "yes")}>
      {right && <span className="sr" aria-hidden="true"><Ic n={right.icon} />{right.label}</span>}
      {left && <span className="sl" aria-hidden="true">{left.label}<Ic n={left.icon} /></span>}
      <div className="sin" style={{ transform: x ? `translateX(${x}px)` : undefined, transition: from.current?.on ? "none" : "transform .2s" }}
        onPointerDown={(e) => { if (!e.button) from.current = { x: e.clientX, y: e.clientY, id: e.pointerId, on: false }; }}
        onPointerMove={(e) => {
          const s = from.current; if (!s) return;
          const d = e.clientX - s.x;
          if (!s.on) { if (Math.abs(d) < 8 || Math.abs(d) < Math.abs(e.clientY - s.y)) return; s.on = true; try { e.currentTarget.setPointerCapture(s.id); } catch { /* gone already */ } }
          moved.current = Date.now(); setX(lim(d));
        }}
        onPointerUp={(e) => end(e, true)} onPointerCancel={(e) => end(e, false)}
        onClickCapture={(e) => { if (Date.now() - moved.current < 250) { e.preventDefault(); e.stopPropagation(); } }}>
        {children}
      </div>
    </div>
  );
}

/** A book's photo, or its name on a plain cover when it has none. */
export function Pic({ src, name, c, eager }: { src?: string; name?: string; c?: string; eager?: boolean }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [src]);
  if (!src || broken) return <span className={cx("blank", c)} aria-hidden="true">{c?.includes("th") || c?.includes("cv") ? (name || "").slice(0, 1) : name}</span>;
  return <img className={c} src={src} alt="" loading={eager ? undefined : "lazy"} decoding="async" draggable={false} onError={() => setBroken(true)} />;
}
export const initials = (name: string) => (name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
export const Who = ({ name }: { name: string }) => <span className="av" aria-hidden="true">{initials(name)}</span>;
export const Pill = ({ children, tone }: { children: ReactNode; tone?: "a" | "m" }) => <span className={cx("pill", tone)}>{children}</span>;

/** A short note in the page: plain, warm (needs you) or good. */
export const Say = ({ children, tone, icon = "help" }: { children: ReactNode; tone?: "hot" | "ok"; icon?: IconName }) => <div className={cx("note2", tone)} role={tone === "hot" ? "note" : undefined}><Ic n={icon} /><span className="m">{children}</span></div>;
export const Clear = ({ title, sub }: { title: string; sub?: string }) => <div className="clear"><span className="tick"><Ic n="check" /></span><div><h2>{title}</h2>{sub && <p className="sm">{sub}</p>}</div></div>;
/** While a page's figures are on their way. */
export const Waiting = ({ label = "Loading" }: { label?: string }) => <div className="wait" role="status" aria-label={label}><i /><i /><i /></div>;
export const Failed = ({ what, retry }: { what: string; retry: () => void }) => <div className="card"><h2>{what} didn't load</h2><p className="sm" style={{ margin: "6px 0 14px" }}>Check your connection, then try again.</p><Btn k full onClick={retry}>Try again</Btn></div>;

/** Two to four numbers. One that is pressed does something; `on` marks the one a chart is showing. */
export const Nums = ({ items }: { items: Array<[value: ReactNode, label: string, onClick?: () => void, on?: boolean]> }) => (
  <div className="nums" style={{ "--cols": Math.min(3, items.length), "--n": Math.max(5, ...items.map(([v]) => (typeof v === "string" || typeof v === "number" ? String(v).length : 0))) } as CSSProperties}>{items.map(([v, l, run, on]) => run
    ? <button type="button" key={l} onClick={run} aria-pressed={on}><b>{v}</b><span>{l}</span></button>
    : <div key={l}><b>{v}</b><span>{l}</span></div>)}</div>
);
export const KV = ({ rows, total }: { rows: Array<[string, ReactNode]>; total?: [string, ReactNode] }) => (
  <div className="kv">{rows.map(([k, v]) => <div key={k}><span>{k}</span><b>{v}</b></div>)}{total && <div className="tt"><span>{total[0]}</span><b>{total[1]}</b></div>}</div>
);
/** What happened, newest first. */
export const Story = ({ items }: { items: Array<{ t: string; d: string }> }) => <div className="card story">{items.map((i, n) => <div key={`${i.t}${i.d}${n}`}><span className={cx("dot", n ? "ok" : "first")} /><span className="b6">{i.t}</span><span className="sm">{i.d}</span></div>)}</div>;

/* ── Choices and buttons ───────────────────────────────────────────── */

export function Seg<T extends string>({ value, items, onChange, label }: { value: T; items: Array<[id: T, label: string, n?: number | null]>; onChange: (v: T) => void; label: string }) {
  // A long row scrolls sideways: the chosen one is brought into it.
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => { const box = row.current, on = box?.querySelector<HTMLElement>("[aria-pressed=true]"); if (box && on && box.scrollWidth > box.clientWidth) box.scrollLeft += on.getBoundingClientRect().left - box.getBoundingClientRect().left - (box.clientWidth - on.offsetWidth) / 2; }, [value]);
  return <div className="seg" ref={row} role="group" aria-label={label}>{items.map(([id, t, n]) => <button type="button" key={id} aria-pressed={id === value} onClick={() => onChange(id)}>{t}{n != null && n > 0 && <i>{n}</i>}</button>)}</div>;
}
export function Chips<T extends string>({ value, items, onChange, label }: { value?: T; items: Array<[id: T, label: string, n?: number | null]>; onChange: (v: T) => void; label: string }) {
  return <div className="chips" role="group" aria-label={label}>{items.map(([id, t, n]) => <button type="button" key={id} aria-pressed={value === undefined ? undefined : id === value} onClick={() => onChange(id)}>{t}{n != null && n > 0 && <i>{n}</i>}</button>)}</div>;
}
export function Btn({ children, k, i, w, s, full, over, soft, danger, icon, onClick, disabled, busy, type = "button" }: {
  children: ReactNode; /** black */ k?: boolean; /** grey */ i?: boolean; /** takes the width left */ w?: boolean; /** small */ s?: boolean; full?: boolean; /** black on a colour */ over?: boolean; soft?: boolean; danger?: boolean;
  icon?: IconName; onClick?: () => void; disabled?: boolean; busy?: boolean; type?: "button" | "submit";
}) {
  return <button type={type} className={cx("b", k && "k", i && "i", w && "w", s && "s", full && "full", over && "over", soft && "on2", danger && "danger", busy && "busy")} onClick={onClick} disabled={disabled || busy} aria-busy={busy || undefined}>{icon && <Ic n={icon} />}{children}</button>;
}
export const LinkBtn = ({ children, href, k, w, full, icon }: { children: ReactNode; href: string; k?: boolean; w?: boolean; full?: boolean; icon?: IconName }) =>
  <a className={cx("b", k && "k", w && "w", full && "full")} href={href} target={/^https?:/.test(href) ? "_blank" : undefined} rel="noreferrer">{icon && <Ic n={icon} />}{children}</a>;
/** A big line to tick or choose. */
export const Pick = ({ on, t, d, end, onClick, warm, disabled }: { on: boolean; t: ReactNode; d?: ReactNode; end?: ReactNode; onClick: () => void; warm?: boolean; disabled?: boolean }) => (
  <button type="button" className={cx("pick", warm && "warm")} aria-pressed={on} onClick={() => { buzz(6); onClick(); }} disabled={disabled}>
    <span className="box"><Ic n="check" /></span><span className="m"><span className="b6 blk">{t}</span>{d && <span className="sm">{d}</span>}</span>{end && <span className="b6 num">{end}</span>}
  </button>
);
export const Toggle = ({ t, d, on, onChange, busy }: { t: string; d?: string; on: boolean; onChange: (v: boolean) => void; busy?: boolean }) => (
  <button type="button" className={cx("row lo", d && "wr")} role="switch" aria-checked={on} onClick={() => onChange(!on)} disabled={busy} aria-busy={busy || undefined}><span className="m"><span className="t">{t}</span>{d && <span className="d">{d}</span>}</span><span className={cx("tg", on && "on")} /></button>
);
export const FindBox = ({ value, onChange, label, auto }: { value: string; onChange: (v: string) => void; label: string; auto?: boolean }) => {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (auto) ref.current?.focus({ preventScroll: true }); }, [auto]);
  return <div className="tools"><label className="find"><Ic n="search" /><span className="vh">{label}</span><input ref={ref} type="search" enterKeyHint="search" autoComplete="off" autoCapitalize="none" placeholder={label} value={value} onChange={(e) => onChange(e.target.value)} /></label></div>;
};

/** Slide it across to pay. Enter or Space on the knob does the same, for a keyboard or a screen reader. */
export function SlideToPay({ label, onDone, busy }: { label: string; onDone: () => void; busy?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [x, setX] = useState(0);
  const from = useRef<number | null>(null);
  const max = () => Math.max(1, (box.current?.clientWidth || 300) - 68);
  useEffect(() => { if (!busy) setX(0); }, [busy]);
  const end = (e: PointerEvent, ok: boolean) => {
    if (from.current == null) return;
    const d = e.clientX - from.current; from.current = null;
    if (ok && d > max() * 0.8) { setX(max()); buzz(20); onDone(); } else setX(0);
  };
  return (
    <div className={cx("slide", busy && "busy")} ref={box}>
      <span style={{ opacity: 1 - x / max() }}>{busy ? "Paying" : `Slide to ${label}`}</span>
      <button type="button" className="kn" aria-label={`${label[0].toUpperCase()}${label.slice(1)}`} disabled={busy} style={{ transform: x ? `translateX(${x}px)` : undefined, transition: from.current == null ? "transform .2s" : "none" }}
        onPointerDown={(e) => { from.current = e.clientX; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* old phone */ } }}
        onPointerMove={(e) => { if (from.current != null) setX(Math.max(0, Math.min(max(), e.clientX - from.current))); }}
        onPointerUp={(e) => end(e, true)} onPointerCancel={(e) => end(e, false)}
        onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); onDone(); } }}><Ic n="next" /></button>
    </div>
  );
}

/* ── Sheets ────────────────────────────────────────────────────────── */

/** What goes in a sheet: the part that scrolls, and its buttons. */
export const InSheet = ({ children, foot }: { children?: ReactNode; foot?: ReactNode }) => <><div className="in">{children}</div>{foot && <div className="ft">{foot}</div>}</>;

export function SheetHost() {
  const ph = usePh();
  const { sheet } = ph;
  const box = useRef<HTMLDivElement>(null);
  const was = useRef<HTMLElement | null>(null);
  const [pull, setPull] = useState(0);
  const from = useRef<number | null>(null);
  const open = !!sheet;
  useLayoutEffect(() => {
    if (open) { was.current = document.activeElement as HTMLElement | null; box.current?.querySelector<HTMLElement>("[data-first], .rb")?.focus({ preventScroll: true }); }
    else { setPull(0); was.current?.focus?.({ preventScroll: true }); was.current = null; }
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); ph.closeSheet(); } };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [open, ph.closeSheet]);
  // The last sheet's words stay while it slides away.
  const last = useRef(sheet); if (sheet) last.current = sheet;
  const s = sheet || last.current;
  const style: CSSProperties = pull ? { transform: `translateY(${pull}px)`, transition: "none" } : {};
  return <>
    <div className="scrim" onClick={() => ph.closeSheet()} aria-hidden="true" />
    <div className="sheet" ref={box} role="dialog" aria-modal="true" aria-label={s?.title} style={style} inert={!open}>
      {s && <>
        <div className="gr" onPointerDown={(e) => { if (!(e.target as HTMLElement).closest("button")) { from.current = e.clientY; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* old phone */ } } }}
          onPointerMove={(e) => { if (from.current != null) setPull(Math.max(0, e.clientY - from.current)); }}
          onPointerUp={(e) => { const d = from.current == null ? 0 : e.clientY - from.current; from.current = null; setPull(0); if (d > 80) ph.closeSheet(); }} onPointerCancel={() => { from.current = null; setPull(0); }}>
          <div><h2>{s.title}</h2><Round n="x" label="Close" onClick={() => ph.closeSheet()} /></div>
        </div>
        {open && s.node}
      </>}
    </div>
  </>;
}

/** "Are you sure?" with the button named for what it does. `run` may take a while; the sheet stays until it is done. */
export function Sure({ text, yes, no = "Keep it", danger, run }: { text: ReactNode; yes: string; no?: string; danger?: boolean; run: () => Promise<unknown> | unknown }) {
  const ph = usePh();
  const [busy, setBusy] = useState(false);
  const press = async () => { setBusy(true); try { await run(); } finally { setBusy(false); } };
  return <InSheet foot={<><Btn i w onClick={() => ph.closeSheet()} disabled={busy}>{no}</Btn><Btn k={!danger} danger={danger} w busy={busy} onClick={() => { void press(); }}>{yes}</Btn></>}><p>{text}</p></InSheet>;
}

export type Field =
  | { id: string; label: string; kind?: "text" | "long" | "number" | "money" | "date" | "email" | "url" | "tel"; hint?: string; placeholder?: string; required?: boolean; max?: number; rows?: number }
  | { id: string; label: string; kind: "pick"; options: Array<[value: string, label: string]>; hint?: string; required?: boolean }
  | { id: string; label: string; kind: "switch"; hint?: string };
export type Values = Record<string, string>;
/** A form's fields, in a sheet or on a page. A switch is "1" or "". `wrong`: what to say under a field. */
export function Fields({ fields, v, set, first, wrong = {} }: { fields: Array<Field | false | null | undefined>; v: Values; set: (id: string, value: string) => void; first?: boolean; wrong?: Record<string, string | undefined> }) {
  return <>{fields.filter((f): f is Field => !!f).map((f, n) => f.kind === "switch"
    ? <Toggle key={f.id} t={f.label} d={f.hint} on={v[f.id] === "1"} onChange={(on) => set(f.id, on ? "1" : "")} />
    : <label className="fld" key={f.id}><span>{f.label}</span>
      {f.kind === "long" ? <textarea data-first={first && !n ? "" : undefined} rows={f.rows || 5} maxLength={f.max} value={v[f.id]} placeholder={f.placeholder} onChange={(e) => set(f.id, e.target.value)} />
        : f.kind === "pick" ? <select value={v[f.id]} onChange={(e) => set(f.id, e.target.value)}>{f.options.map(([o, l]) => <option key={o} value={o}>{l}</option>)}</select>
        : <input data-first={first && !n ? "" : undefined} type={f.kind === "number" || f.kind === "money" ? "text" : f.kind || "text"} inputMode={f.kind === "number" ? "numeric" : f.kind === "money" ? "decimal" : undefined} maxLength={f.max} autoComplete="off" placeholder={"placeholder" in f ? f.placeholder : undefined} value={v[f.id]} onChange={(e) => set(f.id, e.target.value)} />}
      {wrong[f.id] ? <small className="bad b6" role="alert">{wrong[f.id]}</small> : f.hint && <small>{f.hint}</small>}</label>)}</>;
}
/** A short form in a sheet. `save` returns a message to keep it open, or nothing when it is done. */
export function Form({ fields, start = {}, save, button = "Save", note, danger }: { fields: Field[]; start?: Values; save: (v: Values) => Promise<string | void> | string | void; button?: string; note?: ReactNode; danger?: boolean }) {
  const [v, setV] = useState<Values>(() => Object.fromEntries(fields.map((f) => [f.id, start[f.id] ?? (f.kind === "pick" ? f.options[0]?.[0] ?? "" : "")])));
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const change = (id: string, value: string) => { setProblem(""); setV((p) => ({ ...p, [id]: value })); };
  const press = async () => {
    const missing = fields.find((f) => "required" in f && f.required && !v[f.id].trim());
    if (missing) { setProblem(`${missing.label} is empty.`); return; }
    setBusy(true);
    try { const wrong = await save(v); if (wrong) setProblem(wrong); } catch (e: any) { setProblem(e?.message || "That didn't save. Try again."); } finally { setBusy(false); }
  };
  return (
    <InSheet foot={<Btn k={!danger} danger={danger} full busy={busy} onClick={() => { void press(); }}>{button}</Btn>}>
      {note && <p className="sm" style={{ margin: "0 4px 12px" }}>{note}</p>}
      <Fields fields={fields} v={v} set={change} first />
      {problem && <p className="bad b6" role="alert">{problem}</p>}
    </InSheet>
  );
}

/** A number typed on big keys (a price, a weight, a count). */
export function Keypad({ start = "", before = "", after = "", sub, button, dot, max = 6, save }: { start?: string; before?: string; after?: string; sub?: string; button: string; dot?: boolean; max?: number; save: (n: number) => Promise<string | void> | string | void }) {
  const [v, setV] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const shown = v || start || "0";
  const key = (k: string) => { setProblem(""); setV((was) => typed(was, k, max)); };
  const press = async () => { setBusy(true); try { const wrong = await save(Number(shown)); if (wrong) setProblem(wrong); } catch (e: any) { setProblem(e?.message || "That didn't save. Try again."); } finally { setBusy(false); } };
  return (
    <InSheet foot={<Btn k full busy={busy} onClick={() => { void press(); }}>{button}</Btn>}>
      <div className="enter"><div className="v m" aria-live="polite">{before}{shown}{after && <small>{after}</small>}</div>{problem ? <p className="bad b6" role="alert">{problem}</p> : sub && <p className="sm">{sub}</p>}</div>
      <div className="keys">{["1", "2", "3", "4", "5", "6", "7", "8", "9", dot ? "." : "", "0", "x"].map((k, n) => k === "" ? <span key={n} className="nokey" /> : <button type="button" key={n} aria-label={k === "x" ? "Erase" : undefined} onClick={() => key(k)}>{k === "x" ? <Ic n="erase" /> : k}</button>)}</div>
    </InSheet>
  );
}
/** What a key does to the number typed so far: two places after the dot at most. */
export function typed(was: string, k: string, max = 6): string {
  if (k === "x") return was.slice(0, -1);
  if (k === ".") return was.includes(".") ? was : `${was || "0"}.`;
  if (was.replace(".", "").length >= max || /\.\d\d$/.test(was)) return was;
  return (was === "0" ? "" : was) + k;
}
