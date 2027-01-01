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
import { autoMarks, campaignFor, linkRows, postReport, postWindow, siteRows, suggestedName, type LinkPlaceId, type VisitorLink } from "./visitorLinks";
import { changeLinks, readLinks } from "./visitorLinksStore";

const KEY = "visitorLinks";
/** The saved links: null while they load. `change` saves, and every screen that reads them again gets the new list. */
export function useLinks() {
  const [links, setLinks] = useState<VisitorLink[] | null>(null), [failed, setFailed] = useState(false), [turn, setTurn] = useState(0);
  useEffect(() => {
    let on = true;
    sharedLoad(KEY, readLinks).then(rows => { if (on) { setLinks(rows); setFailed(false); } }).catch(() => { if (on) setFailed(true); });
    return () => { on = false; };
  }, [turn]);
  const change = useCallback(async (edit: (rows: VisitorLink[]) => VisitorLink[]) => {
    const next = await changeLinks(edit);
    void sharedLoad(KEY, async () => next, true);
    setLinks(next);
    return next;
  }, []);
  return { links, failed, retry: () => setTurn(t => t + 1), change };
}

/** What stands on the chart: the owner's notes, marked links, books' release days and discounts' first days. A failed read only leaves its own marks out. */
export function useMarks(input: VisitorsInput, links: VisitorLink[] | null): SalesNote[] {
  const [notes, setNotes] = useState<SalesNote[]>([]), [discounts, setDiscounts] = useState<any[] | null>(null);
  useEffect(() => {
    let on = true;
    sharedLoad("overviewNotes", readNotes).then(rows => { if (on) setNotes(rows); }).catch(() => { /* no notes */ });
    sharedLoad("overviewDiscounts", () => adminApi.getDiscounts()).then(rows => { if (on) setDiscounts(rows as any[]); }).catch(() => { /* no discounts */ });
    return () => { on = false; };
  }, []);
  return useMemo(() => [...notes, ...autoMarks({ links: links || [], books: input.books, discounts })], [notes, links, input.books, discounts]);
}

/** The two lists on the Links tab. */
export function useLinkRows(input: VisitorsInput, links: VisitorLink[] | null) {
  const { report, shopSources, daily, dailyAll } = input.visits, { current, books, range } = input, google = input.trafficSource === "google" ? report : null;
  const rows = useMemo(() => (links && current && dailyAll ? linkRows({ links, daily, dailyAll, report: google, orders: current }) : null), [links, current, daily, dailyAll, google]);
  const sites = useMemo(() => (current && dailyAll && input.sources ? siteRows({ report: google, shopSources, orders: current, books, dailyBefore: dailyAll.filter(d => String(d.date || d.id || "") < range.startKey) }) : null), [current, dailyAll, input.sources, google, shopSources, books, range.startKey]);
  return { rows, sites };
}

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
  const [form, setForm] = useState<{ path: string; place: LinkPlaceId; name: string | null }>({ path: "", place: "story", name: null }), [made, setMade] = useState<VisitorLink | null>(null);
  const path = form.path || places.find(p => p.id === newest)?.value || places[0]?.value || "/", label = places.find(p => p.value === path)?.label || "Shop";
  return {
    places, path, label, place: form.place, today, made, name: form.name,
    set: (patch: Partial<typeof form>) => { setMade(null); setForm(f => ({ ...f, ...patch })); },
    /** The link these boxes describe: the one already made, or a new one. Null until the saved links are read. */
    draft: (placeName: string): VisitorLink | null => {
      if (made) return made;
      if (!store.links) return null;
      const name = form.name?.trim() || suggestedName(label, placeName, today);
      return { id: `l${today.replace(/-/g, "")}-${campaignFor(name, store.links.map(l => l.campaign))}`.slice(0, 40), name, place: form.place, path, campaign: campaignFor(name, store.links.map(l => l.campaign)), day: today, mark: false, cost: null };
    },
    save: async (link: VisitorLink) => {
      const next = await store.change(rows => {
        if (rows.some(r => r.id === link.id)) return rows.map(r => (r.id === link.id ? link : r));
        if (rows.some(r => r.campaign === link.campaign)) throw new Error("Another link has that name. Change it a little.");
        return [link, ...rows];
      });
      setMade(next.find(l => l.id === link.id) || null);
    },
  };
}

/** A day's report: its own seven days and the seven before, read when it is opened. */
export function usePostReport(day: string | null, input: VisitorsInput) {
  const [daily, setDaily] = useState<Daily[] | null>(null), [failed, setFailed] = useState(false), [turn, setTurn] = useState(0), today = shopDayKey(Date.now());
  useEffect(() => {
    if (!day) return;
    let on = true;
    const w = postWindow(day, today);
    setDaily(null); setFailed(false);
    sharedLoad(`linkReport:${w.beforeFrom}:${w.to}`, () => adminApi.getDailyAnalyticsBetween(w.beforeFrom, w.to)).then(rows => { if (on) setDaily(rows as Daily[]); }).catch(() => { if (on) setFailed(true); });
    return () => { on = false; };
  }, [day, today, turn]);
  const report = useMemo(() => (day && daily && input.paid ? postReport(day, today, daily, input.paid, input.books) : null), [day, daily, today, input.paid, input.books]);
  return { report, failed, retry: () => setTurn(t => t + 1) };
}
