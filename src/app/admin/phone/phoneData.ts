// What the phone screens read: the same orders and books the rest of the admin uses (ordersCache.ts, api.ts), held once and
// shared by every screen. Nothing is written here: screens change things through adminApi and then call `reloadOrder`.
import { useEffect, useSyncExternalStore } from "react";
import { adminApi } from "../api";
import { getOrdersCached, peekOrders } from "../ordersCache";
import { patchOrdersCache } from "../Orders";

type Load<T> = { value: T | null; failed: boolean };
type State = { orders: Load<any[]>; books: Load<any[]>; authors: Record<string, string>; at: number };

const REFRESH_MS = 60_000;
let state: State = { orders: { value: null, failed: false }, books: { value: null, failed: false }, authors: {}, at: 0 };
const ears = new Set<() => void>();
const set = (patch: Partial<State>) => { state = { ...state, ...patch }; ears.forEach((f) => f()); };
const hear = (f: () => void) => { ears.add(f); return () => { ears.delete(f); }; };
const useStore = () => useSyncExternalStore(hear, () => state, () => state);

export async function loadOrders(force = false): Promise<void> {
  try {
    const orders = await getOrdersCached(force ? { maxAgeMs: 0 } : {});
    set({ orders: { value: orders, failed: false }, at: Date.now() });
  } catch { set({ orders: { value: state.orders.value, failed: true } }); }
}
let booksOnTheWay: Promise<void> | null = null;
export function loadBooks(): Promise<void> {
  booksOnTheWay ||= adminApi.getAllBooks()
    .then((value: any[]) => set({ books: { value, failed: false } }))
    .catch(() => set({ books: { value: state.books.value, failed: true } }))
    .finally(() => { booksOnTheWay = null; });
  return booksOnTheWay;
}
/** Reads one order again after something changed it, and keeps every list in step. */
export async function reloadOrder(id: string): Promise<any | null> {
  const order = await adminApi.getOrderById(id);
  if (order) { patchOrdersCache(order); set({ orders: { value: peekOrders() || patchOrdersCache(order), failed: false } }); }
  return order;
}
/** An order a screen read by itself (an older one that isn't in the recent list). */
export const keepOrder = (order: any) => { if (order) { const list = patchOrdersCache(order); set({ orders: { value: peekOrders() || list, failed: false } }); } };
/** Forget everything (signing out, and between tests). */
export const forgetPhoneData = () => set({ orders: { value: null, failed: false }, books: { value: null, failed: false }, authors: {}, at: 0 });

/** The orders, read again each minute while the phone app is on screen. */
export function useOrders(): { orders: any[]; ready: boolean; failed: boolean } {
  const s = useStore();
  useEffect(() => {
    if (!s.orders.value || Date.now() - state.at > REFRESH_MS) void loadOrders();
  }, []);
  return { orders: s.orders.value || [], ready: !!s.orders.value, failed: s.orders.failed && !s.orders.value };
}
/** One clock for the whole phone app (PhoneAdmin starts it). */
export function useOrderRefresh() {
  useEffect(() => {
    const again = () => { if (!document.hidden && Date.now() - state.at > REFRESH_MS) void loadOrders(); };
    const timer = window.setInterval(again, REFRESH_MS);
    document.addEventListener("visibilitychange", again);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", again); };
  }, []);
}
export function useBooks(): { books: any[]; ready: boolean; failed: boolean } {
  const s = useStore();
  useEffect(() => { if (!s.books.value) void loadBooks(); }, []);
  return { books: s.books.value || [], ready: !!s.books.value, failed: s.books.failed && !s.books.value };
}
export function useAuthors(): Record<string, string> {
  const s = useStore();
  useEffect(() => {
    if (Object.keys(s.authors).length) return;
    adminApi.getAuthors().then((list: any[]) => set({ authors: Object.fromEntries(list.map((a) => [a.id, a.name || ""])) })).catch(() => {});
  }, []);
  return s.authors;
}
