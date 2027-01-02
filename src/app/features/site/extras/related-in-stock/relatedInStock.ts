// The suggested-books row under a book (Studio › Book page): books people can buy come first, and when every book in
// the row can be bought it says so. A row the owner picked by hand keeps its books and only changes their order.
import type { Book } from "../../types";
import { quickAddChoice } from "../../buyable";
import { relatedRow } from "../../relatedArtist";

const buyable = (book: any) => quickAddChoice(book).inStock;

export function relatedInStockRow(book: any, catalog: Book[], options: { byArtist?: boolean; inStock?: boolean; limit?: number }): { books: Book[]; artist?: string; allInStock: boolean } {
  const { inStock, limit = 4, ...rest } = options;
  const row = relatedRow(book, catalog, { ...rest, limit: inStock ? catalog.length : limit });
  if (!inStock) return { ...row, allInStock: false };
  // A hand-picked row still stops at the first four the owner chose.
  const from = Array.isArray(book?.relatedBookIds) ? row.books.slice(0, limit) : row.books;
  const books = [...from.filter(buyable), ...from.filter(b => !buyable(b))].slice(0, limit);
  return { ...row, books, allInStock: books.length > 0 && books.every(buyable) };
}
