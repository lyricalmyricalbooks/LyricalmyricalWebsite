// Voiding (refunding) a Shippo label from Order detail, and following the refund afterwards.
// Mirrors functions/labelVoid.js (labelVoid.parity.test.ts); the server is authoritative.
import { terminal } from "../../shared/orderQueue";

const HANDED_OVER = ["shipped", "out_for_delivery", "delivered", "picked_up", "collected"];

/** The parcel has left the shop, so its label is in use and is never voided from here. */
export function labelHandedOver(order: any = {}): boolean {
  return !!order.shippedAt || HANDED_OVER.includes(String(order.fulfillmentStatus || "").toLowerCase()) || order.status === "completed";
}

/** A bought label that can still be voided for a refund (wrong label, or the order was cancelled/refunded first). */
export function labelVoidable(order: any): boolean {
  return !!order?.labelUrl && !labelHandedOver(order) && order?.operations?.labelPurchasePending !== true;
}

export type LabelRefund = {
  transactionId?: string | null;
  refundId?: string | null;
  trackingNumber?: string | null;
  carrier?: string | null;
  state: "pending" | "refunded" | "rejected";
  shippoStatus?: string | null;
  requestedAt?: string;
  settledAt?: string;
  checkedAt?: string;
  /** What the label cost (functions/labelVoid.js `ratePostage`); missing on labels voided before 24 December 2026. */
  postage?: { amount: number; currency: string } | null;
};

export const labelRefunds = (order: any): LabelRefund[] =>
  (Array.isArray(order?.operations?.labelRefunds) ? order.operations.labelRefunds : []).filter((e: any) => e && e.state);

const DAY = 24 * 60 * 60 * 1000;
/** A refund Shippo turned down stays in the alerts this long. */
const REJECTED_SHOWN_DAYS = 30;
/** Working days (Monday to Friday) a carrier normally takes to confirm a label wasn't used. */
export const REFUND_BUSINESS_DAYS = 14;

/** Whole working days gone by since a moment; Saturdays and Sundays don't count (public holidays do). */
export function businessDaysSince(from: string | undefined, now = Date.now()): number {
  const start = Date.parse(from || "");
  if (!Number.isFinite(start) || start >= now) return 0;
  const whole = Math.floor((now - start) / DAY);
  // Every full week holds five working days; only the last few days need looking at.
  let count = Math.floor(whole / 7) * 5;
  for (let i = whole - (whole % 7) + 1; i <= whole; i++) if (![0, 6].includes(new Date(start + i * DAY).getDay())) count++;
  return count;
}

/** The postage should have come back by now: time to ask Shippo. */
export const refundLate = (entry: LabelRefund, now = Date.now()) =>
  entry.state === "pending" && businessDaysSince(entry.requestedAt, now) >= REFUND_BUSINESS_DAYS;

/** "CA$18.40" (as on the rest of the order page), or "" when what the label cost isn't known. */
export function postageText(entry: Pick<LabelRefund, "postage">): string {
  const { amount, currency } = entry.postage || {};
  if (!(Number(amount) > 0)) return "";
  if (!currency || currency === "CAD") return `CA$${Number(amount).toFixed(2)}`;
  try { return new Intl.NumberFormat("en-CA", { style: "currency", currency }).format(Number(amount)); }
  catch { return `${Number(amount).toFixed(2)} ${currency}`; }
}

/** The late, still unpaid postage of several orders, per currency: "CA$18.40", "CA$18.40 and US$9.10", or "" when any amount is unknown. */
export function latePostage(orders: any[], now = Date.now()): string {
  const sums = new Map<string, number>();
  for (const entry of (orders || []).flatMap(labelRefunds).filter(e => refundLate(e, now))) {
    if (!postageText(entry)) return "";
    const { amount, currency } = entry.postage!;
    sums.set(currency, (sums.get(currency) || 0) + Math.round(Number(amount) * 100));
  }
  return [...sums].map(([currency, cents]) => postageText({ postage: { amount: cents / 100, currency } })).join(" and ");
}

const dayOf = (iso?: string) => new Date(iso || "").toLocaleDateString("en-CA", { month: "long", day: "numeric" });

/** Title and explanation of one refund row on the order page. */
export function refundWords(entry: LabelRefund, now = Date.now()): { title: string; detail: string } {
  const money = postageText(entry);
  if (entry.state === "refunded") return { title: money ? `${money} came back` : "The postage came back", detail: "Shippo refunded this label. The credit shows on your next Shippo invoice." };
  if (entry.state === "rejected") return { title: "Shippo refused this refund", detail: "The carrier scanned or used the label. Contact Shippo support if the parcel never went out." };
  if (refundLate(entry, now)) return { title: money ? `${money} is late coming back` : "This postage is late coming back",
    detail: `You asked for it on ${dayOf(entry.requestedAt)}. Send Shippo support the message below.` };
  return { title: money ? `Waiting for ${money}` : "Waiting for the postage",
    detail: `The carrier is checking the label wasn't used, which takes up to ${REFUND_BUSINESS_DAYS} working days. This updates by itself.` };
}

/** What to send Shippo support about a late refund. No customer details: only the label. */
export function refundMessage(entry: LabelRefund, now = Date.now()): string {
  const money = postageText(entry);
  return [
    `Hello, I voided a shipping label on ${dayOf(entry.requestedAt)} and the refund is still pending after ${businessDaysSince(entry.requestedAt, now)} business days. The label was never used. Could you please refund it${money ? ` (${money})` : ""}?`,
    "",
    entry.trackingNumber && `Tracking number: ${entry.trackingNumber}`,
    entry.carrier && `Carrier: ${entry.carrier}`,
    entry.transactionId && `Shippo transaction: ${entry.transactionId}`,
    entry.refundId && `Shippo refund: ${entry.refundId}`,
  ].filter((line) => line === "" || line).join("\n");
}

/** Orders whose label refund needs the owner: turned down in the last 30 days, or late (14 working days or more). */
export function labelRefundProblems(orders: any[], now = Date.now()) {
  const rejected: any[] = [];
  const stale: any[] = [];
  for (const o of orders || []) {
    const rows = labelRefunds(o);
    if (rows.some(e => e.state === "rejected" && now - (Date.parse(e.settledAt || e.checkedAt || "") || 0) <= REJECTED_SHOWN_DAYS * DAY)) rejected.push(o);
    // Not "else": a late refund is money owed even when another label on the order was turned down.
    if (rows.some(e => refundLate(e, now))) stale.push(o);
  }
  return { rejected, stale };
}

/** Shippo refunds an unused label for this many days after it was bought. */
export const REFUND_WINDOW_DAYS = 90;
/** A label on an order still waiting is ordinary for a while; after this it looks forgotten. */
export const UNUSED_AFTER_DAYS = 30;

export type UnusedLabel = { order: any; closed: boolean; daysLeft: number; lastDay: string; postage: string };

/**
 * A label that was bought, never sent and can still be refunded: straight away once its order is closed, else after
 * 30 days. A label from before the buying day was kept counts from the day of the order, so the time left is never overstated.
 */
export function unusedLabel(order: any, now = Date.now()): UnusedLabel | null {
  if (!labelVoidable(order) || order.operations?.labelTest === true) return null;
  const from = Date.parse(order.operations?.labelBoughtAt || order.operations?.shippoTransactionAt || order.createdAt || "");
  if (!Number.isFinite(from)) return null;
  const days = Math.floor((now - from) / DAY), closed = terminal(order), daysLeft = REFUND_WINDOW_DAYS - days;
  if (daysLeft <= 0 || (!closed && days < UNUSED_AFTER_DAYS)) return null;
  return { order, closed, daysLeft, lastDay: dayOf(new Date(from + (REFUND_WINDOW_DAYS - 1) * DAY).toISOString()), postage: postageText({ postage: order.operations?.labelPostage }) };
}

/** Unused labels, the one that runs out first at the front. */
export const unusedLabels = (orders: any[], now = Date.now()): UnusedLabel[] =>
  (orders || []).map(o => unusedLabel(o, now)).filter((u): u is UnusedLabel => !!u).sort((a, b) => a.daysLeft - b.daysLeft);
