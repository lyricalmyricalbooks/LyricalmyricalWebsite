// "Photos and buying" on a book's page in the new screen (31 December 2026; first built for the Colophon designer): its four
// layouts, and the pieces beside the photos as an owner sees them. The pieces are the older `productInfoBlocks` list
// (features/site/productBlocks.ts), written to the page's own surface so another book page layout keeps its own. Pure.
import { withThemeDefaults } from "../../features/site/themeDefaults";
import { addBlock, isBuiltIn, isRequired, MAX_PRODUCT_BLOCKS, productBlocks, removeBlock, toggleBlock, type CustomBlockType, type ProductBlock } from "../../features/site/productBlocks";
import { writeDesignValue } from "../../features/site/designModel";
import { displayValue } from "../../features/site/dynamicSources";
import { photosOnTop } from "../../features/site/productPageStyle";
import { resolveProductDesign } from "../../features/site/surfaceDesign";
import { parseAltSurface } from "../../features/site/templateAlternates";
import type { ElementRef } from "./elementCatalog";

/** "main", "add", "photos", "bundle", the id of a piece, or a row under the book: "related", "reviews", "recent". */
export type BookView = string;
export const BOOK_ROWS = ["related", "reviews", "recent"] as const;
export const isBookRow = (view: string): boolean => (BOOK_ROWS as readonly string[]).includes(view);
export const isBookSurface = (surface: string): boolean => surface === "productPage" || parseAltSurface(surface)?.base === "productPage";
/** The page every book uses changes the whole shop; another layout keeps its changes to itself. */
export const bookScope = (surface: string): "all" | { surface: string } => (surface === "productPage" ? "all" : { surface });

const NAMES: Record<string, string> = {
  main: "Photos and buying", photos: "Photos", tag: "Category label", heading: "Title and author", price: "Price and stock", formats: "Editions", boxSet: "What is in the set", addOns: "Extras",
  giftCard: "Gift card details", buy: "Add to bag", backInStock: "Back-in-stock sign-up", details: "Description", bundle: "Bought together",
  related: "Recommended books", reviews: "Reviews", recent: "Recently viewed",
  text: "Short note", collapsible: "Fold-out note", badge: "Badge", lookInside: "Look inside", customField: "A detail of the book", divider: "Line",
};
export const bookPieceName = (type: string): string => NAMES[type] || "Piece";
/** The PIECE_SETTINGS entry behind a view; the owner's own pieces have none. */
export const bookSettingsId = (type: string): string => (isBuiltIn(type) || ["main", "photos", "bundle"].includes(type) || isBookRow(type) ? `book${type[0].toUpperCase()}${type.slice(1)}` : "");

export const bookLook = (design: any, surface: string): any => withThemeDefaults(resolveProductDesign(design, surface));
export const bookPieceList = (design: any, surface: string): ProductBlock[] => productBlocks(bookLook(design, surface));
export const writeBookPieces = (design: any, surface: string, next: ProductBlock[] | undefined): any => writeDesignValue(design, "productInfoBlocks", next, { surface });
export const ownBookOrder = (design: any, surface: string): boolean => Array.isArray(design?.[surface]?.productInfoBlocks);
/** A piece by its id, or a built-in one by its kind: a saved list may have given it another id. */
export const findBookPiece = (list: ProductBlock[], id: string): ProductBlock | undefined => list.find(b => b.id === id) || (isBuiltIn(id) ? list.find(b => b.type === id) : undefined);

// ── Pieces ────────────────────────────────────────────────────────────────────────────────
/** Built-in pieces only some books have: in one fold of their own, under the everyday ones. */
const SOMETIMES: Record<string, string> = {
  boxSet: "On sets of books", addOns: "On books that have them", giftCard: "On gift cards", backInStock: "When sold out",
};
export const isSometimes = (type: string): boolean => type in SOMETIMES;
export const sometimesHint = (type: string): string => SOMETIMES[type] || "";
/** The description sits in its tabs or rows under the buy box, wherever it is in the list, unless the details are plain sections. */
export const detailsApart = (look: any): boolean => (look?.productDetailsLayout || "tabs") !== "sections";

/** An older switch that hides the same piece. */
const SWITCH: Record<string, string> = { tag: "pdpShowTag", backInStock: "showBackInStock" };
export const bookPieceHidden = (look: any, b: ProductBlock): boolean => Boolean(b.hidden) || (b.type in SWITCH && look?.[SWITCH[b.type]] === false);
export const canHide = (b: ProductBlock, apart: boolean): boolean => !isRequired(b.type) && b.type !== "divider" && !(apart && b.type === "details");
/** Show or hide a piece. Showing one also turns its older switch back on, so it is really there. */
export function toggleBookPiece(design: any, surface: string, id: string): any {
  const look = bookLook(design, surface), list = productBlocks(look), b = findBookPiece(list, id);
  if (!b || !canHide(b, false)) return design;
  if (!bookPieceHidden(look, b)) return writeBookPieces(design, surface, toggleBlock(list, b.id));
  const on = b.type in SWITCH && look[SWITCH[b.type]] === false ? writeDesignValue(design, SWITCH[b.type], true, bookScope(surface)) : design;
  return b.hidden ? writeBookPieces(on, surface, toggleBlock(list, b.id)) : on;
}

const words = (v: unknown) => String(displayValue(v) || "").replace(/\s+/g, " ").trim();
/** What a piece is now, in a few words under its name. */
export function bookPieceValue(look: any, b: ProductBlock): string {
  if (bookPieceHidden(look, b)) return "Hidden";
  const s = b.settings || {};
  switch (b.type) {
    case "formats": return "Some books";
    case "price": return look?.pdpShowStock === false ? "Price only" : "";
    case "buy": return words(look?.addToBagLabel);
    case "details": return ({ sections: "One under another", accordions: "Folded rows" } as Record<string, string>)[look?.productDetailsLayout] || "Tabs";
    case "text": return words(s.bold || s.text) || "No words yet";
    case "collapsible": return words(s.heading) || "No words yet";
    case "badge": return words(s.label) || "No words yet";
    case "lookInside": return s.link ? words(s.label) || "No words yet" : "Needs somewhere to go";
    case "customField": return s.fieldKey ? words(s.label) || "Shown when the book has it" : "Choose a detail";
    default: return "";
  }
}

/** An everyday piece with the sometimes-pieces that travel with it: extras stay right before Add to bag, wherever it goes. */
type Unit = { head: ProductBlock; blocks: ProductBlock[] };
function units(list: ProductBlock[]): Unit[] {
  const out: Unit[] = [];
  let waiting: ProductBlock[] = [];
  for (const b of list) {
    if (b.type === "backInStock" && out.length && !waiting.length) out[out.length - 1].blocks.push(b);
    else if (isSometimes(b.type)) waiting.push(b);
    else { out.push({ head: b, blocks: [...waiting, b] }); waiting = []; }
  }
  if (waiting.length && out.length) out[out.length - 1].blocks.push(...waiting);
  return out;
}
const flat = (list: Unit[]) => list.flatMap(u => u.blocks);
/** The rows of "Pieces, in order", top to bottom. */
export const bookPieceRows = (list: ProductBlock[], apart: boolean): ProductBlock[] => units(list).map(u => u.head).filter(b => !(apart && b.type === "details"));
/** The list after its rows were dragged into a new order (`ids`, top to bottom); anything not named keeps its place at the end. */
export function reorderBookPieces(list: ProductBlock[], ids: string[]): ProductBlock[] {
  const all = units(list), named = ids.flatMap(id => all.find(u => u.head.id === id) || []);
  const next = flat([...named, ...all.filter(u => !named.includes(u))]);
  return next.every((b, i) => b === list[i]) ? list : next;
}
/** A new piece goes right after Add to bag (and its sign-up box): seen at once, and above the description. */
export function addBookPiece(list: ProductBlock[], type: CustomBlockType | "divider"): { list: ProductBlock[]; id: string } {
  if (list.length >= MAX_PRODUCT_BLOCKS) return { list, id: "" };
  const all = units(list), at = all.findIndex(u => u.head.type === "buy");
  return addBlock(list, type, at < 0 ? list.length : flat(all.slice(0, at + 1)).length);
}
export const removeBookPiece = removeBlock;

// ── Layouts ───────────────────────────────────────────────────────────────────────────────
export type BookLayout = "left" | "right" | "top" | "column";
export const BOOK_LAYOUTS: { id: BookLayout; label: string }[] = [
  { id: "left", label: "Photo on the left" }, { id: "right", label: "Photo on the right" }, { id: "top", label: "Big photo on top" }, { id: "column", label: "Photos in a column" },
];
export function bookLayout(look: any): BookLayout {
  if (photosOnTop(look)) return "top";
  if (look?.productImageLayout === "stack") return "column";
  return look?.productContentPosition === "left" ? "right" : "left";
}
/** The settings a layout stands for. Colours, words and pieces are never touched. */
export const layoutSettings = (look: any, layout: BookLayout): Record<string, string> => ({
  productContentPosition: layout === "right" ? "left" : layout === "top" ? "below" : "right",
  productImageLayout: layout === "column" ? "stack" : look?.productImageLayout === "grid" ? "grid" : "slider",
});
export const pickBookLayout = (design: any, surface: string, layout: BookLayout): any =>
  Object.entries(layoutSettings(bookLook(design, surface), layout)).reduce((d, [key, value]) => writeDesignValue(d, key, value, bookScope(surface)), design);
/** How the photos are shown beside the buying part; the column is a layout of its own. */
export const PHOTO_WAYS = [{ id: "slider", label: "One at a time" }, { id: "grid", label: "All at once" }] as const;

// ── Which view a click on the page opens ──────────────────────────────────────────────────
const LABEL_VIEW: Record<string, BookView> = {
  "Buy card": "main", Breadcrumb: "main", "Back link": "main", "Sticky add-to-bag bar": "main", "Product photos": "photos", "Photo thumbnails": "photos", "Enlarged photo viewer": "photos",
  "Product details tabs": "details", "Back-in-stock signup": "backInStock", "Coming soon signup": "buy",
};
const REGION_VIEW: [RegExp, BookView][] = [
  [/^productAddOns/, "addOns"], [/^productBoxSet/, "boxSet"], [/^productGiftCardForm/, "giftCard"], [/^productBundle/, "bundle"], [/^product(Description|Specs|ArtistBio|Policies)$/, "details"],
  [/^product(OldPrice|SaveBadge|SaleEnds|TaxNote)$/, "price"], [/^product(EarlyAccess|PaymentIcons|InBag|FreeShipping|ShipBy|Pickup|AskQuestion)/, "buy"],
  [/^productReviews/, "reviews"], [/^related/, "related"], [/^recent/, "recent"],
];
type Spot = Pick<ElementRef, "label" | "region" | "piece" | "bookView" | "target">;
export function bookViewOf(el: Spot | null | undefined): BookView | null {
  if (!el || el.bookView === "own") return null;
  return el.bookView || (el.region && REGION_VIEW.find(([re]) => re.test(el.region!))?.[1]) || el.piece || LABEL_VIEW[el.label] || PIECE_LABELS[el.label] || null;
}
/** The page's own names for the pieces, which open the piece and are not parts inside it. */
const PIECE_LABELS: Record<string, BookView> = { "Category label": "tag", "Title and author": "heading", "Product title & price": "heading", "Price and stock": "price", "Edition choices": "formats", "Add to bag": "buy", "Buy it now button": "buy" };
/** What is outlined on the page while a view is open, best first. */
export const BOOK_LABELS_OF: Record<string, string[]> = {
  main: ["Buy card"], photos: ["Product photos"], tag: ["Category label"], heading: ["Title and author"], price: ["Price and stock"], formats: ["Edition choices"], buy: ["Add to bag"], backInStock: ["Back-in-stock signup"], details: ["Product details tabs"],
};
/** Parts of the page drawn inside a view that keep settings of their own (room around it, colours, sizes). */
export const isInnerPart = (item: { label: string; region: string }, view: BookView): boolean => Boolean(item.region) && bookViewOf({ ...item, target: "" }) === view;
