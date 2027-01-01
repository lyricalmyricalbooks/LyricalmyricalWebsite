// Launches in words (pure, tested): days, who can buy first, how many copies are kept, and how a launch went.
import { csvCell } from "../csvCell";
import { addDays, SHOP_TZ, shopDayKey } from "../../lib/shopDay";
import type { ComingLaunch, EarlyChoice, EarlyWho, JoinWeek, LaunchPerson, LaunchResults, Reach } from "./launchesApi";

const HOUR = 3600000;
export const count = (n: number) => n.toLocaleString("en-US");
const readers = (n: number) => `${count(n)} ${n === 1 ? "reader" : "readers"}`;
const copies = (n: number) => `${count(n)} ${n === 1 ? "copy" : "copies"}`;
const orders = (n: number) => `${count(n)} ${n === 1 ? "order" : "orders"}`;

/** "CA$1,242", or "CA$12.50" when there are cents. */
export const takings = (n: number) => `CA$${n.toLocaleString("en-US", Number.isInteger(n) ? undefined : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// ---------------------------------------------------------------- days

const inShop = (iso: string, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: SHOP_TZ, ...opts }).format(new Date(iso));
/** "January 29", with the year when it isn't this one. `day` is a plain day ("2027-01-29"). */
export function dayWords(day: string, now = Date.now()): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return "";
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", day: "numeric", ...(monthsApart(day, now) ? { year: "numeric" } : {}) }).format(new Date(`${day}T00:00:00Z`));
}
const monthsApart = (day: string, now: number) => Math.abs(Date.parse(`${day}T00:00:00Z`) - now) > 300 * 24 * HOUR;
/** The shop's own day a moment fell on, in words. */
export const momentWords = (iso: string, now = Date.now()) => (Number.isFinite(Date.parse(iso)) ? dayWords(shopDayKey(Date.parse(iso)), now) : "");
/** "Today", "Yesterday", "Dec 3" */
export function joinedWords(iso: string, now = Date.now()): string {
  const at = Date.parse(iso);
  if (!Number.isFinite(at)) return "";
  const day = shopDayKey(at), today = shopDayKey(now);
  return day === today ? "Today" : day === addDays(today, -1) ? "Yesterday" : inShop(iso, { month: "short", day: "numeric" });
}
/** Why this day can't be the date, or "". No date at all is fine. */
export const dateProblem = (day: string, now = Date.now()) => (!day ? "" : !/^\d{4}-\d{2}-\d{2}$/.test(day) ? "Choose a full date." : day > shopDayKey(now) ? "" : "Choose a day that's still to come.");
/** What the date box starts with: four weeks from now. */
export const usualDay = (now = Date.now()) => addDays(shopDayKey(now), 28);
export const comingLine = (date: string, open: boolean, now = Date.now()) => `${date ? `Coming ${dayWords(date, now)}` : "Coming soon, no date yet"}${open ? ". Early buying is open." : ""}`;

/** What happens next for a coming book, in a line. */
export const nextLine = (l: ComingLaunch) => {
  const when = l.date ? `${dayWords(l.date)}.` : "No date yet.";
  if (l.draft) return `${when} Still a draft, so readers can't see it.`;
  if (l.open) return `${when} Early buying is open.`;
  const n = l.early?.people || 0;
  if (l.early) return `${when} ${n ? `${count(n)} ${n === 1 ? "reader" : "readers"} can buy it first.` : "Early buying is ready to open."}`;
  return `${when} ${l.waiting ? `${count(l.waiting)} ${l.waiting === 1 ? "reader is" : "readers are"} waiting.` : "Nobody has joined its list yet."}`;
};

// ---------------------------------------------------------------- the lists

/** One bar a week, this week last. */
export const joinBars = (weeks: JoinWeek[]) => weeks.map((w, i) => ({
  value: w.n, on: i === weeks.length - 1, tip: `${i === weeks.length - 1 ? "This week" : `Week of ${inShop(w.from, { month: "short", day: "numeric" })}`}: ${readers(w.n)} joined`,
  end: i === 0 ? inShop(w.from, { month: "short", day: "numeric" }) : i === weeks.length - 1 ? "This week" : "",
}));

export const listCsv = (people: LaunchPerson[]) =>
  [["Name", "Email", "Joined", "Buys first"], ...people.map((p) => [p.name, p.email, p.joinedAt ? shopDayKey(Date.parse(p.joinedAt)) : "", p.first ? "Yes" : ""])].map((row) => row.map(csvCell).join(",")).join("\n");
export const fileName = (title: string) => `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "launch"}-list.csv`;

// ---------------------------------------------------------------- early buying

export const WHO: { id: EarlyWho; label: string }[] = [{ id: "best", label: "Your best readers" }, { id: "list", label: "Everyone on the list" }, { id: "first", label: "The first 20 to join" }, { id: "picked", label: "Readers I pick" }];
export const whoLabel = (c: Pick<EarlyChoice, "who" | "first">) => (c.who === "first" ? `The first ${c.first || 20} to join` : WHO.find((w) => w.id === c.who)!.label);
export const MOST = [1, 2, 0];
export const mostWords = (n: number) => (n === 0 ? "any number" : n === 1 ? "1" : `up to ${n}`);
/** Easy numbers to keep back: about two thirds and a third of the copies, and none. */
export function keepChoices(have: number): number[] {
  const round = (n: number) => (n >= 15 ? Math.floor(n / 5) * 5 : Math.floor(n));
  return [...new Set([round((have * 2) / 3), round(have / 3), 0])].filter((n) => n < have);
}
export const keepWords = (n: number, have: number) => (n ? `${count(n)} of ${copies(have)}` : "none");

/** Why this can't be saved as it stands, or "". */
export function choiceProblem(c: EarlyChoice, have: number | null): string {
  if (!c.on) return "";
  if (c.who === "first" && !(c.first > 0)) return "Type how many readers can buy first.";
  if (have !== null && have > 0 && c.keep >= have) return "Keeping every copy back leaves none to buy early.";
  return "";
}
/** The line beside the number: who they are, and how the ones who never asked for email get in. */
export function reachLine(c: EarlyChoice, { mailed, others }: Reach, mailOn: boolean): string {
  if (!mailed && !others) return c.who === "picked" ? "Find a reader by name or email address." : c.who === "best" ? "Nobody has spent CA$250 or ordered five times yet." : "Nobody has joined the list yet. Whoever is on it when you open early buying gets in.";
  const who = c.who === "best" ? "They spent CA$250 or more, or ordered five times. " : c.who === "list" ? "Everyone on the list when you open early buying. " : c.who === "first" ? "They joined the list before anyone else. " : "";
  if (!mailOn) return `${who}The email for this is switched off, so they buy early by signing in on your website.`;
  if (!mailed) return `${who}${others === 1 ? "This reader" : "They"} never signed up for your emails, so they buy early by signing in on your website.`;
  return `${who}${others ? `${count(others)} more never signed up for your emails, so they buy early by signing in.` : ""}`.trim() || `${mailed === 1 ? "This reader gets" : "They each get"} an email with their own link.`;
}

// ---------------------------------------------------------------- how it went

/** "31 copies in 28 orders. 17 are left." */
export function soldLine({ copies: sold, orders: n, left, over }: LaunchResults): string {
  const first = n ? `${copies(sold)} in ${orders(n)}.` : over ? "Nobody bought it on the first day." : "No orders yet. They show here as they come in.";
  return left === null ? first : `${first} ${left === 0 ? "None are left." : left === 1 ? "1 is left." : `${count(left)} are left.`}`;
}
/** Who bought by the end of the first day. Early buyers show only when there were some to let in, the list only when there was one. */
export function buyerRows({ early, list, others }: LaunchResults) {
  return [
    ...(early ? [{ tint: "lilac", name: "Bought first", of: early.of ? `${count(early.people)} of ${early.who === "best" ? `${count(early.of)} best ${early.of === 1 ? "reader" : "readers"}` : early.who === "first" ? `the first ${count(early.of)} to join` : readers(early.of)}` : "before everyone else", people: early.people, money: early.money }] : []),
    ...(list.of ? [{ tint: "mint", name: "On the list", of: `${count(list.people)} of ${count(list.of)} waiting`, people: list.people, money: list.money }] : []),
    { tint: "sky", name: early || list.of ? "Everyone else" : "Everyone", of: "Found it on your website", people: others.people, money: others.money },
  ];
}
/** One bar an hour from the moment it went on sale. */
export function hourBars(hours: number[], launchedAt: string) {
  const at = (i: number) => inShop(new Date(Date.parse(launchedAt) + i * HOUR).toISOString(), { hour: "numeric" }).toLowerCase();
  const best = Math.max(0, ...hours), top = best ? hours.indexOf(best) : -1;
  return {
    top: top < 0 ? "" : `${orders(best)} ${top === 0 ? "in the first hour" : `from ${at(top)}`}`,
    bars: hours.map((value, i) => ({ value, on: i === top, tip: `From ${at(i)}: ${orders(value)}`, end: i === 0 || i === hours.length - 1 ? at(i) : "" })),
  };
}
