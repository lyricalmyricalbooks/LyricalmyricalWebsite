// The calendar of planned looks (from Colophon's designer, 31 December 2026): the days of a month, the looks lying across them, and which look
// shoppers see at a given moment, by the same rules as the server (functions/themeSchedule.js). Days are the shop's own
// ("2026-12-31" on the shop's clock). Pure.
import { shopInstant } from "../../features/site/shopTime";
import { sectionEntries, writeSections } from "./studioWorkflow";
import { isNonexistentTorontoTime, isoToTorontoLocal, torontoLocalToIso, type ScheduleEntry } from "./themeSchedule";

const pad = (n: number) => String(n).padStart(2, "0");
export const dayOf = (at: number | string) => isoToTorontoLocal(typeof at === "number" ? new Date(at).toISOString() : at).slice(0, 10);
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const addMonths = (month: string, n: number) => { const [y, m] = month.split("-").map(Number), all = y * 12 + m - 1 + n; return `${Math.floor(all / 12)}-${pad(all % 12 + 1)}`; };
/** The moment a day's clock time is, in ms. */
export const instantOf = (day: string, time: string) => Date.parse(String(torontoLocalToIso(`${day}T${time}`)));

/** The weeks a month's page shows, Sunday first, with the days before and after that fill them. */
export function weeksOf(month: string): string[][] {
  const first = `${month}-01`, start = addDays(first, -new Date(`${first}T00:00Z`).getUTCDay()), after = `${addMonths(month, 1)}-01`;
  const weeks: string[][] = [];
  for (let day = start; day < after; day = addDays(day, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => addDays(day, i)));
  return weeks;
}

const planned = (e: ScheduleEntry) => e.status === "scheduled" || e.status === "live" || e.status === "done";
export type Bar = { entry: ScheduleEntry; from: number; to: number; lane: number; /** It carries on from last week, or into the next. */ before: boolean; after: boolean };
/** The looks lying across one week, each on its own line where two share a day. */
export function barsOf(week: string[], entries: ScheduleEntry[]): Bar[] {
  const lanes: number[] = [];
  return entries.filter(planned).map(entry => {
    // A look that ends at midnight ended the day before.
    const from = dayOf(entry.startedAt || entry.startAt), end = entry.kind === "campaign" ? entry.endedAt || entry.endAt : null;
    return { entry, from, to: end ? dayOf(Math.max(Date.parse(entry.startAt), Date.parse(end) - 1)) : from };
  }).filter(b => b.from <= week[6] && b.to >= week[0]).sort((a, b) => a.from.localeCompare(b.from) || b.to.localeCompare(a.to)).map(b => {
    const from = Math.max(0, week.indexOf(b.from)), to = b.to > week[6] ? 6 : week.indexOf(b.to);
    let lane = lanes.findIndex(busy => busy < from);
    if (lane < 0) lane = lanes.length;
    lanes[lane] = to;
    return { entry: b.entry, from, to, lane, before: b.from < week[0], after: b.to > week[6] };
  });
}

/** The look shoppers see then. `live` = the one that is live now; `back` = the one a running look gives way to. */
export type Shown = { look: "live" } | { look: "back"; entry: ScheduleEntry } | { look: "entry"; entry: ScheduleEntry };
export function shownAt(entries: ScheduleEntry[], at: number, now = Date.now(), /** When what is live now went live: something published after a look began stays when it ends. */ publishedAt?: string | null): Shown {
  type Step = { at: number; end: boolean; entry: ScheduleEntry };
  const t = (iso?: string | null) => Date.parse(String(iso || ""));
  const running = entries.find(e => e.status === "live" && e.kind === "campaign");
  const steps: Step[] = entries.flatMap(entry => {
    if (entry.status === "live" && entry.kind === "campaign") return [{ at: t(entry.endAt), end: true, entry }];
    if (entry.status !== "scheduled" || (entry.kind === "campaign" && t(entry.endAt) <= now)) return [];
    return [{ at: t(entry.startAt), end: false, entry }, ...(entry.kind === "campaign" ? [{ at: t(entry.endAt), end: true, entry }] : [])];
  }).filter(s => Number.isFinite(s.at) && s.at <= at).sort((a, b) => a.at - b.at || Number(b.end) - Number(a.end));
  let shown: Shown = { look: "live" }, under: { of: string; look: Shown } | null = running && (!publishedAt || publishedAt === running.startedAt) ? { of: running.id, look: { look: "back", entry: running } } : null;
  for (const step of steps) {
    if (step.end) { if (under?.of === step.entry.id) { shown = under.look; under = null; } continue; }
    // Anything that goes live while a look runs is kept when that look ends.
    under = step.entry.kind === "campaign" ? { of: step.entry.id, look: shown } : null;
    shown = { look: "entry", entry: step.entry };
  }
  return shown;
}

export type PartChange = { at: number; surface: string; type: string; id: string; appears: boolean };
/** A part's own Show from and Show until, in ms; null when it has neither, is hidden, or shoppers would never see them (sectionWindow.ts). */
function comesAndGoes(section: any): { from: number | null; until: number | null } | null {
  const { showFrom, showUntil } = section?.settings || {};
  if (section?.visible === false || (!showFrom && !showUntil) || [showFrom, showUntil].some(t => t && isNonexistentTorontoTime(t))) return null;
  const from = showFrom ? shopInstant(showFrom) : null, until = showUntil ? shopInstant(showUntil) : null;
  return Number.isNaN(from) || Number.isNaN(until) || (from !== null && until !== null && from >= until) ? null : { from, until };
}
/** Parts of a design that come or go by themselves (each part's own Schedule). */
export function partChanges(design: any): PartChange[] {
  return sectionEntries(design).flatMap(({ surface, sections }) => sections.flatMap(section => {
    const when = comesAndGoes(section), of = { surface, type: section.type, id: section.id };
    return when ? [...(when.from !== null ? [{ ...of, at: when.from, appears: true }] : []), ...(when.until !== null ? [{ ...of, at: when.until, appears: false }] : [])] : [];
  })).sort((a, b) => a.at - b.at);
}
/** The design as shoppers see it at a moment: its parts that come and go are there or not. */
export function designAt(design: any, at?: number): any {
  if (at === undefined || !Number.isFinite(at)) return design;
  return sectionEntries(design).reduce((d, { surface, sections }) => !sections.some(s => s.settings?.showFrom || s.settings?.showUntil) ? d
    : writeSections(d, surface, sections.map(s => {
      const { showFrom, showUntil, ...settings } = s.settings || {};
      if (!showFrom && !showUntil) return s;
      return { ...s, settings, visible: s.visible !== false && !(showFrom && at < shopInstant(showFrom)) && !(showUntil && at > shopInstant(showUntil)) };
    }) as any), design);
}
