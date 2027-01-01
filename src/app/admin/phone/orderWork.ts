// What the phone app says and offers for an order. The rules themselves are the shop's own (fulfillment.ts, orderNextStep.ts,
// ordersDesk.ts); this only sorts them into the phone's steps and short words. Pure, tested.
import { addressIssues, addressKey, disputeOpen, fulfillmentMethod, packingKey, physicalItems, queueOf, refundFailed, terminal } from "../fulfillment";
import { nextStep } from "../orderNextStep";
import { deskOrders } from "../ordersDesk";
import { orderTime } from "../orderListHelpers";
import { addOnLines } from "../orderLines";
import { countryName } from "../shippingCountries";

/** The one thing to do with an order on a phone. "look": something only its page can sort out. */
export type Step = "address" | "pack" | "postage" | "hand" | "ready" | "collected" | "look" | "wait";
const DAY = 86_400_000;

export const cad = (n: unknown) => `CA$${(Number(n) || 0).toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** Whole dollars, for the big figures. */
export const cad0 = (n: unknown) => `CA$${Math.round(Number(n) || 0).toLocaleString("en-CA")}`;
export const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString("en-CA")} ${n === 1 ? one : more}`;
export const firstName = (o: any) => String(o?.customer?.name || "").trim().split(/\s+/)[0] || "the customer";
export const nameOf = (o: any) => String(o?.trade?.shop || o?.customer?.name || o?.customer?.email || "Guest").trim();
export const numberOf = (o: any) => String(o?.orderId || o?.orderNumber || o?.id || "");
export const addressOf = (o: any) => o?.customer?.address || {};
export const copiesIn = (o: any) => (o?.items || []).reduce((n: number, i: any) => n + (Number(i?.quantity) || 0), 0);

/** Something is in the way that the steps below can't clear: a request, a dispute, a failed refund, no books. */
const stuck = (o: any) => o?.customerRequest?.status === "open" || disputeOpen(o) || refundFailed(o) || !o?.items?.length || o?.isTest === true || !!o?.operations?.hold;

export function stepOf(o: any): Step {
  const q = queueOf(o);
  if (q === "Needs attention") return !stuck(o) && fulfillmentMethod(o) !== "pickup" && o.operations?.addressReviewed !== addressKey(o) && nextStep(o).label.endsWith("the address") ? "address" : "look";
  if (q === "Ready to pack") return "pack";
  if (q === "Ready to ship") return o.labelUrl && o.operations?.labelTest !== true ? "hand" : "postage";
  if (q === "Ready for pickup") return o.fulfillmentStatus === "ready_for_pickup" ? "collected" : "ready";
  if (q === "Ready for local delivery") return "ready";
  return "wait";
}
/** The button for that step. Short; the long words are on the order's page. */
export function stepWords(o: any): string {
  const step = stepOf(o);
  if (step === "postage") return "Buy the postage";
  if (step === "hand") return "Hand it over";
  if (step === "ready") return fulfillmentMethod(o) === "pickup" ? "Get it ready for pickup" : o.fulfillmentStatus === "ready_for_delivery" ? "Take it out" : "Get it ready to deliver";
  if (step === "collected") return "They picked it up";
  return nextStep(o).label;
}
const PACKS: Step[] = ["address", "pack", "postage"];
/** The Pack line: every order that still needs its address looked at, packing or postage, longest wait first. */
export const toPack = (orders: any[]) => live(orders).filter((o) => PACKS.includes(stepOf(o))).sort((a, b) => orderTime(a) - orderTime(b));
/** Parcels with their postage bought, waiting to be handed to the carrier. */
export const toHand = (orders: any[]) => live(orders).filter((o) => stepOf(o) === "hand").sort((a, b) => orderTime(a) - orderTime(b));
const live = (orders: any[]) => orders.filter((o) => o && o.isTest !== true && !o.archivedAt);

/** Orders › To send: everything that needs the shop, problems first, then the longest wait. */
export const toSend = (orders: any[], q = "") => deskOrders(orders, "needs", q);
export const onTheWay = (orders: any[], q = "") => live(deskOrders(orders, "shipped", q)).filter((o) => queueOf(o) === "In transit");
export const finished = (orders: any[], q = "") => live(deskOrders(orders, "shipped", q)).filter((o) => queueOf(o) === "Completed");

export const daysOld = (o: any, now = Date.now()) => { const t = orderTime(o); return t ? Math.max(0, Math.floor((now - t) / DAY)) : 0; };
export const waited = (o: any, now = Date.now()) => { const d = daysOld(o, now); return d === 0 ? "Today" : d === 1 ? "1 day" : `${d} days`; };
/** "Dec 30"; the year only when the day is more than about ten months away, so January doesn't put one on every line. */
export const dayWords = (iso: unknown, now = Date.now()) => { const d = new Date(String(iso || "")); return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-CA", { month: "short", day: "numeric", ...(Math.abs(+d - now) < 300 * DAY ? {} : { year: "numeric" }) }); };

export function addressLines(o: any): string[] {
  const a = addressOf(o);
  return [[a.street, a.unit].filter(Boolean).join(", "), [a.city, [a.state, a.zip].filter(Boolean).join(" ")].filter(Boolean).join(", "), a.country ? countryName(a.country) : ""].filter(Boolean);
}
/** "Toronto", or "Berlin, Germany" outside Canada. */
export function placeOf(o: any): string {
  if (fulfillmentMethod(o) === "pickup") return "Pickup";
  const a = addressOf(o), home = !a.country || /^(CA|Canada)$/i.test(String(a.country));
  return [a.city, home ? "" : countryName(a.country)].filter(Boolean).join(", ");
}
export const problemsWith = (o: any) => addressIssues(o);
/** What to do to a book before it goes in the box: sign it, wrap it, put a name in it. */
export const extrasOf = (o: any): Array<{ key: string; title: string; words: string }> =>
  (o?.items || []).flatMap((i: any, n: number) => addOnLines(i).map((words, k) => ({ key: `x${n}-${k}`, title: String(i.title || "the book"), words })));
export const linesToPack = (o: any): Array<{ item: any; index: number }> => (o?.items || []).map((item: any, index: number) => ({ item, index })).filter(({ item }: any) => physicalItems({ items: [item] }).length > 0);
export const isPacked = (o: any) => o?.operations?.packed === packingKey(o);

/** What has happened to an order, newest first, in a few words. */
export function storyOf(o: any): Array<{ t: string; d: string }> {
  const out: Array<[at: unknown, t: string]> = [];
  const add = (at: unknown, t: string) => { if (at) out.push([at, t]); };
  add(o.collectedAt, "Picked up"); add(o.deliveredAt, "Arrived"); add(o.outForDeliveryAt, "Out for delivery"); add(o.shippedAt, "Sent");
  add(o.operations?.labelBoughtAt, "Postage bought"); if (isPacked(o)) add(o.operations?.packedAt, "Packed");
  add(o.paidAt, `Paid ${cad(o.total)}`);
  out.sort((a, b) => String(b[0]).localeCompare(String(a[0])));
  return [...out.map(([at, t]) => ({ t, d: dayWords(at) })), { t: o.paymentStatus === "paid" && !o.paidAt ? `Ordered and paid ${cad(o.total)}` : "Ordered", d: dayWords(o.createdAt) }];
}
export const closed = (o: any) => terminal(o);

/** "Ana", "Ana and Ben", "Ana, Ben and 3 more": each name once. */
export function names(list: string[]): string {
  const all = [...new Set(list)];
  return all.length < 3 ? all.join(" and ") : `${all[0]}, ${all[1]} and ${all.length - 2} more`;
}

/** A saved box's sides in inches, which is what Pack measures in: one saved in centimetres is turned into them. */
export function boxInches(p: { length?: unknown; width?: unknown; height?: unknown; distance_unit?: unknown }): { length: string; width: string; height: string } {
  const side = (v: unknown) => (p.distance_unit === "cm" ? String(Math.round((Number(v) / 2.54) * 10) / 10) : String(v ?? ""));
  return { length: side(p.length), width: side(p.width), height: side(p.height) };
}
