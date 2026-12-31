// The shop page's own choices (Studio › Shop page › Books): nine ways to show the books, and the pieces of that part in the
// owner's order. Nothing set = the page exactly as it always was. Kept small, because every shop page downloads it; how the
// other eight layouts and the owner's notes are drawn is ShopLooks.tsx, downloaded only when one is used (frameShapes.ts).
// The pieces come from the Colophon designer (22 December 2026) with one rule kept: the search and sort bar, the books and
// Show more always stay together, and the page title and category buttons always come before them.

export const SHOP_PAGE_LAYOUTS = ["", "list", "staggered", "ruled", "wall", "band", "rows", "line", "halves"] as const;
export type ShopPageLayout = (typeof SHOP_PAGE_LAYOUTS)[number];
export const shopPageLayout = (d: any): ShopPageLayout => ((SHOP_PAGE_LAYOUTS as readonly string[]).includes(d?.shopPageLayout) ? d.shopPageLayout : "");

export type BuiltInShopPiece = "title" | "categories" | "filter" | "cards" | "more";
export type AddedShopPiece = "text" | "collapsible" | "divider";
export type ShopPieceType = BuiltInShopPiece | AddedShopPiece;
export type ShopPiece = { id: string; type: ShopPieceType; hidden?: boolean; settings?: Record<string, any> };

export const DEFAULT_SHOP_PIECES: ShopPiece[] = (["title", "categories", "filter", "cards", "more"] as const).map(type => ({ id: type, type }));
const BUILT_IN = new Set<string>(DEFAULT_SHOP_PIECES.map(p => p.type));
const ADDED = new Set<string>(["text", "collapsible", "divider"]);
const ABOVE: string[] = ["title", "categories"], TOGETHER: ShopPieceType[] = ["filter", "cards", "more"];
export const MAX_SHOP_PIECES = 30;
export const isBuiltInShopPiece = (type: string): type is BuiltInShopPiece => BUILT_IN.has(type);

/** Any list put into an order the page can have (see the top). The very same list comes back when it is fine. */
export function orderShopPieces(list: ShopPiece[]): ShopPiece[] {
  const find = (type: ShopPieceType) => list.find(p => p.type === type) || DEFAULT_SHOP_PIECES.find(p => p.type === type)!;
  const at = list.findIndex(p => p.type === "cards"), cut = at < 0 ? list.length : at;
  const loose = (p: ShopPiece) => !TOGETHER.includes(p.type);
  const after = list.slice(cut).filter(loose);
  // A title or the buttons dropped below the books land right above them; one missing from the list goes to its usual place.
  let top = [...list.slice(0, cut).filter(loose), ...after.filter(p => ABOVE.includes(p.type))];
  if (!top.some(p => p.type === "title")) top = [find("title"), ...top];
  if (!top.some(p => p.type === "categories")) {
    const i = top.findIndex(p => p.type === "title") + 1;
    top = [...top.slice(0, i), find("categories"), ...top.slice(i)];
  }
  const out = [...top, ...TOGETHER.map(find), ...after.filter(p => !ABOVE.includes(p.type))];
  return out.length === list.length && out.every((p, i) => p === list[i]) ? list : out;
}

/** The pieces to draw: unknown types and second copies dropped, every built-in piece present. Only the title and the owner's
 *  own pieces hide here; the buttons, the bar and Show more keep the one switch each they always had. */
export function shopPieces(design: any): ShopPiece[] {
  const saved = design?.shopPieces;
  if (!Array.isArray(saved) || !saved.length) return DEFAULT_SHOP_PIECES;
  const seen = new Set<string>(), out: ShopPiece[] = [];
  for (const raw of saved.slice(0, MAX_SHOP_PIECES)) {
    const own = ADDED.has(raw?.type);
    if (!own && !BUILT_IN.has(raw?.type)) continue;
    const id = own ? String(raw.id || `${raw.type}-${out.length}`) : raw.type;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ id, type: raw.type, ...(raw.hidden && (own || raw.type === "title") ? { hidden: true } : {}), ...(raw.settings && typeof raw.settings === "object" ? { settings: raw.settings } : {}) });
  }
  return orderShopPieces(out);
}

/** Whether this shop page draws something from ShopLooks.tsx. */
export const wantsShopLooks = (look: any): boolean => shopPageLayout(look) !== "" || (Array.isArray(look?.shopPieces) && shopPieces(look).some(p => ADDED.has(p.type)));
