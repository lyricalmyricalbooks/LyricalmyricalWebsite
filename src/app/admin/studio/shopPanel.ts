// "Books" on the shop page in the new screen (31 December 2026; first built for the Colophon designer): its nine layouts, how
// many books sit in a row, and its pieces as an owner sees them. The pieces are `shopPieces` (features/site/shopPage.ts); the
// category buttons, the search bar and Show more keep the one older switch each, so the eye here writes that. Pure.
import { cardPricePlace, type PricePlace } from "../../features/site/cardTypography";
import { catalogPageSize } from "../../features/site/catalogPaging";
import { writeDesignValue } from "../../features/site/designModel";
import { showShopFilterBar } from "../../features/site/shopFilterBar";
import { isBuiltInShopPiece, MAX_SHOP_PIECES, orderShopPieces, shopPageLayout, shopPieces, type AddedShopPiece, type ShopPageLayout, type ShopPiece } from "../../features/site/shopPage";
import { resolveMainDesign } from "../../features/site/surfaceDesign";
import type { ElementRef } from "./elementCatalog";

/** "main", "add", or the id of a piece. */
export type ShopView = string;

const NAMES: Record<string, string> = {
  title: "Page title", categories: "Category buttons", filter: "Search and sort", cards: "Book cards", more: "Show more button",
  text: "Short note", collapsible: "Fold-out note", divider: "Line",
};
export const shopPieceName = (type: string): string => NAMES[type] || "Piece";
/** The PIECE_SETTINGS entry behind a view; the owner's own notes have none. */
export const shopSettingsId = (type: string | undefined): string => (!type ? "shopMain" : isBuiltInShopPiece(type) ? `shop${type[0].toUpperCase()}${type.slice(1)}` : "");

/** The shop page's settings as shoppers get them. `category`: on one category's page. */
export const shopLook = (design: any, category = false): any => resolveMainDesign(design, true, category);
export const shopPieceList = (design: any): ShopPiece[] => shopPieces(shopLook(design));
export const writeShopPieces = (design: any, next: ShopPiece[] | undefined): any => writeDesignValue(design, "shopPieces", next, { surface: "storefront" });
export const ownShopOrder = (design: any): boolean => Array.isArray(design?.storefront?.shopPieces);

const filterShown = (look: any): boolean => look?.showCatalogControls ?? look?.catalogLayoutStyle === "modern";
export function shopPieceHidden(look: any, piece: ShopPiece): boolean {
  if (piece.type === "categories") return !showShopFilterBar(look) && !look?.showCategoryChips;
  if (piece.type === "filter") return !filterShown(look);
  if (piece.type === "more") return catalogPageSize(look) === 0;
  return piece.type !== "cards" && Boolean(piece.hidden);
}
const words = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");
/** What a piece is now, in a few words under its name. */
export function shopPieceValue(look: any, piece: ShopPiece): string {
  if (shopPieceHidden(look, piece)) return "Hidden";
  const s = piece.settings || {};
  switch (piece.type) {
    case "title": return words(look?.catalogHeading) || "The category’s name";
    case "categories": return showShopFilterBar(look) ? (look?.showCategoryChips ? "Beside the title, and in a row" : "Beside the title") : "In a row";
    case "filter": return "Above the books";
    case "cards": return SHOP_LAYOUTS.find(l => l.id === shopPageLayout(look))!.label;
    case "more": return `After ${catalogPageSize(look)} books`;
    case "text": return words(s.text) || "No words yet";
    case "collapsible": return words(s.heading) || "No words yet";
    default: return "";
  }
}

const together = (p: ShopPiece) => p.type === "filter" || p.type === "cards" || p.type === "more";
/** The search bar, the books and Show more travel as one, so they have no grip. */
export const shopPieceFixed = together;
const same = (a: ShopPiece[], b: ShopPiece[]) => a.length === b.length && a.every((p, i) => p.id === b[i].id);
/** The rows of "Pieces, in order" after one was dragged. The same list comes back when the page can't have that order. */
export function reorderShopPieces(list: ShopPiece[], ids: string[]): ShopPiece[] {
  const named = ids.flatMap(id => list.find(p => p.id === id) || []);
  const out = orderShopPieces([...named, ...list.filter(p => !named.includes(p))]);
  return same(out, list) ? list : out;
}

/** Show or hide a piece, through the one switch it has. */
export function toggleShopPiece(design: any, id: string): any {
  const list = shopPieceList(design), look = shopLook(design), piece = list.find(p => p.id === id);
  if (!piece || piece.type === "cards") return design;
  const set = (d: any, key: string, value: any) => writeDesignValue(d, key, value, "all");
  const show = shopPieceHidden(look, piece);
  if (piece.type === "filter") return set(design, "showCatalogControls", show);
  if (piece.type === "more") return set(design, "catalogPageSize", show ? 24 : 0);
  if (piece.type === "categories") {
    // Which of the two kinds was showing is remembered, so showing them again brings the same one back.
    const was = piece.settings?.was;
    if (show) return was === "bar" || was === "both" ? set(was === "both" ? set(design, "showCategoryChips", true) : design, "showShopFilterBar", true) : set(design, "showCategoryChips", true);
    const now = showShopFilterBar(look) ? (look.showCategoryChips ? "both" : "bar") : "chips";
    const off = set(set(design, "showShopFilterBar", false), "showCategoryChips", false);
    return now === "chips" && !was ? off : writeShopPieces(off, list.map(p => (p === piece ? { ...p, settings: { ...p.settings, was: now } } : p)));
  }
  return writeShopPieces(design, list.map(p => (p === piece ? (({ hidden: _h, ...rest }) => (show ? rest : { ...rest, hidden: true }))(p) : p)));
}

const freshId = (list: ShopPiece[], type: string) => { let n = 1; while (list.some(p => p.id === `${type}-${n}`)) n++; return `${type}-${n}`; };
const NEW_WORDS: Record<AddedShopPiece, Record<string, any>> = {
  text: { text: "Write a line or two for shoppers here.", box: true },
  collapsible: { heading: "Good to know", body: "Write the longer answer here." },
  divider: {},
};
/** A new piece goes right above the books, under the title and the buttons. */
export function addShopPiece(list: ShopPiece[], type: AddedShopPiece): { list: ShopPiece[]; id: string } {
  if (list.length >= MAX_SHOP_PIECES) return { list, id: "" };
  const id = freshId(list, type), at = list.findIndex(p => p.type === "filter");
  return { list: [...list.slice(0, at), { id, type, settings: { ...NEW_WORDS[type] } }, ...list.slice(at)], id };
}
export const updateShopPiece = (list: ShopPiece[], id: string, patch: Record<string, any>): ShopPiece[] =>
  list.map(p => (p.id === id ? { ...p, settings: { ...p.settings, ...patch } } : p));
export const removeShopPiece = (list: ShopPiece[], id: string): ShopPiece[] => list.filter(p => p.id !== id || isBuiltInShopPiece(p.type));

// ── Layouts and cards ─────────────────────────────────────────────────────────────────────
export const SHOP_LAYOUTS: { id: ShopPageLayout; art: string; label: string }[] = [
  { id: "", art: "grid", label: "Grid" }, { id: "list", art: "list", label: "List" },
  { id: "staggered", art: "staggered", label: "Staggered" }, { id: "ruled", art: "ruled", label: "Lined" },
  { id: "wall", art: "wall", label: "Wall" }, { id: "band", art: "band", label: "Colour bands" },
  { id: "rows", art: "rows", label: "Big list" }, { id: "line", art: "line", label: "On a line" },
  { id: "halves", art: "halves", label: "Two halves" },
];
/** One book per line: nothing about rows, photo shapes or where the price sits applies. */
export const oneInARow = (look: any): boolean => ["list", "rows", "halves"].includes(shopPageLayout(look));
/** The layout sets the photo's shape itself. */
export const ownPhotoShape = (look: any): boolean => !["", "list", "staggered", "ruled"].includes(shopPageLayout(look));
/** The same standard numbers as the page draws (MainSite.tsx). */
export const booksInRow = (look: any): number => Math.max(2, Math.min(6, Number(look?.productColumnsDesktop ?? (look?.catalogLayoutStyle !== "modern" ? 3 : 4)) || 3));
export const booksInRowPhone = (look: any): number => Math.max(1, Math.min(3, Number(look?.productColumnsMobile ?? 1) || 1));

export type PhotoShape = "square" | "tall" | "taken";
export const PHOTO_SHAPES: { id: PhotoShape; label: string; settings: Record<string, string> }[] = [
  { id: "square", label: "Square", settings: { imageAspectRatio: "1:1", catalogImageFit: "cover" } },
  { id: "tall", label: "Tall", settings: { imageAspectRatio: "3:4", catalogImageFit: "cover" } },
  // The frame keeps its shape and the whole photo fits inside it, never cropped.
  { id: "taken", label: "As taken", settings: { catalogImageFit: "contain" } },
];
export function photoShape(look: any): PhotoShape | null {
  if (look?.catalogImageFit === "contain") return "taken";
  const [w, h] = String(look?.imageAspectRatio || (look?.catalogLayoutStyle !== "modern" ? "1:1" : "3:4")).split(":").map(Number);
  return w === h ? "square" : w < h ? "tall" : null;
}
export const PRICE_PLACES: { id: PricePlace; label: string }[] = [{ id: "", label: "Side by side" }, { id: "below", label: "Below the name" }];
export const pricePlace = cardPricePlace;

/** Where the category buttons sit: beside the title, or in a row of their own. */
export type ButtonsPlace = "beside" | "row";
export const buttonsPlace = (look: any): ButtonsPlace | null => {
  const bar = showShopFilterBar(look), chips = !!look?.showCategoryChips;
  return bar && !chips ? "beside" : chips && !bar ? "row" : null;
};
export const placeButtons = (design: any, place: ButtonsPlace): any =>
  writeDesignValue(writeDesignValue(design, "showShopFilterBar", place === "beside", "all"), "showCategoryChips", place === "row", "all");

// ── Which view a click on the page opens ──────────────────────────────────────────────────
export const isShopSurface = (surface: string): boolean => surface === "storefront" || surface.split("~")[0] === "collectionPage";
/** Only what stands inside one of the part's pieces: a book card in "Recently viewed" keeps its own settings. */
export const shopViewOf = (el: ElementRef | null | undefined): ShopView | null => el?.shopView || el?.piece || null;
/** What is outlined on the page while a view is open, best first. */
export const SHOP_LABELS_OF: Record<string, string[]> = {
  main: ["Product grid"], title: ["Catalog heading", "Category banner"], categories: ["Shop filter bar", "Category chips"], filter: ["Search, sort & stock bar"], cards: ["Product grid"], more: ["Show more books"],
};
