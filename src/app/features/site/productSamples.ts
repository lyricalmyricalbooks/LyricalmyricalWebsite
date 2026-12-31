// What a book looks like when it is sold out, on sale, new, nearly gone, a pre-order or not out yet (31 December 2026; first
// built for the Colophon designer). While one of those is styled in Studio, the page shows it on one of the shop's own books,
// so the styling can be seen when nothing is sold out today. Only the page inside Studio ever loads this file
// (previewSample.ts); nothing here is saved, and no book changes. Pure.
import { displayPrice } from "./displayPrice";
import { shopDate } from "./preorder";

export const PRODUCT_SAMPLES = ["soldOut", "sale", "preorder", "soon", "lowStock", "choiceGone", "choices", "addOns", "giftCard", "boxSet", "tags", "emptyBag"] as const;
export type ProductSample = (typeof PRODUCT_SAMPLES)[number];
export const isProductSample = (v: unknown): v is ProductSample => (PRODUCT_SAMPLES as readonly unknown[]).includes(v);

const DAY = 86_400_000;
/** In stock, at its usual price, for sale to everyone: the state a sample starts from. */
const plain = (book: any) => ({ ...book, comingSoon: false, preorder: false, isOnSale: false, onBackorder: false, allowBackorder: false });
const withStock = (book: any, stockLevel: number) => ({ ...plain(book), stockLevel,
  ...(Array.isArray(book.variants) ? { variants: book.variants.map((v: any) => ({ ...v, stockLevel, stock: stockLevel, onBackorder: false })) } : {}) });

/** What each tag needs, on a book in its usual state. */
type Tag = (book: any, now: number) => Record<string, any>;
const onSale: Tag = (b, now) => {
  const price = displayPrice(b) || 40;
  // A book sold in editions shows no sale of its own, so the example is sold in one.
  return { variants: [], retailPrice: Math.round(price * 1.25 * 100) / 100, salePrice: price, isOnSale: true, saleStartsAt: "", saleEndsAt: shopDate(new Date(now + DAY)) };
};
const CARD_TAGS: Tag[] = [onSale, (_b, now) => ({ createdAt: new Date(now).toISOString() }), () => ({ stockLevel: 1 }), () => ({ preorder: true, publishDate: "" }), () => ({ comingSoon: true })];
const wearing = (book: any, tags: Tag[], now: number) => Object.assign(withStock({ ...book, createdAt: "" }, 20), ...tags.map(t => t(book, now)));

/** One book as it would look. `books`: the shop's others, for a set made of some of them. */
export function sampleProduct(book: any, sample: ProductSample, now = Date.now(), books: any[] = []): any {
  if (!book) return book;
  switch (sample) {
    // Not a book at all: the bag itself is drawn empty (components/CartDrawer.tsx).
    case "emptyBag": return book;
    case "soldOut": return withStock(book, 0);
    case "sale": case "tags": return wearing(book, [onSale], now);
    case "lowStock": return withStock(book, 1);
    case "preorder": return { ...withStock(book, 20), preorder: true, publishDate: shopDate(new Date(now + 2 * DAY)) };
    case "soon": return { ...withStock(book, 20), comingSoon: true, publishDate: shopDate(new Date(now + 30 * DAY)) };
    case "choices": {
      const price = displayPrice(book) || 40;
      return { ...plain(book), variants: ["Paperback", "Hardcover", "Signed copy"].map((name, i) => ({ id: `sample-${i}`, name, price: price + i * 10, stockLevel: i === 2 ? 0 : 20, stock: i === 2 ? 0 : 20 })) };
    }
    case "addOns": return { ...withStock(book, 20), productType: "", bundleItems: [], addOns: [{ id: "sample-1", label: "Gift wrap", price: 5, kind: "option" }, { id: "sample-2", label: "A note inside", price: 0, kind: "text" }] };
    case "giftCard": return { ...withStock(book, 20), bundleItems: [], productType: "giftCard" };
    case "boxSet": return { ...withStock(book, 20), productType: "", bundleItems: books.filter(b => b?.id && b.id !== book.id).slice(0, 3).map(b => ({ bookId: b.id, quantity: 1 })) };
    case "choiceGone": {
      const all = Array.isArray(book.variants) ? book.variants : [];
      if (all.length < 2) return book;
      return { ...plain(book), variants: all.map((v: any, i: number) => {
        const left = i === all.length - 1 ? 0 : Math.max(Number(v.stockLevel ?? v.stock) || 0, 20);
        return { ...v, stockLevel: left, stock: left, onBackorder: false };
      }) };
    }
  }
}

/** The shop's cards: the first one shows the sample; tags each get a card of their own (sale, new, nearly gone, pre-order,
 *  coming soon), and share cards in a shop with fewer than five books. */
export function sampleCards<T>(items: T[], sample: ProductSample, now = Date.now()): T[] {
  if (sample === "tags") {
    // Coming soon hides every other tag, so with few cards it is the one left out.
    const tags = items.length < CARD_TAGS.length ? CARD_TAGS.slice(0, 4) : CARD_TAGS;
    return items.map((b, i) => (i < tags.length ? wearing(b, tags.filter((_, t) => t % items.length === i), now) : b));
  }
  return items.map((b, i) => (i ? b : sampleProduct(b, sample, now)));
}
