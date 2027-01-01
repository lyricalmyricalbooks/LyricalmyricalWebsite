// Where the phone app is, read from the address bar, so the phone's own Back button, a reload and every link from an email
// or the inventory app keep working. The admin's own addresses (`#orders/<id>`, `#messages`, `#catalog/book/<id>`) open the
// phone screen for that page; screens only the phone has live at `#m/<screen>/<what>`; any page without a phone screen yet
// opens as it is, inside the phone app's frame ("page"). Pure, tested.
import { routeFromHash, searchFromHash, type AdminRoute } from "../adminRoute";

export type Place = { screen: string; arg: string; route?: AdminRoute };
export type TabId = "today" | "orders" | "books" | "people";

const decode = (v: string) => { try { return decodeURIComponent(v); } catch { return v; } };
const HOME: Place = { screen: "today", arg: "" };

/** Which part of People an admin page is. */
const PEOPLE: Record<string, string> = { messages: "messages", reviews: "reviews", customers: "buyers" };

/** Admin pages that are one phone screen. */
const OWN: Record<string, string> = { discounts: "discounts", bookshops: "shops" };

/** The phone screen for an address. `null`: not for the phone app (Studio). */
export function placeFromHash(hash: string): Place | null {
  const raw = hash.replace(/^#/, "");
  if (!raw) return HOME;
  if (/^designer\b/.test(raw)) return null;
  const search = searchFromHash(hash);
  if (search) return { screen: "find", arg: search };
  if (raw.startsWith("m/full/")) {
    const route = routeFromHash(`#${raw.slice(7)}`);
    return route ? { screen: "page", arg: raw.slice(7), route } : HOME;
  }
  if (raw.startsWith("m/")) {
    const [screen, ...rest] = raw.slice(2).split("/");
    return screen ? { screen, arg: decode(rest.join("/")) } : HOME;
  }
  const route = routeFromHash(hash);
  if (!route) return HOME;
  if (raw === "overview") return HOME;
  if (route.tab === "orders") return route.orderId ? { screen: "order", arg: route.orderId } : { screen: "orders", arg: "" };
  if (route.tab === "catalog") return route.bookId ? { screen: "book", arg: route.bookId } : { screen: "books", arg: "" };
  if (route.tab === "giftCards") return route.giftCardId ? { screen: "gift", arg: route.giftCardId } : { screen: "gifts", arg: "" };
  if (route.tab === "assistant") { const view = (route.subTab || "").replace(/^as-/, ""); return { screen: view && view !== "chat" ? `assistant-${view}` : "assistant", arg: "" }; }
  if (route.tab === "launches") return route.launchId ? { screen: "launch", arg: route.launchId } : { screen: "launches", arg: "" };
  if (OWN[route.tab] && !route.subTab) return { screen: OWN[route.tab], arg: "" };
  if (PEOPLE[route.tab]) return { screen: "people", arg: PEOPLE[route.tab] };
  return { screen: "page", arg: raw, route };
}

/** The address of one of the phone app's own screens. */
export const at = (screen: string, arg = "") => `#m/${screen}${arg ? `/${encodeURIComponent(arg)}` : ""}`;
export const orderAt = (id: string) => `#orders/${encodeURIComponent(id)}`;
export const bookAt = (id: string) => `#catalog/book/${encodeURIComponent(id)}`;
/** Everything about a book, or one part of it ("photos", "price"). */
export const bookPartAt = (id: string, part = "") => `${at("book-edit", id)}${part && `/${part}`}`;
/** A whole page of the admin, as it is on a computer, in the phone app's frame: `full("orders")`, `full("settings/payments")`. */
export const full = (page: string) => `#m/full/${page}`;

export const TAB_HASH: Record<TabId, string> = { today: "#overview", orders: "#orders", books: "#catalog", people: "#messages" };
const TAB_OF: Record<string, TabId> = { today: "today", orders: "orders", books: "books", people: "people" };
/** The dock tab a screen belongs to; none means the dock steps aside. */
export const tabOf = (p: Place): TabId | undefined => TAB_OF[p.screen];

/** Going back is a pop, one of these screens rises from the bottom, and everything else slides in. */
const RISES = new Set(["pack", "counter", "more", "find", "share", "discount-edit", "gift-new", "shop-new", "launch-new", "book-new", "assistant"]);
export const rises = (p: Place | null) => !!p && RISES.has(p.screen);

/**
 * The admin's own state changed while the phone app is open (a link inside a page): the address the phone should go to.
 * On the whole order page, moving to the next order stays on that page.
 */
export function followAdmin(current: string, next: string): { hash: string; replace: boolean } {
  if (current.startsWith("#m/full/orders/") && next.startsWith("#orders/")) return { hash: `#m/full/${next.slice(1)}`, replace: true };
  return { hash: next, replace: false };
}
