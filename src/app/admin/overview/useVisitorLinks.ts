// Visitors › Links, read and saved once for the computer's page, the phone's and the chart's marks.
import { useCallback, useEffect, useMemo, useState } from "react";
import { shopDayKey } from "../../lib/shopDay";
import { newestFirst } from "../../features/site/loadCatalog";
import { adminApi } from "../api";
import { linkPlaces } from "../linkpage/linkCardWords";
import { bookOptions, type PickOption } from "../studio/pickers";
import type { SalesNote } from "./overviewNewLive";
import { readNotes } from "./overviewNotesStore";
import { sharedLoad } from "./overviewShared";
import type { Daily } from "./overviewTraffic";
import type { VisitorsInput } from "./useVisitors";
import { autoMarks, campaignFor, linkRows, postReport, postWindow, siteRows, suggestedName, takenNames, type LinkPlaceId, type SavedLinks, type VisitorLink } from "./visitorLinks";
import { changeLinks, readLinks } from "./visitorLinksStore";

const KEY = "visitorLinks", NONE: string[] = [];
/** The saved links: null while they load. `change` saves, and every screen that reads them again gets the new list. */
export function useLinks() {
  const [saved, setSaved] = useState<SavedLinks | null>(null), [failed, setFailed] = useState(false), [turn, setTurn] = useState(0);
  useEffect(() => {
    let on = true;
    sharedLoad(KEY, readLinks, turn > 0).then(rows => { if (on) { setSaved(rows); setFailed(false); } }).catch(() => { if (on) setFailed(true); });
    return () => { on = false; };
  }, [turn]);
  const change = useCallback(async (edit: (rows: VisitorLink[], gone: string[]) => VisitorLink[]) => {
    const next = await changeLinks(edit);
    void sharedLoad(KEY, async () => next, true);
    setSaved(next);
    return next.links;
  }, []);
  return { links: saved?.links || null, gone: saved?.gone || NONE, failed, retry: () => setTurn(t => t + 1), change };
}

export interface Marks { marks: SalesNote[]; /** Something is still being read, or couldn't be: an empty list may not be the whole one. */ part: "loading" | "failed" | null; retry: () => void }
/** What stands on the chart: the owner's notes, marked links, books' release days and discounts' first days. A failed read only leaves its own marks out. */
export function useMarks(input: VisitorsInput, store: ReturnType<typeof useLinks>): Marks {
  const { links } = store, [notes, setNotes] = useState<SalesNote[] | null>(null), [discounts, setDiscounts] = useState<any[] | null>(null), [failed, setFailed] = useState(false), [turn, setTurn] = useState(0);
  useEffect(() => {
    let on = true;
    sharedLoad("overviewNotes", readNotes).then(rows => { if (on) setNotes(rows); }).catch(() => { if (on) setFailed(true); });
    sharedLoad("overviewDiscounts", () => adminApi.getDiscounts()).then(rows => { if (on) setDiscounts(rows as any[]); }).catch(() => { if (on) setFailed(true); });
    return () => { on = false; };
  }, [turn]);
  const marks = useMemo(() => [...(notes || []), ...autoMarks({ links: links || [], books: input.books, discounts })], [notes, links, input.books, discounts]);
  return { marks, part: failed || store.failed || (input.booksFailed && !input.books) ? "failed" : !notes || !links || !discounts || !input.books ? "loading" : null, retry: () => { setFailed(false); setTurn(t => t + 1); store.retry(); } };
}

/** The two lists on the Links tab. */
export function useLinkRows(input: VisitorsInput, links: VisitorLink[] | null) {
  const { report, shopSources, daily, dailyAll } = input.visits, { current, books, range } = input, google = input.trafficSource === "google" ? report : null;
  const rows = useMemo(() => (links && current && dailyAll ? linkRows({ links, daily, dailyAll, report: google, orders: current, from: range.startKey }) : null), [links, current, daily, dailyAll, google, range.startKey]);
  const sites = useMemo(() => (current && dailyAll && input.sources ? siteRows({ report: google, shopSources, orders: current, books, dailyBefore: dailyAll.filter(d => String(d.date || d.id || "") < range.startKey) }) : null), [current, dailyAll, input.sources, google, shopSources, books, range.startKey]);
  return { rows, sites };
}

/** Never built from the name: two links with the same start would be one. */
const newId = () => crypto.randomUUID();
/** The maker's three boxes, and the link it has just made from them. */
export function useLinkMaker(input: VisitorsInput, store: ReturnType<typeof useLinks>) {
  const [pages, setPages] = useState<any[]>([]), today = shopDayKey(Date.now());
  useEffect(() => { let on = true; sharedLoad("linkPages", () => adminApi.getPages()).then(rows => { if (on) setPages(rows as any[]); }).catch(() => { /* only the written pages are missing */ }); return () => { on = false; }; }, []);
  const places = useMemo((): PickOption[] => {
    const all = linkPlaces({ books: input.books || [], pages, categories: [] });
    return all.some(p => p.value === "/links") ? all : [...all.slice(0, 1), { id: "fixed:/links", value: "/links", label: "Your link page", group: "Store pages" }, ...all.slice(1)];
  }, [input.books, pages]);
  // The newest book is what a post is most often about.
  const newest = useMemo(() => bookOptions(newestFirst((input.books || []).filter(b => places.some(p => p.id === `book:${b.id}`))).slice(0, 1))[0]?.id, [input.books, places]);
  const [form, setForm] = useState<{ path: string; place: LinkPlaceId; name: string | null }>({ path: "", place: "story", name: null }), [made, setMade] = useState<VisitorLink | null>(null), [id, setId] = useState(newId);
  const taken = useMemo(() => takenNames({ links: store.links || [], gone: store.gone }, input.visits.dailyAll || [], input.paid || []), [store.links, store.gone, input.visits.dailyAll, input.paid]);
  const path = form.path || places.find(p => p.id === newest)?.value || places[0]?.value || "/", label = places.find(p => p.value === path)?.label || "Shop";
  return {
    places, path, label, place: form.place, today, made, name: form.name,
    set: (patch: Partial<typeof form>) => { setMade(null); setId(newId()); setForm(f => ({ ...f, ...patch })); },
    /** The link these boxes describe: the one already made, or a new one. Null until the saved links are read. */
    draft: (placeName: string): VisitorLink | null => {
      if (made) return made;
      if (!store.links) return null;
      const name = form.name?.trim() || suggestedName(label, placeName, today);
      return { id, name, place: form.place, path, campaign: campaignFor(name, taken), day: today, mark: false, cost: null };
    },
    save: async (link: VisitorLink) => {
      // A link made on another device since these were read: read them again, so the next press gets a free name.
      const next = await store.change((rows, gone) => {
        if (rows.some(r => r.id === link.id)) return rows.map(r => (r.id === link.id ? link : r));
        if (gone.includes(link.campaign) || rows.some(r => r.campaign === link.campaign)) throw new Error("Another link has that name. Change it a little.");
        return [link, ...rows];
      }).catch((e: unknown) => { store.retry(); throw e; });
      setMade(next.find(l => l.id === link.id) || null);
    },
  };
}

/** A day's report: its own seven days and the seven before, read when it is opened. */
export function usePostReport(day: string | null, input: VisitorsInput) {
  const [daily, setDaily] = useState<{ rows: Daily[]; firstDay: string | null } | null>(null), [failed, setFailed] = useState(false), [turn, setTurn] = useState(0), today = shopDayKey(Date.now());
  useEffect(() => {
    if (!day) return;
    let on = true;
    const w = postWindow(day, today);
    setDaily(null); setFailed(false);
    Promise.all([sharedLoad(`linkReport:${w.beforeFrom}:${w.to}`, () => adminApi.getDailyAnalyticsBetween(w.beforeFrom, w.to)), sharedLoad("firstAnalyticsDay", () => adminApi.getFirstAnalyticsDay())]).then(([rows, firstDay]) => { if (on) setDaily({ rows: rows as Daily[], firstDay }); }).catch(() => { if (on) setFailed(true); });
    return () => { on = false; };
  }, [day, today, turn]);
  const report = useMemo(() => (day && daily && input.paid ? postReport(day, today, daily.rows, input.paid, input.books, daily.firstDay) : null), [day, daily, today, input.paid, input.books]);
  return { report, failed, retry: () => setTurn(t => t + 1) };
}
