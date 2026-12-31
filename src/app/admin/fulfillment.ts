import { cleanTrackingLink } from "../lib/tracking";
import { physicalItems, fulfillmentMethod, queueOf } from "../../shared/orderQueue";
// Queues, address checks and dispatch rules live in src/shared/orderQueue.ts, shared with the server.
export * from "../../shared/orderQueue";
/** A queue as the admin writes it. The saved queue id stays "Needs attention". */
export const queueName = (queue: string) => (queue === "Needs attention" ? "Needs you" : queue);

// Carrier, tracking number and optional tracking link typed by the publisher
// (for parcels sent without a Shippo label). The link replaces the built-in
// carrier page in emails, the customer account and order tracking.
export function trackingFields(payload: any) {
 const trackingCarrier = String(payload?.trackingCarrier || "").trim().slice(0, 80);
 const trackingNumber = String(payload?.trackingNumber || "").trim().slice(0, 100);
 if (!trackingCarrier || !trackingNumber) throw new Error("Enter the carrier and tracking number.");
 const raw = String(payload?.trackingUrl || "").trim();
 const trackingUrl = cleanTrackingLink(raw);
 if (raw && !trackingUrl) throw new Error("The tracking link must start with https://");
 return { trackingCarrier, trackingNumber, trackingUrl };
}
// The checkout saves live carrier choices as "<provider> <service>" (e.g.
// "Canada Post Expedited Parcel"); label rates name only the service.
const serviceName = (name: unknown) => String(name || "").toLowerCase().replace(/^\s*canada post\s*/, "").replace(/[^a-z0-9]+/g, " ").trim();
export function matchesCustomerService(rateName: unknown, shippingMethod: unknown): boolean {
 const rate = serviceName(rateName);
 const chosen = serviceName(shippingMethod);
 return !!rate && !!chosen && rate === chosen;
}
// Shipped parcels still not delivered after this many days get flagged so lost ones are chased early.
export const OVERDUE_TRANSIT_DAYS = 14;
export function daysInTransit(o: any, now: number = Date.now()): number | null {
 if (fulfillmentMethod(o) !== "shipping" || queueOf(o) !== "In transit") return null;
 const shipped = Date.parse(o.shippedAt || "");
 if (!Number.isFinite(shipped)) return null;
 return Math.max(0, Math.floor((now - shipped) / 86400000));
}
export const isOverdueInTransit = (o: any, now?: number) => (daysInTransit(o, now) ?? 0) >= OVERDUE_TRANSIT_DAYS;
// Default parcel weight for the label dialog: catalog weights saved on the order
// (grams per copy) plus packaging, in whole grams. Copies without a weight count as 680 g.
export const PACKAGING_GRAMS = 150;
export function suggestedParcelWeightGrams(o: any): string {
 const grams = physicalItems(o).reduce((sum: number, item: any) => {
  const each = Number(item.weightGrams);
  return sum + (Number.isFinite(each) && each > 0 ? each : 680) * Math.max(1, Number(item.quantity || 1));
 }, 0);
 if (!grams) return "680";
 return String(Math.max(1, Math.round(grams + PACKAGING_GRAMS)));
}
// Copies to pull from the shelves for these orders. A box set counts the books inside it
// (each set × each book's quantity), so the pick list matches what actually goes in the parcel.
export function buildPickList(orders: any[]) {
 const items = new Map<string, any>();
 const add = (line: any, quantity: number) => {
  const key = JSON.stringify([line.id || line.bookId || line.title, line.variantId || line.variant || ""]);
  const entry = items.get(key) || { ...line, addOns: undefined, components: undefined, promoGift: undefined, quantity: 0, addOnCounts: {} as Record<string, number> };
  entry.quantity += quantity;
  // Merged lines keep a tally of their add-ons ("Signed copy" × 2) instead of the first line's choice.
  for (const a of Array.isArray(line.addOns) ? line.addOns : []) if (a?.label) entry.addOnCounts[a.label] = (entry.addOnCounts[a.label] || 0) + quantity;
  items.set(key, entry);
 };
 for (const o of orders) for (const i of physicalItems(o)) {
  const sets = Number(i.quantity || 0);
  if (Array.isArray(i.components) && i.components.length) {
   for (const part of i.components) {
    if (!part) continue;
    add({ id: part.id, variantId: part.variantId || "", title: part.title || part.id, variantName: part.variantName || "", sku: part.sku || "" }, sets * Math.max(1, Number(part.quantity) || 1));
   }
  } else add(i, sets);
 }
 return [...items.values()];
}


// What the packing checklist shows for one order line: the book's current cover
// (catalog first, then the photo saved on the order) and where it sits on the shelf.
export function packingInfo(item: any, book: any): { photo: string; shelf: string } {
  const b = book || {};
  const variant = (b.variants || []).find((v: any) => v && (
    (item?.variantId && v.id === item.variantId) || (item?.variantName && v.name === item.variantName)));
  const photo = [variant?.image, variant?.photoUrl, b.coverImage, b.photos?.[0]?.url, b.photos?.[0], b.image, item?.photoUrl]
    .find((x) => typeof x === "string" && x.trim()) || "";
  const shelf = String(variant?.shelfLocation || b.shelfLocation || "").trim();
  return { photo, shelf };
}
