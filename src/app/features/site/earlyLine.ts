// Early buying (Promote › Launches) for the bag and the book page: what the open round allows. The server decides again at
// checkout (functions/earlyAccess.js, functions/stockHolds.js); this only keeps a shopper from asking for more than they can have.
const PASS = /^[a-f0-9]{64}\.[a-f0-9]{40}$/;
export const isEarlyPass = (v: unknown): v is string => typeof v === "string" && PASS.test(v);

const whole = (v: unknown) => Math.max(0, Math.floor(Number(v)) || 0);

/** The open round while a Coming soon book can be bought early, else null. `max` 0: any number each. */
export function earlyRound(book: any): { round: string; keep: number; max: number } | null {
  const early = book?.comingSoon === true ? book.early : null;
  return early && typeof early.round === "string" && early.round ? { round: early.round, keep: whole(early.keep), max: whole(early.max) } : null;
}

/** Copies that can still go early: the stock over every edition, less what is kept for everyone else. Null when stock isn't counted. */
export function earlyCopiesLeft(book: any): number | null {
  if (!book || book.trackInventory !== true || book.allowBackorder === true) return null;
  const editions = Array.isArray(book.variants) ? book.variants : [];
  const copies = editions.length ? editions.reduce((n: number, v: any) => n + whole(v?.stockLevel ?? v?.stock), 0) : whole(book.stockLevel);
  return Math.max(0, copies - (earlyRound(book)?.keep || 0));
}

/** The most copies an early line can hold. `stockLimit` as the bag keeps it: 999 or undefined when stock isn't counted. */
export function earlyLimit(book: any, stockLimit: number | undefined, bought = 0): number | undefined {
  const max = earlyRound(book)?.max || 0, left = earlyCopiesLeft(book);
  const caps = [stockLimit === undefined || stockLimit === 999 ? Infinity : stockLimit, left ?? Infinity, max ? Math.max(0, max - bought) : Infinity];
  const least = Math.min(...caps);
  return Number.isFinite(least) ? least : stockLimit;
}
