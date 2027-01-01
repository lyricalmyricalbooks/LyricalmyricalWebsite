// The link page being changed: what is saved, what is on screen, and its numbers. The page on a computer (LinkPageEditor)
// and the phone's Link page both use it, so it is read, checked and saved the same way on each.
import { useEffect, useMemo, useRef, useState } from "react";
import { LINK_PATH, cleanLinkPage, starterLinkPage, type LinkPage } from "../../../shared/linkPage";
import { newestFirst } from "../../features/site/loadCatalog";
import { adminApi } from "../api";
import { SEARCH_CONSOLE_PROPERTY } from "../googleIndex";
import { mediaApi } from "../mediaApi";
import { getOrdersCached } from "../ordersCache";
import { plainError } from "../plainError";
import { allUrls, mediaRefOf } from "../studio/mediaLibrary";
import { buildPreviewState } from "../studio/studioWorkflow";
import { cardName, linkPlaces } from "./linkCardWords";
import { linkResults, type LinkCounts } from "./linkPageResults";

export const SITE = SEARCH_CONSOLE_PROPERTY.replace("sc-domain:", "https://");
export const ADDRESS = `${SITE}${LINK_PATH}`;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** The first page, filled in from the shop. Its poster gets its smaller sizes when the media library has them. */
async function starter(pages: any[]): Promise<LinkPage> {
  const page = starterLinkPage(pages), poster = page.cards.find(c => c.photo);
  if (poster) {
    const item = (await mediaApi.list().catch(() => [])).find(i => allUrls(i).includes(poster.photo));
    if (item) poster.photoMedia = mediaRefOf(item);
  }
  return cleanLinkPage(page);
}

export function useLinkPage({ settings, loading, onSaved, say }: { settings: any; loading: boolean; onSaved: (page: LinkPage) => void; say: { done: (text: string) => void; failed: (text: string) => void } }) {
  const [shop, setShop] = useState<{ books: any[]; pages: any[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState<LinkPage | null>(null);
  const [draft, setDraft] = useState<LinkPage | null>(null);
  const [saving, setSaving] = useState(false);
  const [counts, setCounts] = useState<LinkCounts | "failed" | null>(null);
  const [orders, setOrders] = useState<any[] | null>(null);

  const load = async () => {
    setFailed(false);
    try {
      if (!settings) throw new Error("The shop's settings didn't load.");
      const [books, pages] = await Promise.all([adminApi.getAllBooks({ includePrivate: false }), adminApi.getPages()]);
      const page = settings.linkPage ? cleanLinkPage(settings.linkPage) : await starter(pages);
      setShop({ books: newestFirst(books as any[]), pages });
      setSaved(page);
      setDraft(page);
    } catch (err) { console.error("Link page:", err); setFailed(true); }
  };
  useEffect(() => { if (!loading) void load(); }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps

  // Only for a page that is on; the list never waits for them.
  const isOn = saved?.on === true;
  useEffect(() => {
    if (!isOn) return;
    let here = true;
    void Promise.all([adminApi.linkPageCounts().catch(() => "failed" as const), getOrdersCached().catch(() => null)]).then(([c, o]) => { if (here) { setOrders(o); setCounts(c); } });
    return () => { here = false; };
  }, [isOn]);

  const dirty = !!saved && !!draft && !same(draft, saved);
  const categories = settings?.design?.categories;
  const site = useMemo(() => ({ books: shop?.books || [], pages: shop?.pages || [], categories: categories || [] }), [shop, categories]);
  const places = useMemo(() => linkPlaces(site), [site]);
  const state = useMemo(() => (shop && draft ? buildPreviewState({ ...settings, linkPage: { ...draft, on: true } }, settings?.design || {}, shop.pages, shop.books) : null), [shop, draft, settings]);
  const results = useMemo(() => (counts && counts !== "failed" && saved ? linkResults(counts, orders, saved) : null), [counts, orders, saved]);

  const busy = useRef(false);
  const save = async (next: LinkPage, done: string): Promise<boolean> => {
    if (busy.current) return false;
    busy.current = true; setSaving(true);
    try {
      const kept = await adminApi.saveLinkPage(next);
      setSaved(kept); setDraft(kept); onSaved(kept);
      say.done(done);
      return true;
    } catch (err) { console.error("Link page save:", err); say.failed(plainError(err, "That didn't save. Your changes are still on screen")); return false; }
    finally { busy.current = false; setSaving(false); }
  };
  const nameOf = (id: string, book: string) => {
    if (book) return shop?.books.find(b => b.id === book)?.title || "A book that is gone";
    const card = saved?.cards.find(c => c.id === id);
    return card ? cardName(card, places) : "No longer on your page";
  };
  return { shop, failed, load, saved, draft, setDraft, saving, isOn, counts, ordersRead: !!orders, dirty, site, places, state, results, save, nameOf };
}
