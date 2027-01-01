// The phone app's presses on an order. Each one is the same adminApi call the order page makes, then the order is read again
// so every list shows what was really saved. Nothing here decides whether a step is allowed: the server and adminApi do.
import { adminApi } from "../api";
import { addressKey, packingKey } from "../fulfillment";
import { getTrackingUrl } from "../../lib/tracking";
import { reloadOrder } from "./phoneData";

const act = async (o: any, action: Parameters<typeof adminApi.fulfillmentAction>[1], payload: any = {}) => {
  try { await adminApi.fulfillmentAction(o.id, action, payload); } finally { await reloadOrder(o.id).catch(() => null); }
};
export const confirmAddress = (o: any) => act(o, "review", { addressKey: addressKey(o) });
export const markPacked = (o: any) => act(o, "pack", { packingKey: packingKey(o) });
export const putOnHold = (o: any, reason: string) => act(o, "hold", { reason });
export const takeOffHold = (o: any) => act(o, "release");
export const releasePreorder = (o: any) => act(o, "release_preorder");
/** Pickup and local delivery: the next of their own steps. */
export const nextLocalStep = (o: any) => act(o, "local_transition", { expectedStatus: o.fulfillmentStatus || "" });
/** Hands a parcel with a bought label to its carrier; the customer's shipping email goes out from this. */
export const handOver = (o: any) => act(o, "dispatch", { trackingCarrier: o.trackingCarrier || "Canada Post", trackingNumber: o.trackingNumber, trackingUrl: linkFor(o.trackingCarrier || "Canada Post", o.trackingNumber, o.trackingUrl) });
/** Sent without a label from here: the owner types who carries it and its number. */
export const sendWith = (o: any, carrier: string, number: string, link = "") => act(o, "dispatch", { trackingCarrier: carrier, trackingNumber: number, trackingUrl: link || linkFor(carrier, number) });
export const markArrived = (o: any) => act(o, "delivery_status", { status: "delivered" });
export const sendShippingEmailAgain = (o: any) => act(o, "resend_shipping_email");
export const sendConfirmationAgain = (o: any) => act(o, "resend_confirmation_email");
export const removeAppLabel = (o: any) => act(o, "clear_app_label");

/** Right the carrier, number or link of a parcel already on its way. `replaced`: its label was voided, so its number is typed by hand. Nobody is emailed. */
export const editTracking = (o: any, t: { carrier: string; number: string; link: string; replaced: boolean }) => act(o, "edit_tracking", { trackingCarrier: t.carrier, trackingNumber: t.number, trackingUrl: t.link || linkFor(t.carrier, t.number), ...(t.replaced ? { replaceLabel: true } : {}) });
export const outForDelivery = (o: any) => act(o, "delivery_status", { status: "out_for_delivery" });

const linkFor = (carrier: string, number: string, own = "") => {
  if (own) return own;
  const url = number ? getTrackingUrl(carrier, number) : "";
  return url.startsWith("https://www.google.com/") ? "" : url;
};
export const trackingLink = (o: any) => (o?.trackingNumber ? getTrackingUrl(o.trackingCarrier || "", o.trackingNumber, o.trackingUrl) : "");

const then = async <T,>(o: any, run: () => Promise<T>): Promise<T> => { try { return await run(); } finally { await reloadOrder(o.id).catch(() => null); } };
export const fixAddress = (o: any, address: any) => then(o, () => adminApi.correctOrderAddress(o.id, address, addressKey(o)));
export const buyPostage = (o: any, shipmentId: string, rateId: string) => then(o, () => adminApi.buyCanadaPostLabel(o.id, shipmentId, rateId));
export const voidPostage = (o: any, elsewhere = false) => then(o, () => adminApi.voidLabel(o.id, elsewhere));
export const allowNewLabel = (o: any) => then(o, () => adminApi.clearLabelPurchaseLock(o.id));
export const addNote = (o: any, words: string) => then(o, () => adminApi.addOrderNote(o.id, words));
export const markPaid = (o: any) => then(o, () => adminApi.markOrderPaid(o.id));
export const cancelUnpaid = (o: any) => then(o, () => adminApi.cancelUnpaidOrder(o.id));
export const refund = (o: any, options: Parameters<typeof adminApi.refundOrder>[1]) => then(o, () => adminApi.refundOrder(o.id, options));
export const requestHandled = (o: any) => then(o, () => adminApi.updateOrder(o.id, { customerRequest: { ...o.customerRequest, status: "handled", handledAt: new Date().toISOString() } }));
/** The shop was paid the wrong amount, or a gift card fell short, and it was settled elsewhere: only the warning goes. */
export const settled = (o: any) => then(o, () => adminApi.resolvePaymentMismatch(o.id));
export const booksBack = (o: any) => then(o, () => adminApi.restockRefundedOrder(o.id));
export const freshDownloads = (o: any) => then(o, () => adminApi.updateOrder(o.id, { downloadCounts: {} }));
export const askStripe = (o: any) => then(o, () => adminApi.recheckStripePayment(o.id));
export const archive = (o: any, away: boolean) => then(o, async () => { const r = await adminApi.archiveOrders([o.id], away); if (!r.changed) throw new Error("That didn't save. Try again."); });
