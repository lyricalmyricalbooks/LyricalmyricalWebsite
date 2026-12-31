// Plan changes (from Colophon's designer, 31 December 2026): a calendar of planned looks, with a picture of any day. It lies
// over the page being designed on the new screen; the old one keeps the Schedule publishing window (StudioSchedule.tsx). A plan
// is an admin-only `themeSchedule` document the server puts live within 15 minutes of its time (functions/themeSchedule.js);
// times are Toronto's.
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ArrowLeft, CalendarPlus, ChevronLeft, ChevronRight, X } from "lucide-react";
import { PrimaryButton, SecondaryButton, StatusBadge } from "../riso/components";
import { useFocusTrap } from "../../lib/useFocusTrap";
import { SHOP_TZ } from "../../features/site/shopTime";
import { friendlyError } from "./friendlyError";
import type { Snap } from "./pageCamera";
import { PagePicture } from "./PagePicture";
import { addDays, addMonths, barsOf, dayOf, instantOf, partChanges, shownAt, weeksOf, type PartChange, type Shown } from "./planCalendar";
import type { SavedTheme } from "./savedThemes";
import { designSize } from "./studioChecks";
import { formatToronto, isoToTorontoLocal, NOTE_WORDS, scheduleProblems, schedulerHealth, STATUS_WORDS, torontoLocalToIso, type ScheduleEntry, type ScheduleKind } from "./themeSchedule";

export type ScheduleApi = {
  list: () => Promise<ScheduleEntry[]>;
  add: (entry: { kind: ScheduleKind; name: string; startAt: string; endAt?: string | null; design: any }) => Promise<unknown>;
  change: (id: string, to: { name?: string; startAt?: string; endAt?: string | null }) => Promise<void>;
  cancel: (id: string) => Promise<void>;
  endNow: (id: string) => Promise<void>;
  status: () => Promise<{ lastRunAt?: string } | null>;
  /** When what shoppers see now was published. */
  publishedAt: () => Promise<string | null>;
  /** A planned look's own design, and the one it gives way to. */
  design: (id: string) => Promise<{ design: any; back: any }>;
};
/** The page being designed, drawn as a design shows it at a moment. */
export type DesignPicture = (design: any, at: number | undefined, wanted: () => boolean) => Promise<Snap | null>;
export type PlanProps = {
onClose: () => void;
  draft: any; live: any; savedThemes: SavedTheme[];
  /** Straight to a new plan with this saved look, or the draft (""). */
  startWith?: string;
  /** The moment the calendar opens on; now without it. */
  firstDay?: number;
  api: ScheduleApi;
  picture: DesignPicture;
  /** Shows a design as it is on a date in the page itself, to click around in. */
  onLookAround: (design: any, words: string, at: number) => void;
  /** What a part is called: "Newsletter". */
  partName: (type: string) => string;
  /** Where a part is: "Home page", "Footer". */
  placeOf: (surface: PartChange["surface"]) => string;
  askConfirm: (opts: { title: string; message: string; confirmLabel?: string }) => Promise<boolean>;
  say: (kind: "ok" | "err", text: string) => void;
};

const denied = (err: any) => err?.code === "permission-denied" || /insufficient permissions/i.test(String(err?.message || err));
const words = (day: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", ...options }).format(new Date(`${day}T12:00Z`));
const longDay = (day: string) => words(day, { weekday: "long", month: "long", day: "numeric" });
const clock = (at: number) => new Intl.DateTimeFormat("en-CA", { timeZone: SHOP_TZ, hour: "numeric", minute: "2-digit" }).format(new Date(at));
const TONES = ["mint", "sky", "apricot", "lilac"];
/** A sentence that may end in "a.m.". */
const sentence = (text: string) => text.endsWith(".") ? text : `${text}.`;
const nowTime = () => isoToTorontoLocal(new Date().toISOString()).slice(11, 16);
const nextQuarter = () => isoToTorontoLocal(new Date(Math.ceil((Date.now() + 3_600_000) / 900_000) * 900_000).toISOString());

/** A design's page as a still picture, taken again when the design or the moment changes. */
function DesignShot({ load, of, picture, at, label }: { load: () => Promise<any>; /** What it is a picture of; a new value takes a new one. */ of: string; picture: DesignPicture; at?: number; label: string }) {
  const [snap, setSnap] = useState<Snap | null | undefined>(undefined);
  const latest = useRef({ load, picture }); latest.current = { load, picture };
  useEffect(() => {
    let open = true;
    setSnap(undefined);
    const timer = window.setTimeout(() => {
      void latest.current.load().then(design => (open && design ? latest.current.picture(design, at, () => open) : null)).catch(() => null).then(s => { if (open) setSnap(s); });
    }, 150);
    return () => { open = false; window.clearTimeout(timer); };
  }, [of, at]);
  return <div className="studio-plan-shot" role="img" aria-label={label} data-plan-shot data-waiting={snap === undefined || undefined} data-drawn={!!snap || undefined}>
    {snap ? <PagePicture snap={snap} /> : snap === null ? <p>This page couldn’t be pictured just now.</p> : <span className="studio-shot-status">Drawing…</span>}
  </div>;
}

type Form = { id: string | null; started: boolean; source: string; start: string; ends: boolean; end: string; name: string };

export function StudioPlan(p: PlanProps) {
  const root = useRef<HTMLElement>(null);
  useFocusTrap(root, true, p.onClose);
  return <section ref={root} role="dialog" aria-modal="true" className="studio-all-pages studio-plan" aria-label="Plan changes" data-studio-plan onKeyDown={e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); p.onClose(); } }}>
    <header className="studio-all-pages-head">
      <div className="studio-all-pages-title"><h2>Plan changes</h2><p>Choose a day to see your website on it.</p></div>
      <button type="button" className="studio-plan-close" aria-label="Close" title="Close" onClick={p.onClose}><X size={20} aria-hidden="true" /></button>
    </header>
    <Calendar {...p} />
  </section>;
}

function Calendar(p: PlanProps) {
  const today = dayOf(Date.now()), first = p.firstDay ? dayOf(p.firstDay) : today;
  const [entries, setEntries] = useState<ScheduleEntry[] | null>(null);
  const [publishedAt, setPublishedAt] = useState<string | null>(null);
  const [lastRunAt, setLastRunAt] = useState<string | null>(null);
  const [trouble, setTrouble] = useState<"off" | "failed" | null>(null);
  const [month, setMonth] = useState(first.slice(0, 7));
  const [day, setDay] = useState(first);
  const [time, setTime] = useState(p.firstDay ? isoToTorontoLocal(new Date(p.firstDay).toISOString()).slice(11, 16) : nowTime());
  const [range, setRange] = useState<[string, string] | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const side = useRef<HTMLElement>(null), opened = useRef(Date.now()), designs = useRef(new Map<string, Promise<{ design: any; back: any }>>());

  const load = useCallback(async () => {
    try {
      const [list, status, live] = await Promise.all([p.api.list(), p.api.status().catch(() => null), p.api.publishedAt().catch(() => null)]);
      setPublishedAt(live); setEntries(list); setLastRunAt(status?.lastRunAt || null); setTrouble(null);
    } catch (err) { setEntries([]); setTrouble(denied(err) ? "off" : "failed"); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // On a phone the picture is under the calendar.
  const show = () => window.setTimeout(() => side.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" }), 0);
  const plan = (from?: string, to?: string, source = "draft") => {
    const start = from && from > today ? `${from}T09:00` : nextQuarter();
    setForm({ id: null, started: false, source, start, ends: !!to && to > start.slice(0, 10), end: `${to && to > start.slice(0, 10) ? to : addDays(start.slice(0, 10), 7)}T23:59`, name: "" });
    show();
  };
  useEffect(() => {
    void load();
    if (p.startWith !== undefined) plan(undefined, undefined, p.startWith ? `theme:${p.startWith}` : "draft");
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const all = entries || [], changes = partChanges(p.live);
  const tones = new Map(all.filter(e => e.status !== "cancelled" && e.status !== "skipped").sort((a, b) => a.startAt.localeCompare(b.startAt)).map((e, i) => [e.id, TONES[i % TONES.length]]));
  const running = all.find(e => e.status === "live" && e.kind === "campaign");
  const at = Math.max(instantOf(day, time), opened.current), shown = shownAt(all, at, undefined, publishedAt);
  const designOf = async (s: Shown) => {
    if (s.look === "live") return p.live;
    if (!designs.current.has(s.entry.id)) designs.current.set(s.entry.id, p.api.design(s.entry.id));
    const found = await designs.current.get(s.entry.id)!;
    return s.look === "entry" ? found.design : found.back;
  };
  const nameOf = (s: Shown) => s.look === "live" ? running?.name || "your website as it is now" : s.look === "entry" ? s.entry.name : `your website from before “${s.entry.name}”`;
  const pick = (next: string) => { setDay(next); if (next === today || day === today) setTime(next === today ? nowTime() : "12:00"); setForm(null); if (next.slice(0, 7) !== month) setMonth(next.slice(0, 7)); show(); };

  // Drag across days to plan a look for them; a press on one day shows it.
  const grab = (e: ReactPointerEvent, from: string) => {
    if (e.button !== 0 || e.pointerType === "touch") return;
    let to = from;
    const over = (ev: PointerEvent) => {
      const found = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<HTMLElement>("[data-plan-day]")?.dataset.planDay;
      if (found && found !== to) { to = found; setRange(from < to ? [from, to] : [to, from]); }
    };
    const stop = (ev: Event) => {
      window.removeEventListener("pointermove", over); window.removeEventListener("pointerup", stop); window.removeEventListener("pointercancel", stop);
      setRange(null);
      const [first, last] = from < to ? [from, to] : [to, from];
      if (ev.type === "pointerup" && first !== last && last >= today) { setDay(first < today ? today : first); plan(first, last); }
    };
    window.addEventListener("pointermove", over); window.addEventListener("pointerup", stop); window.addEventListener("pointercancel", stop);
  };
  const keys = (e: React.KeyboardEvent, from: string) => {
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!by) return;
    e.preventDefault();
    const next = addDays(from, by);
    pick(next);
    window.setTimeout(() => document.querySelector<HTMLElement>(`[data-plan-day="${next}"]`)?.focus(), 0);
  };

  const cancel = async (e: ScheduleEntry) => {
    if (!(await p.askConfirm({ title: `Cancel “${e.name}”?`, message: "It won't go live. Nothing on the shop changes.", confirmLabel: "Cancel this plan" }))) return;
    try { await p.api.cancel(e.id); p.say("ok", "Plan cancelled."); } catch (err: any) { p.say("err", friendlyError(err, "cancel the plan")); }
    await load();
  };
  const endNow = async (e: ScheduleEntry) => {
    if (!(await p.askConfirm({ title: `End “${e.name}” now?`, message: "The shop goes back to the look it replaced within 15 minutes.", confirmLabel: "End it now" }))) return;
    try { await p.api.endNow(e.id); p.say("ok", "It will end within 15 minutes."); await load(); }
    catch (err: any) { p.say("err", friendlyError(err, "end it")); }
  };
  const edit = (e: ScheduleEntry) => {
    setForm({ id: e.id, started: e.status === "live", source: "", start: isoToTorontoLocal(e.startAt), ends: e.kind === "campaign", end: e.endAt ? isoToTorontoLocal(e.endAt) : "", name: e.name });
    show();
  };
  const row = (e: ScheduleEntry) => <li key={e.id} className="studio-schedule-row" data-schedule-id={e.id}>
    <button type="button" className="studio-plan-row" onClick={() => pick(e.status === "live" ? today : dayOf(e.startAt))}>
      <span className="studio-schedule-title"><i data-tone={tones.get(e.id)} data-status={e.status} aria-hidden="true" /><strong>{e.name}</strong>{e.status !== "scheduled" && <StatusBadge tone={e.status === "live" ? "success" : "neutral"}>{STATUS_WORDS[e.status] || e.status}</StatusBadge>}</span>
      <small>{e.kind === "campaign" ? `${formatToronto(e.startAt)} to ${formatToronto(e.endAt)}` : `From ${formatToronto(e.startAt)}`}</small>
      {e.note && NOTE_WORDS[e.note] && <small>{NOTE_WORDS[e.note]}</small>}
    </button>
    {e.status === "scheduled" && <><SecondaryButton size="sm" onClick={() => edit(e)}>Change</SecondaryButton><SecondaryButton size="sm" onClick={() => cancel(e)}>Cancel</SecondaryButton></>}
    {e.status === "live" && e.kind === "campaign" && <><SecondaryButton size="sm" onClick={() => edit(e)}>Change</SecondaryButton><SecondaryButton size="sm" onClick={() => endNow(e)}>End now</SecondaryButton></>}
  </li>;

  if (trouble === "off") return <p className="studio-plan-empty" role="status">Plans can’t be read just now. Sign in to the admin again, then come back.</p>;
  const health = schedulerHealth(lastRunAt), weeks = weeksOf(month);
  const coming = all.filter(e => e.status === "scheduled" || e.status === "live").sort((a, b) => a.startAt.localeCompare(b.startAt));
  const past = all.filter(e => e.status !== "scheduled" && e.status !== "live").slice(0, 8);
  const onDay = changes.filter(c => dayOf(c.at) === day);
  const passed = day < today;

  return <div className="studio-plan-body" data-studio-panel="schedule">
    <div className="studio-plan-main">
      <div className="studio-plan-card">
        <div className="studio-plan-month">
          <h3 aria-live="polite">{words(`${month}-01`, { month: "long", year: "numeric" })}</h3>
          {month !== today.slice(0, 7) && <button type="button" className="studio-link-button" onClick={() => pick(today)}>Today</button>}
          <button type="button" className="studio-plan-step" aria-label="Month before" onClick={() => setMonth(m => addMonths(m, -1))}><ChevronLeft size={18} aria-hidden="true" /></button>
          <button type="button" className="studio-plan-step" aria-label="Month after" onClick={() => setMonth(m => addMonths(m, 1))}><ChevronRight size={18} aria-hidden="true" /></button>
          <PrimaryButton size="sm" onClick={() => plan(day > today ? day : undefined)}><CalendarPlus size={16} aria-hidden="true" />Plan a look</PrimaryButton>
        </div>
        <div className="studio-plan-days" aria-hidden="true">{weeks[0].map(d => <span key={d}>{words(d, { weekday: "short" })}</span>)}</div>
        {weeks.map(week => {
          const bars = barsOf(week, all), lines = Math.max(0, ...bars.map(b => b.lane + 1));
          return <div key={week[0]} className="studio-plan-week" style={{ ["--lines" as string]: lines }}>
            {week.map((d, column) => {
              const parts = changes.some(c => dayOf(c.at) === d), looks = bars.filter(b => week[b.from] <= d && week[b.to] >= d).map(b => b.entry.name);
              return <button key={d} type="button" style={{ gridColumn: column + 1 }} data-plan-day={d} data-out={d.slice(0, 7) !== month || undefined} data-past={d < today || undefined} data-today={d === today || undefined} data-in-range={range && d >= range[0] && d <= range[1] || undefined}
                aria-pressed={d === day} tabIndex={d === day || (day.slice(0, 7) !== month && d === `${month}-01`) ? 0 : -1} aria-label={[longDay(d), ...looks, ...(parts ? ["parts change"] : [])].join(", ")} onPointerDown={e => grab(e, d)} onKeyDown={e => keys(e, d)} onClick={() => pick(d)}>
                <span>{Number(d.slice(8))}</span>{parts && <i title="A part comes or goes this day" />}</button>;
            })}
            {bars.map(b => <div key={b.entry.id} className="studio-plan-bar" data-tone={tones.get(b.entry.id)} data-status={b.entry.status} data-before={b.before || undefined} data-after={b.after || undefined} aria-hidden="true"
              style={{ gridColumn: `${b.from + 1} / ${b.to + 2}`, ["--line" as string]: b.lane }}>{b.entry.name}</div>)}
          </div>;
        })}
      </div>
      {health.state !== "ok" && (coming.length > 0 || form) && <p className={`studio-schedule-health is-${health.state}`} role="status" data-scheduler-health={health.state}>{health.text}</p>}
      <section className="studio-plan-coming">
        <h3>Coming up</h3>
        {entries === null ? <p className="studio-empty">Loading…</p> : trouble === "failed" ? <p className="studio-empty" role="alert">Couldn’t load your plans. <SecondaryButton size="sm" onClick={() => { setEntries(null); void load(); }}>Try again</SecondaryButton></p>
          : coming.length ? <ul className="studio-schedule-list">{coming.map(row)}</ul> : <p className="studio-empty">Nothing planned yet. Drag across a few days, or press Plan a look.</p>}
        {past.length > 0 && <details className="studio-plan-past"><summary>Earlier</summary><ul className="studio-schedule-list">{past.map(row)}</ul></details>}
      </section>
    </div>
    <section ref={side} className="studio-plan-side" aria-label={form ? "Plan a look" : longDay(day)}>
      {form ? <PlanForm key={form.id || `${form.source} ${form.start}`} first={form} entries={all} p={p} onBack={() => setForm(null)} onOff={() => setTrouble("off")}
        onSaved={async start => { designs.current.clear(); setForm(null); setDay(dayOf(start)); setMonth(dayOf(start).slice(0, 7)); await load(); }} />
        : <div className="studio-plan-day" data-plan-shown={shown.look === "live" ? "live" : shown.entry.id}>
          <header><h3>{longDay(day)}</h3>{!passed && <input type="time" aria-label="Time of day" value={time} onChange={e => { if (e.target.value) setTime(e.target.value); }} />}</header>
          {passed ? <p className="studio-hint">This day has passed. Version history keeps what you published.</p> : <>
            <p>Shoppers see <strong>{nameOf(shown)}</strong></p>
            <DesignShot load={() => designOf(shown)} of={shown.look === "live" ? "live" : `${shown.look} ${shown.entry.id}`} at={at} picture={p.picture} label={`Your website on ${longDay(day)}`} />
            <div className="studio-plan-actions">
              <SecondaryButton onClick={() => { void designOf(shown).then(design => { if (design) p.onLookAround(design, `${longDay(day)}, ${clock(at)}: shoppers see ${nameOf(shown)}`, at); }).catch(err => p.say("err", friendlyError(err, "open that day"))); }}>Look around</SecondaryButton>
              <SecondaryButton onClick={() => plan(day)}>Plan a look from here</SecondaryButton>
            </div>
          </>}
          {onDay.length > 0 && <ul className="studio-plan-parts" aria-label="Parts that come and go">{onDay.map(c => <li key={`${c.id}${c.at}${c.appears}`}><time>{clock(c.at)}</time> {p.partName(c.type)} {c.appears ? "appears" : "goes away"} · {p.placeOf(c.surface)}</li>)}</ul>}
        </div>}
    </section>
  </div>;
}

function PlanForm({ first, entries, p, onBack, onSaved, onOff }: { first: Form; entries: ScheduleEntry[]; p: PlanProps; onBack: () => void; onSaved: (start: string) => Promise<void>; onOff: () => void }) {
  const [form, setForm] = useState(first);
  const set = (patch: Partial<Form>) => setForm(f => ({ ...f, ...patch }));
  const [busy, setBusy] = useState(false), [tried, setTried] = useState(false);
  const theme = form.source.startsWith("theme:") ? p.savedThemes.find(t => `theme:${t.id}` === form.source) : null;
  const changing = !!form.id, missing = !changing && form.source !== "draft" && !theme, design = theme ? theme.design : p.draft;
  const kind: ScheduleKind = form.ends ? "campaign" : "publish", startAt = torontoLocalToIso(form.start), endAt = form.ends ? torontoLocalToIso(form.end) : null;
  const problems = [
    // A look already on has started, so only its end is checked.
    ...scheduleProblems({ kind, startAt: form.started ? new Date().toISOString() : startAt, endAt, startLocal: form.started ? undefined : form.start, endLocal: form.ends ? form.end : undefined }, entries.filter(e => e.id !== form.id)),
    // A look that ends keeps the one it replaces too, so the stored plan holds two designs.
    ...(!changing && designSize(design).bytes * (form.ends ? 2 : 1) > 900_000 ? ["This look is too large to plan. Remove parts you don’t use first."] : []),
  ];
  const save = async () => {
    setTried(true);
    if (missing || problems.length || !startAt) return;
    setBusy(true);
    try {
      if (form.id) await p.api.change(form.id, { name: form.name, ...(form.started ? {} : { startAt }), endAt });
      else await p.api.add({ kind, name: form.name.trim() || theme?.name || "New look", startAt, endAt, design });
      p.say("ok", sentence(form.started ? `It now ends ${formatToronto(endAt)}` : form.ends ? `Planned: ${formatToronto(startAt)} to ${formatToronto(endAt)}` : `Planned for ${formatToronto(startAt)}`));
      await onSaved(startAt);
    } catch (err) {
      if (denied(err)) onOff();
      else p.say("err", friendlyError(err, "save the plan"));
    } finally { setBusy(false); }
  };
  const ending = (on: boolean) => set({ ends: on, ...(on && (!form.end || form.end <= form.start) ? { end: `${addDays(form.start.slice(0, 10) || dayOf(Date.now()), 7)}T23:59` } : {}) });
  return <form className="studio-schedule-form" onSubmit={e => { e.preventDefault(); void save(); }}>
    <header><button type="button" className="studio-plan-step" aria-label="Back to the day" onClick={onBack}><ArrowLeft size={18} aria-hidden="true" /></button><h3>{changing ? "Change this plan" : "Plan a look"}</h3></header>
    {!changing && <label className="studio-scheme-field">Which look
      <select value={form.source} onChange={e => set({ source: e.target.value })}>
        {missing && <option disabled value={form.source}>A look that’s gone</option>}
        <option value="draft">Your draft, as it is now</option>
        {p.savedThemes.map(t => <option key={t.id} value={`theme:${t.id}`}>{t.name}</option>)}
      </select>
    </label>}
    {missing && <p role="alert" className="studio-dialog-warn">This saved look is no longer available. Choose another, or your draft.</p>}
    <label className="studio-scheme-field">Name, for you<input value={form.name} placeholder={theme?.name || "Holiday look"} onChange={e => set({ name: e.target.value })} /></label>
    <label className="studio-scheme-field">Starts<input type="datetime-local" value={form.start} disabled={form.started} onChange={e => set({ start: e.target.value })} /></label>
    {!changing && <div className="studio-segments" role="group" aria-label="When it ends">
      <button type="button" aria-pressed={!form.ends} onClick={() => ending(false)}>Stays on</button>
      <button type="button" aria-pressed={form.ends} onClick={() => ending(true)}>Ends by itself</button>
    </div>}
    {form.ends && <label className="studio-scheme-field">Ends<input type="datetime-local" value={form.end} onChange={e => set({ end: e.target.value })} /></label>}
    {tried && problems.length > 0 && <ul className="studio-schedule-problems" role="alert">{problems.map(x => <li key={x}>{x}</li>)}</ul>}
    <p className="studio-hint">{changing ? "The look itself stays as you saved it." : `A copy is kept as it is now, so later changes aren’t in it.${form.ends ? " When it ends, the look before it comes back. If you publish something else meanwhile, that stays." : ""}`}</p>
    <PrimaryButton type="submit" disabled={busy || missing}>{busy ? "Saving…" : changing ? "Save" : "Plan it"}</PrimaryButton>
  </form>;
}
