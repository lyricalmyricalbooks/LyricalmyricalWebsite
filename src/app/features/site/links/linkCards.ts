// What each card of the link page shows right now, worked out from the shop's own books and pages (pure). The card only
// says which things; titles, covers, prices and stock always come from the shop, so an old card can't show an old price
// or lead to a page that is gone.
import { NEWEST_PRODUCTS, type LinkCard } from "../../../../shared/linkPage";
import { comingSoonActive } from "../comingSoon";
import { isLiveBook } from "../liveBook";
import { isGiftCardProduct } from "../promotions";

export const bookKey = (book: any): string => String(book?.slug || book?.id || "");
export const bookLink = (book: any): string => `/books/${encodeURIComponent(bookKey(book))}`;
/** A tracked book with none left; a book that doesn't count its copies never sells out. */
export const isSoldOut = (book: any): boolean => !comingSoonActive(book) && Number(book?.stockLevel ?? 999) <= 0;

const pathOf = (to: string) => { try { return decodeURIComponent(to.split(/[?#]/)[0]); } catch { return to; } };

/** The book a card opens: undefined = the card doesn't open a book, null = the book is gone or not on sale yet. */
export function linkedBook(to: string, books: any[]): any | null | undefined {
  const key = pathOf(to).match(/^\/books\/([^/]+)\/?$/)?.[1];
  if (!key) return undefined;
  return (books || []).find(b => (b.slug === key || b.id === key) && isLiveBook(b)) ?? null;
}

/** False for a page of the shop that isn't published any more. Policy pages are written elsewhere, so they always count. */
export function opensSomething(to: string, books: any[], pages: any[]): boolean {
  if (!to) return false;
  if (linkedBook(to, books) === null) return false;
  const page = pathOf(to).match(/^\/page\/([^/]+)\/?$/)?.[1];
  return !page || page.startsWith("policy-") || (pages || []).some(p => p.slug === page && (!p.status || p.status === "published"));
}

/** The books card: the ones picked, in order, or the newest. Sold out, hidden and coming-soon books make room for the
 *  next, and the newest never repeat `above`, the book on the big card. Books arrive newest first (useSiteData). */
export function cardBooks(card: Pick<LinkCard, "items">, books: any[], above?: string): any[] {
  const ready = (books || []).filter(b => b?.id && isLiveBook(b) && !comingSoonActive(b) && !isSoldOut(b));
  if (card.items.length) return card.items.flatMap(id => ready.find(b => b.id === id) ?? []);
  return ready.filter(b => !isGiftCardProduct(b) && b.id !== above).slice(0, NEWEST_PRODUCTS);
}

/** Another website or an email the owner gave no words for: "example.com". */
export const plainAddress = (to: string): string => (to.startsWith("/") ? "" : to.replace(/^(https:\/\/(www\.)?|mailto:)/i, "").replace(/[/?#].*$/, ""));
