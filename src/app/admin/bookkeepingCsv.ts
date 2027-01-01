// The orders spreadsheet's bookkeeping columns (orderCsv.ts adds the rest). Kept out of lib/commerce.ts, which every
// shopper downloads.
import { correctedSource } from "../../shared/sourceWords";
import { orderDay } from "../lib/shopDay";
import { cleanAcquisition } from "../lib/visitSource";
import { orderCameFrom } from "./orderSource";

/**
 * Orders as CSV for bookkeeping and sales-tax filing. By default only money that
 * changed hands (paid, refunded) is exported; abandoned card attempts stay out.
 * Amounts are in CAD (the shop's base currency); ChargedAmount/ChargedCurrency
 * show what the customer actually paid when that was USD or EUR.
 */
export const bookkeepingCsv = (orders: any[], { paidOnly = true }: { paidOnly?: boolean } = {}): string => {
  const header = [
    "OrderID", "Date", "PaidAt", "Customer", "Email",
    "Country", "Province", "PostalCode",
    "Status", "PaymentStatus", "PaymentMethod", "FulfillmentStatus",
    "Subtotal", "Discount", "DiscountCode", "Shipping", "Tax", "Total", "Currency",
    "ChargedAmount", "ChargedCurrency",
    "RefundedAt", "RefundAmount", "RefundCurrency",
    "TrackingCarrier", "TrackingNumber", "ItemCount",
    // The Toronto calendar day the order was placed: Date/PaidAt are UTC moments, so an evening order
    // (and the last evening of a month or tax period) would otherwise land on the next day.
    "ShopDate", "PaidShopDate",
    // How the shopper found the shop (lib/visitSource.ts); older orders have only Source (referralSource).
    "Source", "Medium", "Campaign", "ReferringPage", "LandingPage",
  ];
  const money = (v: any) => (v === undefined || v === null || v === "" ? "" : (Number(v) || 0).toFixed(2));
  const kept = orders.filter(o => o.isTest !== true
    && (!paidOnly || ["paid", "refunded", "refund_pending"].includes(o.paymentStatus)));
  const rows = kept.map(o => {
    const address = o.customer?.address || o.customer?.billingAddress || {};
    const rate = Number(o.exchangeRate);
    // The card/PayPal payment was created for exactly expectedAmountMinor in expectedCurrency.
    const exact = o.expectedAmountMinor != null && Number.isFinite(Number(o.expectedAmountMinor)) && o.expectedCurrency;
    const charged = exact ? money(Number(o.expectedAmountMinor) / 100)
      : o.checkoutCurrency && o.checkoutCurrency !== "CAD" && rate > 0 ? money(Number(o.total || 0) * rate) : money(o.total);
    return [
      o.orderId || o.id,
      o.createdAt || "",
      o.paidAt || "",
      (o.customer?.name || "").replace(/[",\n]/g, " "),
      o.customer?.email || "",
      address.country || "",
      address.state || "",
      address.zip || "",
      o.status || "",
      o.paymentStatus || "",
      o.paymentMethod || "",
      o.fulfillmentStatus || (o.status === "completed" ? "delivered" : o.paymentStatus === "paid" ? "paid" : ""),
      money(o.subtotal),
      money(o.discount),
      o.appliedDiscount?.code || "",
      money(o.shipping),
      money(o.tax),
      money(o.total),
      "CAD",
      charged,
      exact ? String(o.expectedCurrency).toUpperCase() : o.checkoutCurrency || "CAD",
      o.refundedAt || "",
      // A partial refund (Stripe/PayPal Dashboard) keeps the order paid and only records refundedAmountMinor.
      o.refund?.amount != null ? money(o.refund.amount) : Number(o.refundedAmountMinor) > 0 ? money(Number(o.refundedAmountMinor) / 100) : "",
      o.refund?.currency || (Number(o.refundedAmountMinor) > 0 ? String(o.expectedCurrency || o.checkoutCurrency || "CAD").toUpperCase() : ""),
      o.trackingCarrier || "",
      o.trackingNumber || "",
      (o.items || []).reduce((acc: number, i: any) => acc + (i.quantity || 0), 0),
      orderDay(o.createdAt),
      o.paidAt ? orderDay(o.paidAt) : "",
      orderCameFrom(o)?.source || correctedSource(o.referralSource),
      orderCameFrom(o)?.medium || "",
      cleanAcquisition(o.acquisition)?.campaign || "",
      cleanAcquisition(o.acquisition)?.referrer || "",
      cleanAcquisition(o.acquisition)?.landingPage || "",
    ];
  });
  // A cell starting with = + - @ is run as a formula by spreadsheet apps: quote it as text.
  const cell = (v: any) => {
    const text = String(v);
    const safe = /^[=+\-@\t\r]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text) ? `'${text}` : text;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  return [header, ...rows].map(r => r.map(cell).join(",")).join("\n");
};
