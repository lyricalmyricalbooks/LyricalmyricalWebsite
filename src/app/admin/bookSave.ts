// Saving a book, the same way from the editor on a computer and from the phone app: the write, the release date carried onto
// paid pre-orders, and a live book's old web address forwarded to its new one.
import { adminApi } from "./api";
import { redirectsAfterMove } from "../features/site/redirects";
import { bookAddressMove, bookToSave } from "./bookEditorState";
import { sameValue } from "./bookStockMerge";

export type BookSays = { text: string; bad?: boolean };

/** Writes `toSave` over `loaded` (the book as the editor first showed it) and says what else happened. Throws when the book wasn't saved. */
async function write(id: string, toSave: any, loaded: any, send: () => Promise<any>, catalog: any[]): Promise<BookSays[]> {
  const says: BookSays[] = [];
  const saved: any = await send();
  // Pre-order switch or release date changed: updateBook carried the new date onto paid, unsent pre-orders.
  const sync = saved?.preorderSync;
  if (sync?.failed) says.push({ text: "Book saved, but its paid pre-orders couldn't be updated. Save again to retry.", bad: true });
  else if (sync?.updated) says.push({ text: `Release date updated on ${sync.updated} paid pre-order${sync.updated === 1 ? "" : "s"}.` });
  // A live book's new web address: forward the old one (Shopify's "Create a URL redirect"), so links people
  // already have keep working. Best effort: the book is saved either way.
  const moved = bookAddressMove(catalog, { ...loaded, id }, { ...toSave, id });
  if (moved) {
    try {
      const next = redirectsAfterMove(await adminApi.getRedirects(), moved.from, moved.to);
      if (next) await adminApi.saveRedirects(next);
      says.push({ text: `Old address ${moved.from} now forwards here.` });
    } catch {
      says.push({ text: `Book saved, but the old address couldn't be forwarded. Add ${moved.from} in Settings › General › URL redirects.`, bad: true });
    }
  }
  return says;
}

/** The whole editor: its form is complete, so a field that is gone from it was taken away on purpose. */
export const saveWholeBook = (id: string, toSave: any, loaded: any, catalog: any[]) =>
  write(id, toSave, loaded, () => adminApi.updateBook(id, toSave, loaded, { removeMissing: true }), catalog);

/** What one part of a book changed: its new values, the old ones beside them, and nothing else (the phone app saves a part at a time). */
export function changedPart(form: any, loaded: any): { now: any; was: any; fields: string[] } {
  const to = bookToSave(form), from = bookToSave(loaded);
  const fields = Object.keys({ ...from, ...to }).filter((k) => k !== "id" && !sameValue(to[k], from[k]));
  const now: any = { title: to.title }, was: any = { title: loaded.title };
  for (const k of fields) { if (k in to) now[k] = to[k]; was[k] = loaded[k] ?? null; }
  return { now, was, fields };
}
/** Saves only what that part changed. A field nobody touched is not written at all. */
export function savePart(id: string, form: any, loaded: any, catalog: any[]): Promise<BookSays[]> {
  const { now, was, fields } = changedPart(form, loaded);
  if (!fields.length) return Promise.resolve([]);
  return write(id, bookToSave(form), loaded, () => adminApi.updateBook(id, now, was, { removeMissing: true }), catalog);
}

/** A download for an e-book or an edition. digital-assets/ cannot be read from a browser (storage.rules), so the book keeps the
 *  Storage path, not a link; downloadDigitalAsset opens digital-assets/<digitalFileName> on the server (#4). */
export async function storeDownload(file: File): Promise<{ digitalFileName: string; digitalFilePath: string }> {
  const digitalFileName = `${Date.now()}-${file.name}`;
  return { digitalFileName, digitalFilePath: await adminApi.uploadStoragePath(file, `digital-assets/${digitalFileName}`) };
}
/** A new shop category, live at once. `null`: one of that name is already there. */
export async function addCategory(name: string, parentId: string, all: any[]): Promise<any | null> {
  if (all.some((c) => c.name?.toLocaleLowerCase() === name.toLocaleLowerCase())) return null;
  const category = { id: `cat-${crypto.randomUUID()}`, name, description: "", showInNav: true, ...(parentId ? { parentId } : {}) };
  await adminApi.addShopCategory(category);
  return category;
}
