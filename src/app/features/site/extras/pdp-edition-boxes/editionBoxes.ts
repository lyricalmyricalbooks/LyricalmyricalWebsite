// Editions as big buttons on the book page (Studio › Book page › Edition choices). Display only: the server prices the order.
import { catalogUnitPrice } from "../../../../CartContext";
import { quickAddChoice } from "../../buyable";

const stockOf = (v: any) => Number(v?.stockLevel ?? v?.stock ?? 0);
/** The same reading Add to bag uses: no copies left means it can't be added. */
export const editionOut = (v: any) => stockOf(v) <= 0;
const priceOf = (book: any, v: any) => { const n = catalogUnitPrice(book, v); return Number.isFinite(n) ? n : Number.MAX_VALUE; };

/** Cheapest first, equal prices in the owner's order. */
export const editionsByPrice = (book: any): any[] =>
  [...(book?.variants || [])].map((v, i) => ({ v, i })).sort((a, b) => priceOf(book, a.v) - priceOf(book, b.v) || a.i - b.i).map(x => x.v);

/** The edition already chosen when the page opens: the cheapest one that can be bought, so the price shown above is the one picked. */
export const firstEdition = (book: any): any =>
  editionsByPrice(book).find(v => !editionOut(v) && Number.isFinite(catalogUnitPrice(book, v))) || quickAddChoice(book).variant || book?.variants?.[0] || null;
