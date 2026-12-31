// The one next step of an order, in the shop's words (owner, 31 December 2026: every order carries its next step). The
// same words sit on the order cards, the phone list and the orders table. The button opens the order, where that step's
// controls live; it never packs, ships or charges anything by itself. Pure, tested.
import { openTradeInvoice } from "../../shared/tradeOrder";
import { addressIssues, disputeOpen, fulfillmentMethod, preorderShipDate, queueOf, refundFailed, terminal } from "./fulfillment";
import { attentionReason, awaitingWebhook } from "./ordersDesk";

/** `act` false: nothing for the shop to do now, so it is drawn grey. `why` says more when the words alone don't. */
export type NextStep = { label: string; act: boolean; why?: string };
const wait = (label: string, why?: string): NextStep => ({ label, act: false, why });
const act = (label: string, why?: string): NextStep => ({ label, act: true, why });
const date = (iso: string) => { const d = new Date(`${iso.slice(0, 10)}T12:00:00`); return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-CA", { month: "short", day: "numeric" }); };

export function nextStep(o: any): NextStep {
  const paid = o?.paymentStatus === "paid", mismatch = o?.paymentMismatch && !o.paymentMismatch.resolvedAt && !paid;
  // Money and customers first: these stop an order whatever its queue says.
  if (mismatch) return o.paymentMismatch.paidAfterCancel ? act("Refund it", "Paid after it was cancelled") : act("Check the payment", "The payment doesn't match");
  if (o?.giftCardConflict && !o.giftCardConflict.resolvedAt && !paid) return act("Check the payment", "The gift card couldn't cover its part");
  if (o?.customerRequest?.status === "open") return act("Answer the request", o.customerRequest.type === "cancel" ? "Asks to cancel" : "Asks to return");
  if (awaitingWebhook(o)) return wait("Waits for Stripe", "Paid, Stripe is confirming it");
  if (Array.isArray(o?.duplicatePayments) && o.duplicatePayments.length) return act("Refund the extra", "Paid twice");
  if (["needs_response", "warning_needs_response"].includes(o?.disputeStatus)) return act("Answer the dispute");
  if (disputeOpen(o)) return wait("Dispute open", "Hold the books until it is settled");
  switch (queueOf(o)) {
    case "Needs attention":
      // Confirming the address can't clear this one: the bank sent the refund back.
      if (refundFailed(o)) return act("Fix the refund", "The bank rejected it, the customer wasn't refunded");
      if (o.items?.length && !o.isTest && !o.operations?.hold && fulfillmentMethod(o) !== "pickup") return act(addressIssues(o).length ? "Fix the address" : "Check the address");
      return act("Check the order", attentionReason(o).replace(/^⚠\s*/u, ""));
    case "Ready to pack": return act("Pack it");
    case "Ready to ship": return o.labelUrl ? act("Hand it over") : act("Buy the label");
    case "Ready for pickup": return act("Hand it over");
    case "Ready for local delivery": return act("Deliver it");
    case "Awaiting release": { const d = preorderShipDate(o); return wait("Waits for its launch", d ? `Ships ${date(d)}` : "No launch date yet"); }
    case "In transit": return wait("On the way");
  }
  if (o?.paymentStatus === "refunded") return wait("Refunded");
  if (o?.paymentStatus === "refund_pending") return wait("Refund on its way");
  if (terminal(o)) return wait("Cancelled");
  if (openTradeInvoice(o)) return wait("Waits for payment", "Sent, invoice not paid yet");
  if (queueOf(o) === "Completed") return wait("Done");
  return wait("Waits for payment");
}
