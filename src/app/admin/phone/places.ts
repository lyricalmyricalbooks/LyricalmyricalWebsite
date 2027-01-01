// Every place in the admin, in the words someone would look for: Find and "Everything else" both read this list.
import type { IconName } from "./icons";
import { at, full } from "./phoneRoute";

export type PlaceLink = { t: string; icon: IconName; to: string; /** Other words for it. */ also?: string };
export const GROUPS: Array<{ title: string; items: PlaceLink[] }> = [
  { title: "Selling", items: [
    { t: "Hand over", icon: "truck", to: at("counter"), also: "counter post office carrier parcels shipped labels" },
    { t: "Bookshops", icon: "shop", to: "#bookshops", also: "trade wholesale invoice accounts" },
    { t: "Discounts", icon: "percent", to: "#discounts", also: "code coupon sale offer automatic" },
    { t: "Gift cards", icon: "gift", to: "#gift-cards", also: "voucher balance" },
    { t: "Launches", icon: "rocket", to: "#launches", also: "preorder release new book" },
    { t: "Stock", icon: "tally", to: "#inventory", also: "inventory copies count reprint" },
  ] },
  { title: "Being found", items: [
    { t: "Numbers", icon: "chart", to: at("numbers"), also: "analytics sales report overview" },
    { t: "Visitors", icon: "eye", to: "#overview/visitors", also: "traffic where from country" },
    { t: "On Google", icon: "search", to: "#seo", also: "seo search words" },
    { t: "Link page", icon: "link", to: "#link-page", also: "instagram bio links" },
    { t: "Reviews", icon: "star", to: "#reviews", also: "stars ratings" },
    { t: "Assistant", icon: "spark", to: "#assistant", also: "ai help ask chat" },
  ] },
  { title: "Your shop", items: [
    { t: "Look of the site", icon: "palette", to: "#design", also: "design theme colours fonts pages studio" },
    { t: "Postage", icon: "box", to: "#settings/shipping", also: "shipping rates zones carrier pickup local delivery" },
    { t: "Payments", icon: "card", to: "#settings/payments", also: "stripe paypal etransfer card" },
    { t: "Taxes", icon: "tax", to: "#settings/taxes", also: "gst hst pst report" },
    { t: "Emails", icon: "mail", to: "#settings/notifications", also: "templates confirmation shipping gmail sender" },
    { t: "Settings", icon: "sliders", to: "#settings/general", also: "every setting shop details name address backup privacy domain" },
  ] },
];
/** Single settings and jobs, one level down. */
export const DEEP: PlaceLink[] = [
  { t: "Close or open the shop", icon: "eye", to: at("set-state"), also: "under construction wall pause checkout maintenance" },
  { t: "Backups and your data", icon: "archive", to: at("set-backups"), also: "export download restore spreadsheet csv" },
  { t: "Privacy requests", icon: "lock", to: at("set-privacy"), also: "delete erase data gdpr copy" },
  { t: "Connections", icon: "link", to: at("set-links"), also: "working health stripe shippo check broken" },
  { t: "AI for writing", icon: "spark", to: at("set-ai"), also: "cost limit voice house style claude key" },
  { t: "Errors readers met", icon: "alert", to: at("set-errors"), also: "bug broken crash" },
  { t: "Policies", icon: "doc", to: at("set-policies"), also: "returns refunds privacy terms shipping policy" },
  { t: "Limits at checkout", icon: "bag", to: at("set-limits"), also: "most copies hold reserve" },
  { t: "Receive books", icon: "plus", to: at("receive"), also: "delivery arrived reprint restock correct stock count" },
  { t: "Money that came in", icon: "cash", to: "#overview/sales", also: "revenue income takings" },
  { t: "Searches on your site", icon: "search", to: "#overview/search", also: "what people look for speed" },
  { t: "Every number on one page", icon: "grid", to: full("overview/all"), also: "overview board everything analytics" },
  { t: "Your own visits", icon: "eye", to: "#settings/general/visitors", also: "ignore me analytics" },
  { t: "Shop name, email and address", icon: "pencil", to: "#settings/general/details" },
  { t: "Ways to pay", icon: "card", to: "#settings/payments/methods", also: "etransfer paypal apple google pay cash test mode" },
  { t: "Is Stripe working", icon: "money", to: at("pay-stripe"), also: "webhook keys connection" },
  { t: "Postage prices", icon: "truck", to: "#settings/shipping/profiles", also: "rates zones free shipping" },
  { t: "Carrier and labels", icon: "print", to: "#settings/shipping/carrier", also: "shippo canada post live prices boxes sizes parcel" },
  { t: "Try a postage price", icon: "target", to: at("post-try"), also: "test shipping quote" },
  { t: "Pickup and local delivery", icon: "pin", to: "#settings/shipping/local" },
  { t: "Words in your emails", icon: "mail", to: "#settings/notifications", also: "templates" },
  { t: "Who your emails come from", icon: "mail", to: "#settings/notifications/setup", also: "gmail resend sender" },
  { t: "Emails that went out", icon: "send", to: "#settings/notifications/deliveries", also: "log failed bounced" },
  { t: "Inventory app link", icon: "link", to: "#inventory/link", also: "sync stock" },
  { t: "Orders not paid yet", icon: "cash", to: at("waiting", "money"), also: "etransfer pending unpaid" },
  { t: "Orders for books not out yet", icon: "cal", to: at("waiting", "ahead"), also: "preorder" },
  { t: "Add a book", icon: "plus", to: at("book-new"), also: "new title isbn" },
  { t: "Books from a file, and many at once", icon: "books", to: full("catalog"), also: "csv import export spreadsheet bulk prices" },
  { t: "What was changed, and when", icon: "history", to: at("activity"), also: "log history audit who" },
  { t: "People waiting for a book", icon: "clock", to: at("waitlist"), also: "back in stock notify" },
  { t: "The assistant's record", icon: "history", to: "#assistant/record", also: "what it changed" },
  { t: "The assistant's rules and limit", icon: "sliders", to: "#assistant/settings", also: "ai cost spend" },
  { t: "What the assistant waits to do", icon: "spark", to: at("assistant-yes"), also: "approve changes yes" },
];
export function findPlaces(words: string): PlaceLink[] {
  const w = words.trim().toLowerCase(); if (!w) return [];
  const all = [...GROUPS.flatMap((g) => g.items), ...DEEP];
  const hit = (p: PlaceLink) => (p.t.toLowerCase().startsWith(w) ? 0 : p.t.toLowerCase().includes(w) ? 1 : (p.also || "").includes(w) ? 2 : 9);
  return all.map((p) => [hit(p), p] as const).filter(([n]) => n < 9).sort((a, b) => a[0] - b[0]).map(([, p]) => p).slice(0, 8);
}
