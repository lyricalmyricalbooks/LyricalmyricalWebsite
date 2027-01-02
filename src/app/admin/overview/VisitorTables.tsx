// Reads the open Visitors sub tab's figures for its downloads (visitorFiles.ts). Mounted only while the list is open, so
// nothing is read for it before. The computer's drawer and the phone's sheet both draw what it hands them.
import { useState, type ReactNode } from "react";
import { shopDayKey } from "../../lib/shopDay";
import { endedMonths } from "../../../shared/monthReport";
import { download } from "../exportLists";
import { fetchMonthReport } from "../monthReportCall";
import type { VisitorView } from "./overviewTabs";
import { useShopChanges } from "./useShopChanges";
import { useVisitorBooks } from "./useVisitorBooks";
import { useLinkRows, type Marks, type useLinks } from "./useVisitorLinks";
import { useVisitorReaders } from "./useVisitorReaders";
import { useCameBars, type VisitorFacts, type VisitorsInput } from "./useVisitors";
import { bookTables, buyingTables, changeTables, linkTables, readerTables, sourceTables, summaryTables, tableCsv, tableFile, type Table } from "./visitorFiles";
import type { StepsFilter } from "./visitorsPage";

export interface TablesProps { view: VisitorView; input: VisitorsInput; facts: VisitorFacts; store: ReturnType<typeof useLinks>; marks: Marks; filter: StepsFilter; book: string | null; children: (tables: Table[], waiting: boolean) => ReactNode }

const Summary = (p: TablesProps) => { const bars = useCameBars(p.input, p.marks.marks); return p.children(summaryTables(p.facts, bars), !bars || !p.facts.places); };
const Books = (p: TablesProps) => { const f = useVisitorBooks(p.input, p.book); return p.children(bookTables(f), !f.lines); };
const Readers = (p: TablesProps) => { const f = useVisitorReaders(p.input); return p.children(readerTables(f), !f.countries); };
const Links = (p: TablesProps) => { const { rows, sites } = useLinkRows(p.input, p.store.links); return p.children(linkTables(rows, sites), !rows && !p.store.failed); };
const Changes = (p: TablesProps) => { const { rows, failed } = useShopChanges(p.input); return p.children(changeTables(rows), !rows && !failed); };

export function VisitorTables(p: TablesProps) {
  switch (p.view) {
    case "sources": return p.children(sourceTables(p.facts), !p.facts.places);
    case "buying": return p.children(buyingTables(p.facts, p.facts.steps(p.filter)), !p.facts.trouble && !p.input.visits.dailyFailed && !p.input.ordersFailed);
    case "books": return <Books {...p} />;
    case "readers": return <Readers {...p} />;
    case "links": return <Links {...p} />;
    case "changes": return <Changes {...p} />;
    default: return <Summary {...p} />;
  }
}

/** The mark in front tells Excel how accents are written. */
export const saveTable = (t: Table, { range }: VisitorsInput) => download(tableFile(t, range.startKey, range.endKey), `\ufeff${tableCsv(t)}`, "text/csv;charset=utf-8");

/** The last three whole months, each a PDF the server makes. `failed` is said by the screen that asked. */
export function useMonthReports(failed: (e: unknown) => void) {
  const [busy, setBusy] = useState<string | null>(null);
  const months = endedMonths(shopDayKey(Date.now()), 3).map(id => ({ id, name: new Date(`${id}-15T12:00:00Z`).toLocaleDateString("en-CA", { month: "long", year: "numeric", timeZone: "UTC" }) }));
  const save = async (id: string) => { setBusy(id); try { download(`lyricalmyrical-month-report-${id}.pdf`, await fetchMonthReport(id), "application/pdf"); } catch (e) { failed(e); } finally { setBusy(null); } };
  return { months, busy, save };
}
