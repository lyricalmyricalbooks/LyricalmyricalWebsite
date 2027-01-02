// Visitors › Download: what is on each sub tab, as tables for a spreadsheet. Only counts and what the page already shows:
// no names or email addresses. Pure; VisitorTables.tsx reads the figures and hands them over.
import { csvCell } from "../csvCell";
import type { BooksFacts } from "./useVisitorBooks";
import type { CameBars, VisitorFacts } from "./useVisitors";
import type { ChangeRow } from "./visitorChanges";
import type { LinkRow, SiteRow } from "./visitorLinks";
import type { Buyers, CountryRow, Wait } from "./visitorReaders";

type Cell = string | number | null | undefined;
export interface Table { name: string; head: string[]; rows: Cell[][] }

const cents = (n: number) => n.toFixed(2);
/** Tables with nothing in them aren't offered. */
const filled = (tables: Array<Table | null | false | undefined>): Table[] => tables.filter((t): t is Table => !!t && t.rows.length > 0);

const stepsTable = (steps: ReturnType<VisitorFacts["steps"]>): Table | null => steps && { name: "From looking to buying", head: ["Step", "People", "Left since the step before"], rows: steps.map(s => [s.name, s.n, s.left]) };
const placesTable = (f: VisitorFacts): Table | null => f.places && { name: "Where they came from", head: ["Came from", "Came by", "Orders", "Came in (CAD)", "First found you here"], rows: f.places.map(p => [p.name, p.came, p.orders.length, cents(p.money), p.foundFirst]) };

export const summaryTables = (f: VisitorFacts, bars: CameBars | null): Table[] => filled([
  bars && { name: "People each day", head: ["From", "People", "The days before", "What happened"], rows: bars.map(b => [b.date, b.cur, b.prev, b.notes.join(", ")]) },
  placesTable(f), stepsTable(f.steps({ by: "all" })),
  f.doing && { name: "Worth doing", head: ["What", "Why"], rows: f.doing.map(d => [d.title, d.why]) },
]);

export const sourceTables = (f: VisitorFacts): Table[] => filled([
  placesTable(f),
  f.places && { name: "Which ones", head: ["Came from", "Which one", "Came by"], rows: f.places.flatMap(p => p.inside.map(x => [p.name, x.name, x.came])) },
  f.places && { name: "First page they saw", head: ["Came from", "Page", "People"], rows: f.places.flatMap(p => (p.pages || []).map(x => [p.name, x.label, x.people])) },
  f.first && { name: "First and last visit", head: ["Came from", "Found them first", "Brought them to buy"], rows: f.first.rows.map(r => [r.name, r.found, r.closed]) },
]);

export const buyingTables = (f: VisitorFacts, steps: ReturnType<VisitorFacts["steps"]>): Table[] => filled([
  stepsTable(steps),
  f.trouble && { name: "Checkout trouble", head: ["What", "How many"], rows: [["Checkouts nobody finished", f.trouble.unpaid.length], ["Left unpaid (CAD)", cents(f.trouble.atStake)], ...(f.trouble.recorded ? [["Pressed Pay with something missing", f.trouble.missing], ["Card declined", f.trouble.declined], ["Payment failed", f.trouble.failed]] : [])] },
  f.delivery && { name: "Put off by delivery", head: ["Country", "Saw the price", "Went on to pay", "Left"], rows: f.delivery.map(r => [r.country, r.saw, r.paid, r.left]) },
  f.slow && { name: "Slow pages", head: ["Page", "Visits", "Slow (%)", "Went no further when slow (%)", "Went no further when quick (%)"], rows: f.slow.map(p => [p.label, p.visits, p.slow, p.slowLeft, p.quickLeft]) },
]);

export const bookTables = (f: BooksFacts): Table[] => filled([
  f.lines && { name: "Every book", head: ["Book", "Opened", "Put in the bag", "Sold", "In short"], rows: f.lines.map(l => [l.title, l.views, l.adds, l.units, l.verdict.say]) },
  f.line && f.one && { name: `${f.line.title}, on its page`, head: ["Step", "People"], rows: f.one.steps.map(s => [s.name, s.n]) },
  f.line && f.one?.sent && { name: `${f.line.title}, who sent them`, head: ["Came from", "People"], rows: f.one.sent.map(s => [s.name, s.n]) },
  f.pairs && { name: "Bought together", head: ["Book", "With", "Orders"], rows: f.pairs.map(p => [p.a.title, p.b.title, p.orders.length]) },
  f.wanted && { name: "Wanted, but not for sale", head: ["Book", "Why", "Looked", "Waiting"], rows: f.wanted.map(r => [r.title, r.state, r.views, f.waitingKnown ? r.waiting : null]) },
]);

export const readerTables = (f: { mix: { newVisitors: number; returning: number } | null; buyers: Buyers | null; countries: CountryRow[] | null; waits: Wait[] | null; searches: Array<{ words: string; n: number }> | null }): Table[] => filled([
  { name: "New and returning", head: ["Who", "People"], rows: [...(f.mix ? [["Here for the first time", f.mix.newVisitors], ["Came back to look", f.mix.returning]] : []), ...(f.buyers ? [["Bought for the first time", f.buyers.first], ["Bought again", f.buyers.again]] : [])] },
  f.countries && { name: "Where they are", head: ["Country", "Came", "Bought"], rows: f.countries.map(c => [c.country, c.came, c.orders.length]) },
  f.waits && { name: "From first visit to buying", head: ["How long", "Orders"], rows: f.waits.map(w => [w.name, w.orders.length]) },
  f.searches && { name: "Searches that found nothing", head: ["Searched for", "Times"], rows: f.searches.map(s => [s.words, s.n]) },
]);

export const linkTables = (rows: LinkRow[] | null, sites: SiteRow[] | null): Table[] => filled([
  rows && { name: "What each link brought", head: ["Link", "Where", "Went out", "Came by", "Orders", "Came in (CAD)", "Cost (CAD)"], rows: rows.map(r => [r.name, r.at, r.link?.day, r.came, r.orders.length, cents(r.money), r.link && r.link.cost !== null ? cents(r.link.cost) : null]) },
  sites && { name: "Sites that link to you", head: ["Site", "Page", "Came by", "Orders", "Came in (CAD)", "New"], rows: sites.map(s => [s.site, s.page, s.came, s.orders.length, cents(s.money), s.isNew ? "Yes" : ""]) },
]);

export const changeTables = (rows: ChangeRow[] | null): Table[] => filled([
  rows && { name: "What changed", head: ["Day", "What", "Change", "In short", "Measured", "Before", "After"], rows: rows.flatMap(c => (c.boxes.length ? c.boxes : [null]).map(b => [c.day, c.name, c.what, c.verdict.say, b?.label, b?.before, b?.after])) },
]);

/** A figure that was never counted is an empty cell, never a 0. */
export const tableCsv = (t: Table): string => [t.head, ...t.rows].map(r => r.map(c => csvCell(c ?? "")).join(",")).join("\r\n");
export const tableFile = (t: Table, from: string, to: string): string => `visitors-${t.name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60)}-${from}-to-${to}.csv`;
