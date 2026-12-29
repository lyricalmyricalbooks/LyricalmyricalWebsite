// What a shopper typed in checkout, kept for this browser tab only. No imports: the bag (on every page) uses it too.
const DRAFT_KEY = "fm_checkout_details";
type Store = { get: (key: string) => string | null; set: (key: string, value: string) => void; remove: (key: string) => void };
type Draft = { name: string; email: string; phone: string; address: Record<string, string>; billingAddress: Record<string, string> };
type Destination = { country: string; postalCode: string } | null;

/**
 * Puts back what the shopper typed earlier in this tab (going back to the bag, a reload), over the starting values.
 * A destination picked in the bag since then wins: the old street belongs to another place.
 */
export function restoreDetails<T extends Draft>(start: T, destination: Destination, store: Store): T {
  let saved: any;
  try { saved = JSON.parse(store.get(DRAFT_KEY) || "null"); } catch { return start; }
  if (!saved || typeof saved !== "object") return start;
  const fill = <V extends Record<string, any>>(base: V, from: any): V =>
    Object.fromEntries(Object.keys(base).map(key => [key, typeof base[key] === "string" && typeof from?.[key] === "string" && from[key] ? from[key] : base[key]])) as V;
  const sameDestination = JSON.stringify(saved.destination ?? null) === JSON.stringify(destination);
  return { ...fill(start, saved), address: sameDestination ? fill(start.address, saved.address) : start.address, billingAddress: fill(start.billingAddress, saved.billingAddress) };
}

/** Kept for this tab only, and forgotten once the bag is empty (the order went through). Card details are never here. */
export function keepDetails(details: Draft, destination: Destination, hasBag: boolean, store: Store): void {
  if (hasBag) store.set(DRAFT_KEY, JSON.stringify({ ...details, destination }));
  else store.remove(DRAFT_KEY);
}

/** The bag was emptied anywhere in the shop: the next order starts with a blank form. */
export function forgetDetails(): void {
  try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* storage blocked: nothing was kept */ }
}
