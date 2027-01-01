// GENERATED from src/shared/orderQueue.ts by scripts/build-shared.mjs. Do not edit: change the .ts and run the script.
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.packingTicksKey = exports.booksLeftOutAfterRefund = exports.defaultRestockOnRefund = exports.LEFT_THE_SHOP_STATUSES = exports.disputeOpen = exports.refundFailed = exports.preorderShipDate = exports.awaitingRelease = exports.fulfillmentMethod = exports.physicalItems = exports.isDigitalItem = exports.packingKey = exports.addressKey = exports.terminal = exports.WORK_QUEUES = void 0;
exports.addressIssues = addressIssues;
exports.queueOf = queueOf;
exports.dispatchProblem = dispatchProblem;
exports.blockingProblem = blockingProblem;
exports.canMarkManualPaid = canMarkManualPaid;
exports.lockedAddressFields = lockedAddressFields;
exports.deleteRefusal = deleteRefusal;
// Where an order stands in the shop's work, and what keeps it from going out: one rule for Orders and for the server's
// Assistant (functions/assistantOrders.js). `o.operations` is the order's private `order-operations/{id}` record.
const addressRules_1 = require("./addressRules");
const tradeOrder_1 = require("./tradeOrder");
const preorder_1 = require("./preorder");
// Publisher workflow state is private; public order/payment records remain authoritative.
exports.WORK_QUEUES = ["Needs attention", "Ready to pack", "Ready to ship", "Ready for pickup", "Ready for local delivery", "Awaiting release", "In transit", "Completed", "Unpaid", "All orders"];
const terminal = (o) => o.status === "cancelled" || ["refunded", "refund_pending"].includes(o.paymentStatus) || ["cancelled", "refunded"].includes(o.fulfillmentStatus);
exports.terminal = terminal;
// Firestore does not guarantee map key order. Compare the address fields that
// drive shipping in a fixed order so equivalent addresses do not look stale.
const addressKey = (o) => {
    const address = o.customer?.address || {};
    const fields = ["street", "city", "state", "zip", "country"].map(key => String(address[key] || "").trim());
    const unit = String(address.unit || "").trim();
    return JSON.stringify(unit ? [...fields, unit] : fields);
};
exports.addressKey = addressKey;
const packingKey = (o) => JSON.stringify((o.items || []).map((i) => [i.id || i.bookId || i.title, i.variantId || i.variant || "", i.quantity]));
exports.packingKey = packingKey;
function addressIssues(o) {
    const a = o.customer?.address || {};
    const issues = [];
    // Only the boxes this country uses: no province outside Canada/US, no postal code where there is none.
    if ((0, addressRules_1.addressMissing)(a).length)
        issues.push("Complete the street, city, country" + ((0, addressRules_1.regionRequired)(a.country) ? ", province/state" : "") + ((0, addressRules_1.postalRequired)(a.country) ? " and postal code." : "."));
    const country = String(a.country || "").trim().toUpperCase();
    const ca = ["CA", "CANADA"].includes(country);
    const us = ["US", "USA", "UNITED STATES", "UNITED STATES OF AMERICA"].includes(country);
    const province = String(a.state || "").trim().toUpperCase();
    const canadian = /^(AB|BC|MB|NB|NL|NS|NT|NU|ON|PE|QC|SK|YT|ONTARIO|QUEBEC|BRITISH COLUMBIA|ALBERTA|MANITOBA|SASKATCHEWAN|NOVA SCOTIA|NEW BRUNSWICK|NEWFOUNDLAND AND LABRADOR|PRINCE EDWARD ISLAND|YUKON|NUNAVUT|NORTHWEST TERRITORIES)$/.test(province);
    const postal = String(a.zip || "").replace(/\s/g, "").toUpperCase();
    if (us && (canadian || /^[A-Z]\d[A-Z]\d[A-Z]\d$/.test(postal)))
        issues.push("The country conflicts with a Canadian province or postal code. Correct the address with the customer.");
    if (ca && (!canadian || !/^[ABCEGHJ-NPRSTVXY]\d[A-Z]\d[A-Z]\d$/.test(postal)))
        issues.push("Check the Canadian province and postal code.");
    if (us && !/^\d{5}(-\d{4})?$/.test(postal))
        issues.push("Check the US ZIP code.");
    if (o.addressVerified === false)
        issues.push(o.addressError === "verification_unavailable"
            ? "The address checker was unavailable when this order was placed. Confirm the address before shipping."
            : o.addressError || "Postal verification failed. Confirm the address with the customer.");
    return issues;
}
// Gift cards are emailed (never packed or shipped), like e-books.
const isDigitalItem = (i) => i?.digital === true || i?.isDigital === true || i?.giftCard === true || i?.productType === "giftCard" || /digital|e-book|ebook|epub|pdf|audiobook/.test(String(i?.format || "").toLowerCase());
exports.isDigitalItem = isDigitalItem;
const physicalItems = (o) => (o.items || []).filter((i) => !(0, exports.isDigitalItem)(i));
exports.physicalItems = physicalItems;
const fulfillmentMethod = (o) => ["pickup", "local_delivery"].includes(o.fulfillmentSelection?.method) ? o.fulfillmentSelection.method : "shipping";
exports.fulfillmentMethod = fulfillmentMethod;
function queueOf(o, now = Date.now()) {
    // Money that arrived after the order was cancelled was not accepted: refund it.
    if (o.paymentMismatch?.paidAfterCancel && !o.paymentMismatch?.resolvedAt && o.paymentStatus !== "paid")
        return "Needs attention";
    if ((0, exports.terminal)(o))
        return "Completed";
    // The customer asked to cancel or return: answer before packing anything.
    if (o.customerRequest?.status === "open")
        return "Needs attention";
    // A payment that didn't match the order total (amount or currency) was not accepted: review it.
    if (o.paymentMismatch && !o.paymentMismatch.resolvedAt && o.paymentStatus !== "paid")
        return "Needs attention";
    // A payment arrived but a gift card could no longer cover its part: the order was not marked paid.
    if (o.giftCardConflict && !o.giftCardConflict.resolvedAt && o.paymentStatus !== "paid")
        return "Needs attention";
    // A bookshop's order on invoice is packed before it is paid (tradeOrder.ts).
    if (!(0, tradeOrder_1.clearedToShip)(o))
        return "Unpaid";
    if (o.items?.length && !(0, exports.physicalItems)(o).length)
        return "Completed";
    const method = (0, exports.fulfillmentMethod)(o);
    if (["delivered", "collected"].includes(o.fulfillmentStatus))
        return "Completed";
    if (o.fulfillmentStatus === "out_for_delivery" || (method === "shipping" && o.fulfillmentStatus === "shipped") || o.status === "completed")
        return "In transit";
    // An open chargeback on an order not yet sent or handed over: hold the books until it is
    // settled. Sent parcels stay In transit so delivery proof and tracking can still be recorded.
    if ((0, exports.disputeOpen)(o))
        return "Needs attention";
    // A refund the bank rejected: the customer thinks they were refunded. Refund again or contact them before packing.
    if ((0, exports.refundFailed)(o))
        return "Needs attention";
    // Paid pre-orders wait here until their release date (or "Ready to ship now"), then join the
    // normal queues by themselves. A hold or address problem is still dealt with on release.
    if ((0, exports.awaitingRelease)(o, now) && !["ready_for_pickup", "ready_for_delivery"].includes(o.fulfillmentStatus))
        return "Awaiting release";
    if (o.fulfillmentStatus === "ready_for_pickup")
        return "Ready for pickup";
    if (o.fulfillmentStatus === "ready_for_delivery")
        return "Ready for local delivery";
    const needsAddressReview = method !== "pickup" && (addressIssues(o).length || o.operations?.addressReviewed !== (0, exports.addressKey)(o));
    if (!o.items?.length || o.isTest || o.operations?.hold || needsAddressReview)
        return "Needs attention";
    if (o.operations?.packed !== (0, exports.packingKey)(o))
        return "Ready to pack";
    return method === "pickup" ? "Ready for pickup" : method === "local_delivery" ? "Ready for local delivery" : "Ready to ship";
}
// Lists ask this of every order, and working out today's date for each one is slow: only orders with a pre-order need it.
const waitingLines = (o, now = Date.now()) => (o?.items || []).some((i) => i?.preorder === true) ? (0, preorder_1.waitingPreorderLines)(o, o?.operations || {}, new Date(now)) : [];
/** Physical pre-order lines still waiting for their release date (see features/site/preorder.ts). */
const awaitingRelease = (o, now = Date.now()) => waitingLines(o, now).length > 0;
exports.awaitingRelease = awaitingRelease;
/** The date a waiting pre-order order can ship ("" = not announced yet). */
const preorderShipDate = (o, now = Date.now()) => (0, preorder_1.shipDateOf)(waitingLines(o, now));
exports.preorderShipDate = preorderShipDate;
/** A card dispute the shop hasn't won or closed yet. */
/** A refund the bank rejected after it was accepted: the order is paid again but the customer was told it was refunded. */
const refundFailed = (o) => o?.paymentStatus === "paid" && o?.refund?.status === "failed";
exports.refundFailed = refundFailed;
const disputeOpen = (o) => !!o?.disputeStatus && !["won", "lost", "warning_closed", "closed", "charge_refunded"].includes(String(o.disputeStatus));
exports.disputeOpen = disputeOpen;
// Books that already left the shop (sent, out for delivery, delivered, collected) aren't back on
// the shelf, so a refund only restocks them by default before dispatch or hand-over.
// Same rule as the server's refund default (functions/refundRestock.js leftTheShop, parity-tested).
exports.LEFT_THE_SHOP_STATUSES = ["shipped", "out_for_delivery", "delivered", "collected", "completed"];
const defaultRestockOnRefund = (o) => !exports.LEFT_THE_SHOP_STATUSES.includes(String(o?.fulfillmentStatus || "")) && o?.status !== "completed";
exports.defaultRestockOnRefund = defaultRestockOnRefund;
/** A refunded order whose printed books were never put back in stock (Order detail › Put the books back in stock). */
const booksLeftOutAfterRefund = (o) => ["refunded", "refund_pending"].includes(o?.paymentStatus)
    && o?.inventoryRestockedAt == null
    && o?.sandboxPayment !== true
    && (o?.items || []).some((item) => item && !(0, exports.isDigitalItem)(item) && Number(item.quantity) > 0);
exports.booksLeftOutAfterRefund = booksLeftOutAfterRefund;
function dispatchProblem(o) {
    if (o.isTest)
        return "Test orders cannot be fulfilled.";
    if ((0, exports.terminal)(o) || !(0, tradeOrder_1.clearedToShip)(o))
        return "Only active paid orders can be dispatched.";
    const q = queueOf(o);
    if ((0, exports.fulfillmentMethod)(o) !== "shipping")
        return "Local pickup and delivery orders cannot use carrier dispatch.";
    if (q === "In transit" || q === "Completed")
        return "This order has already been dispatched.";
    if (o.customerRequest?.type === "return" && o.customerRequest.status === "open")
        return "Resolve the active return before dispatching the order.";
    if ((0, exports.disputeOpen)(o))
        return "This payment is disputed. Don't ship until the dispute is settled in Stripe.";
    if ((0, exports.refundFailed)(o))
        return "The refund for this order failed at the bank, so the customer was not refunded. Refund again or contact them before packing.";
    if (o.operations?.hold)
        return `Order on hold: ${o.operations.hold}`;
    if (q === "Awaiting release")
        return `Pre-order: releases ${(0, exports.preorderShipDate)(o) || "on a date not yet announced"}. Press "Ready to ship now" if the books have arrived.`;
    if (addressIssues(o).length || o.operations?.addressReviewed !== (0, exports.addressKey)(o))
        return "Review and confirm the shipping address first.";
    if (o.operations?.packed !== (0, exports.packingKey)(o))
        return "Complete the packing checklist first.";
    return "";
}
/**
 * "What's blocking this" for an order in Needs attention for a reason other than its address
 * (dispute, hold, test order, return, no items…). "" when the address step already explains it.
 */
function blockingProblem(o) {
    if (queueOf(o) !== "Needs attention")
        return "";
    if (!o.items?.length)
        return "This order has no items. Resolve the order data before fulfillment.";
    const problem = dispatchProblem(o);
    if (!problem || /address|packing checklist/i.test(problem))
        return "";
    if (/already been dispatched|Local pickup/.test(problem))
        return "";
    return problem;
}
/** A cash / e-Transfer (manual) order still waiting for its money: the admin may mark it paid. */
function canMarkManualPaid(o) {
    if (!o || ["paid", "refunded", "refund_pending"].includes(o.paymentStatus) || o.status === "cancelled" || o.status === "refunded")
        return false;
    if (o.stripePaymentIntentId || o.stripeCheckoutSessionId || o.paypalOrderId || o.paypalCaptureId)
        return false;
    const method = String(o.paymentMethod || "").toLowerCase();
    if (!method || /stripe|card|paypal|apple|google|free/.test(method))
        return false;
    return Number(o.total) > 0;
}
/** Address fields the server refuses to change on this paid order, and why (see api.correctOrderAddress). */
function lockedAddressFields(o) {
    if ((0, exports.fulfillmentMethod)(o) === "local_delivery")
        return { fields: ["state", "zip", "country"], reason: "For a paid local delivery, province, postal code and country can't change. Cancel and refund this order, then place a new one for the new area." };
    return { fields: ["state", "country"], reason: "Shipping and tax were charged for the original country and province, so those can't change. Fix the street, city or postal code, or refund the order and have the customer order again." };
}
/** sessionStorage key for the packing checklist ticks (changes when the items change). */
const packingTicksKey = (o) => `packing-ticks:${o?.id || o?.orderId || ""}:${(0, exports.packingKey)(o || {})}`;
exports.packingTicksKey = packingTicksKey;
const KEPT_PAYMENTS = ["paid", "refunded", "refund_pending", "partially_refunded"];
const LEFT_THE_SHOP = ["shipped", "out_for_delivery", "delivered", "collected"];
/**
 * Why an order can't be deleted from the Orders table ("" = it can). Only unpaid,
 * cancelled-before-payment and test orders may go: anything paid, refunded, shipped,
 * or with money waiting on it stays for the shop's records. Mirrored by the
 * orders delete rule in firestore.rules.
 */
function deleteRefusal(o) {
    if (!o)
        return "";
    if (o.isTest === true)
        return "";
    if (KEPT_PAYMENTS.includes(o.paymentStatus) || o.paidAt)
        return "it was paid — refund or cancel it instead";
    if (o.partiallyRefunded || Number(o.refundedAmountMinor) > 0)
        return "it has a refund recorded";
    if ((0, tradeOrder_1.openTradeInvoice)(o))
        return "a bookshop still owes you for it — cancel it first";
    if (LEFT_THE_SHOP.includes(o.fulfillmentStatus) || o.shippedAt)
        return "it was shipped or handed over";
    if (o.reconciliationPending || o.paymentMismatch || o.giftCardConflict || (Array.isArray(o.duplicatePayments) && o.duplicatePayments.length)) {
        return "a payment arrived for it — sort that out first";
    }
    // A card or PayPal payment was started and not cancelled: the customer may still complete it, and a
    // payment for a deleted order would reach no order at all. Cancel the order first (that stops the payment).
    if ((o.stripePaymentIntentId || o.stripeCheckoutSessionId || o.paypalOrderId) && o.status !== "cancelled") {
        return "a card or PayPal payment may still be in progress — cancel the order first";
    }
    return "";
}
