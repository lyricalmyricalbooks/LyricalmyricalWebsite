// The built-in parts of each shop page (the book grid, the photos & buy box, the newsletter box…) as items of the
// page's section list, so Studio can move them and put sections above or below them.
//
// A page whose list stores no part draws every part in its usual place, so untouched designs look as before. Once the
// owner moves something, the parts are stored in `design[surface].sections` as `ShopPartSection` entries.

export const PART_TYPE = "ShopPartSection";

export type PagePart = {
  id: string;
  label: string;
  /** Studio settings behind the part ("style:<group>" or "copy:<group>"). */
  target: string;
  /** Where it sits on an untouched page: before the page's sections, after them, or after the every-page sections. */
  place: "before" | "after" | "end";
  /** The design setting that hides the part (`value` is what hidden means). Parts without one are always shown. */
  hide?: { key: string; value: boolean };
  /** Said under the row when the part only shows sometimes. */
  note?: string;
};

const SHOP: PagePart[] = [
  { id: "catalog", label: "Books grid & filters", target: "style:catalogLayout", place: "after" },
  { id: "recent", label: "Recently viewed", target: "style:footer", place: "end", hide: { key: "hideRecentlyViewed", value: true }, note: "Shows after a shopper looks at books" },
  { id: "newsletter", label: "Newsletter box", target: "style:footer", place: "end", hide: { key: "hideNewsletter", value: true } },
];
const only = (id: string, label: string, target: string): PagePart[] => [{ id, label, target, place: "before" }];

const PARTS: Record<string, PagePart[]> = {
  storefront: SHOP,
  collectionPage: SHOP,
  productPage: [
    { id: "book", label: "Photos & buy box", target: "style:productCard", place: "before" },
    { id: "related", label: "Recommended books", target: "style:productPage", place: "before", hide: { key: "showRelatedProducts", value: false } },
    { id: "reviews", label: "Reviews", target: "copy:Reviews", place: "before", note: "Listed here when book details are not in tabs" },
    { id: "recent", label: "Recently viewed", target: "style:elements", place: "before", hide: { key: "showRecentlyViewed", value: false }, note: "Shows after a shopper looks at books" },
  ],
  artistPage: only("artist", "Artist & their books", "style:artistLayout"),
  artistsPage: only("artists", "List of artists", "style:artistLayout"),
  cartPage: [{ id: "checkout", label: "Checkout form", target: "style:checkout", place: "after" }],
  wishlistPage: only("wishlist", "Wishlist", "copy:Collection & wishlist pages"),
  accountPage: only("account", "Customer account", "style:accounts"),
  trackingPage: only("tracking", "Order tracking", "copy:Order tracking"),
  tradePage: only("trade", "Bookshops page", "copy:Bookshops page"),
  linkPage: only("links", "Link page", "copy:Link page"),
  page404: only("notfound", "Not-found message", "copy:Custom pages & 404"),
};

/** The parts of a page surface ("productPage~poetry" has the book page's parts). */
export const pageParts = (surface: string): PagePart[] => PARTS[surface.split("~")[0]] || [];

type Entry = { id: string; type: string; settings?: Record<string, any> };

export const isPart = (section: any): boolean => section?.type === PART_TYPE;
export const partOf = (surface: string, section: any): PagePart | undefined =>
  isPart(section) ? pageParts(surface).find(p => p.id === section.settings?.part) : undefined;

// Unique across pages: Studio finds, diffs and restores entries by id alone.
const entryId = (surface: string, part: string) => `part-${surface}-${part}`;
const entry = (surface: string, part: PagePart) => ({ id: entryId(surface, part.id), type: PART_TYPE, visible: true, settings: { part: part.id } });

/**
 * The page in drawing order. `head` is drawn above the every-page sections and `tail` below them: the "end" parts
 * (newsletter, recently viewed) stay below for as long as they are last on the page.
 */
export function composeParts<T extends Entry>(surface: string, stored: T[]): { head: T[]; tail: T[] } {
  const parts = pageParts(surface);
  if (!parts.length) return { head: stored, tail: [] };
  // A part the page does not have, or a second copy of one, is never drawn.
  const placed = new Set<string>();
  const list: T[] = [];
  for (const item of stored) {
    if (!isPart(item)) { list.push(item); continue; }
    const id = partOf(surface, item)?.id;
    if (!id || placed.has(id)) continue;
    placed.add(id);
    list.push({ ...item, id: entryId(surface, id) });
  }
  const missing = (place: PagePart["place"]) => parts.filter(p => p.place === place && !placed.has(p.id)).map(p => entry(surface, p)) as unknown as T[];
  const full = [...missing("before"), ...list, ...missing("after"), ...missing("end")];
  let at = full.length;
  while (at > 0 && partOf(surface, full[at - 1])?.place === "end") at--;
  return { head: full.slice(0, at), tail: full.slice(at) };
}

/**
 * Where a new section goes when no spot was picked. On an untouched page that is where added sections have always
 * gone (above the book grid or checkout form); once the owner arranges the page, the bottom.
 */
export function insertPoint<T extends Entry>(surface: string, list: T[]): number {
  if (!pageParts(surface).length || withoutDefaultParts(surface, list).some(isPart)) return list.length;
  const at = list.findIndex(s => isPart(s) && partOf(surface, s)?.place !== "before");
  return at < 0 ? list.length : at;
}

/** The list Studio shows: sections and built-in parts together. */
export function withParts<T extends Entry>(surface: string, stored: T[]): T[] {
  const { head, tail } = composeParts(surface, stored);
  return [...head, ...tail];
}

/** What to save: parts still in their usual places are left out, so the page keeps following the default. */
export function withoutDefaultParts<T extends Entry>(surface: string, list: T[]): T[] {
  if (!pageParts(surface).length) return list;
  const sections = list.filter(s => !isPart(s));
  const usual = withParts(surface, sections);
  const key = (s: T) => isPart(s) ? `part:${s.settings?.part}` : s.id;
  return list.length === usual.length && list.every((s, i) => key(s) === key(usual[i])) ? sections : list;
}
