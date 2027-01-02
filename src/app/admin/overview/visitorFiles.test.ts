import { describe, expect, it } from "vitest";
import { endedMonths } from "../../../shared/monthReport";
import { bookTables, changeTables, linkTables, readerTables, tableCsv, tableFile } from "./visitorFiles";
import { doingHref } from "./visitorsPage";

describe("Visitors downloads", () => {
  it("leaves a figure nobody counted empty, and never lets a spreadsheet run one as a formula", () => {
    const [every] = bookTables({ lines: [{ id: "a", title: "=Salt, \"Atlas\"", views: null, adds: 0, units: 2, verdict: { kind: "uncounted", say: "Not counted yet", next: "", button: null } }] } as any);
    expect(tableCsv(every)).toBe(`"Book","Opened","Put in the bag","Sold","In short"\r\n"'=Salt, ""Atlas""","","0","2","Not counted yet"`);
  });
  it("offers only tables with something in them", () => {
    expect(linkTables([], null)).toEqual([]);
    expect(changeTables(null)).toEqual([]);
    expect(readerTables({ mix: null, buyers: null, countries: null, waits: null, searches: [] })).toEqual([]);
  });
  it("gives each link its orders and money, never who bought", () => {
    const csv = tableCsv(linkTables([{ key: "l", name: "Story", at: "An Instagram story", came: 12, orders: [{ id: "o", customer: { email: "ana@example.com", name: "Ana" } }], money: 40, tint: "sky", link: { day: "2026-12-20", cost: null } } as any], null)[0]);
    expect(csv).toContain(`"Story","An Instagram story","2026-12-20","12","1","40.00",""`);
    expect(csv).not.toMatch(/ana/i);
  });
  it("keeps a change that could not be measured yet, and one row a figure for the rest", () => {
    const row = { id: "c", name: "Tempo", what: "$20 to $24", day: "2026-12-20", verdict: { kind: "early", say: "Too soon to say" }, note: null, bookId: "t" };
    const [t] = changeTables([{ ...row, boxes: [] }, { ...row, boxes: [{ label: "Opened", before: 4, after: 9 }, { label: "Sold", before: 0, after: 1 }] }] as any);
    expect(t.rows).toHaveLength(3);
    expect(t.rows[0].slice(4)).toEqual([undefined, undefined, undefined]);
  });
  it("names the file after the table and its days", () => {
    expect(tableFile({ name: "Poèmes, who sent them", head: [], rows: [] }, "2026-12-01", "2026-12-31")).toBe("visitors-poemes-who-sent-them-2026-12-01-to-2026-12-31.csv");
  });
});

it("offers whole months that have ended, across the new year", () => {
  expect(endedMonths("2027-01-04", 3)).toEqual(["2026-12", "2026-11", "2026-10"]);
});
it("sends a suggestion on Today to the sub tab that answers it", () => {
  expect(doingHref({ to: "source", key: "instagram" })).toBe("#overview/visitors/sources");
  expect(doingHref({ to: "delivery" })).toBe("#overview/visitors/buying");
  expect(doingHref({ to: "settings" })).toBe("#settings/general/visitors");
});
