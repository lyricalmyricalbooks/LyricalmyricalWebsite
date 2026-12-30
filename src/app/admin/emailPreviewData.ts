// Settings › Notifications › Live preview › "Preview with a real order" (pure, tested).
// Turns a recent order into the placeholder values the server would send, and draws the
// order table in the chosen email theme (light newsprint / dark Riso Noir).
import { risoPalette, SLIP_WORDS, slipFirstName, slipSteps, slipWords } from "./emailTheme";

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

function money(value: unknown, currency = "CAD"): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return "";
  const prefix = currency.toUpperCase() === "CAD" ? "CA$" : currency.toUpperCase() === "USD" ? "US$" : currency.toUpperCase() === "EUR" ? "€" : `${currency.toUpperCase()} `;
  return `${prefix}${n.toFixed(2)}`;
}

/** "18 December 2026" in the shop's time zone, as the server writes it (functions/emailSlip.js › slipDate). */
const longDate = (at: unknown, year = true) => {
  const d = new Date(at as any);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-GB", { timeZone: "America/Toronto", day: "numeric", month: "long", ...(year ? { year: "numeric" } : {}) });
};

/** Placeholder values from a real order. Missing details stay out, so the sample value shows. */
export function orderPreviewVars(order: any): Record<string, string> {
  if (!order) return {};
  const currency = String(order.expectedCurrency || order.currency || "CAD");
  const out: Record<string, string> = {};
  const put = (key: string, value: unknown) => { const text = String(value ?? "").trim(); if (text) out[key] = text; };
  put("customer_name", order.customer?.name);
  put("first_name", slipFirstName(order.customer?.name));
  put("ship_date", longDate(order.shippedAt || Date.now(), false));
  put("email", order.customer?.email);
  put("order_id", order.orderId || order.id);
  put("total_price", money(order.total, currency));
  put("payment_method", order.paymentMethod);
  put("shipping_method", order.shippingMethod);
  put("tracking_carrier", order.trackingCarrier);
  put("tracking_number", order.trackingNumber);
  put("status", order.fulfillmentStatus);
  return out;
}

/** The order table as the preview shows it, coloured from the email theme palette. */
export function previewItemsTable(order: any, theme?: string): string {
  const p = risoPalette(theme);
  const currency = String(order?.expectedCurrency || order?.currency || "CAD");
  const items: any[] = order?.items?.length ? order.items : [{ title: "Visions of Toronto - Limited Edition", quantity: 1, price: 35 }];
  const subtotal = order ? order.subtotal : 35;
  const shipping = order ? order.shipping : 10;
  const total = order ? order.total : 45;
  const row = (label: string, value: string, strong = false) =>
    `<tr${strong ? ` style="font-size:15px;font-weight:bold;border-top:1px solid ${p.rule};"` : ""}><td style="padding:${strong ? 15 : 8}px 0;color:${strong ? p.text : p.muted};">${label}</td><td style="padding:${strong ? 15 : 8}px 0;text-align:right;font-family:monospace;color:${p.text};">${value}</td></tr>`;
  return `<div style="margin:30px 0;border-top:1px solid ${p.hair};padding-top:20px;">`
    + `<h4 style="margin-top:0;">Order Details</h4>`
    + `<table style="width:100%;border-collapse:collapse;font-size:13px;color:${p.text};">`
    + items.map((i) => `<tr style="border-bottom:1px solid ${p.hair};"><td style="padding:10px 0;font-weight:bold;color:${p.text};">${esc(i.title || i.name || "Book")}${i.variantName ? ` (${esc(i.variantName)})` : ""} (x${Number(i.quantity) || 1})</td><td style="padding:10px 0;text-align:right;font-family:monospace;color:${p.text};">${money((Number(i.price) || 0) * (Number(i.quantity) || 1), currency)}</td></tr>`).join("")
    + row("Subtotal", money(subtotal, currency))
    + row("Shipping", money(shipping, currency))
    + row("Total", money(total, currency), true)
    + `</table></div>`;
}

/** The book's cover in a launch email (functions/launches.js › mailValues); a plain block where there is no picture to show. */
export function launchCover(photo: string, title: string, theme?: string): string {
  const p = risoPalette(theme);
  if (photo) return `<img src="${esc(photo)}" alt="${esc(title)}" width="180" style="display:block;width:180px;max-width:60%;height:auto;border:0;"/>`;
  return `<span style="display:block;width:180px;max-width:60%;height:240px;box-sizing:border-box;padding:18px;border:1px solid ${p.hair};font-weight:bold;color:${p.text};">${esc(title || "Your book's cover")}</span>`;
}

// ── Order slip look (Settings › Notifications › Email branding › Email look) ──
/** The headline each email shows in the Order slip look unless the owner writes one (functions/index.js › SLIP_HEADLINES). */
export const SLIP_HEADLINES: Record<string, string> = {
  order_confirmation: SLIP_WORDS.order_confirmation.headline, order_pending_payment: "Payment needed", shipping_confirmation: SLIP_WORDS.shipping_confirmation.headline,
  delivery_update: "Delivery update", order_cancelled: "Order cancelled", order_refunded: "Order refunded",
  abandoned_cart: "Still thinking?", customer_welcome: "Welcome", contact_reply: "Message received",
  gift_card: "A gift for you", review_request: "How's the book?",
  trade_approved: "You're in", trade_declined: "Your request", trade_order: "Order received",
  launch_joined: "You're on the list", launch_early: "You can buy it first", launch_out: "It's out", launch_reminder: "Still thinking about it?",
};

/** Which emails carry a slip, and what it shows (functions/emailSlip.js › SLIP_STATUS). */
const SLIP_STATUS: Record<string, { status: [string, string]; prices?: boolean; shipTo?: boolean; refunded?: boolean }> = {
  // The receipt and "on its way" have no status line: their own words and rows say it (emailTheme › SLIP_WORDS).
  order_confirmation: { status: ["", ""] },
  order_pending_payment: { status: ["Reserved, awaiting payment", ""] },
  trade_order: { status: ["Received, packing next", "On invoice"] },
  shipping_confirmation: { status: ["", ""], prices: false },
  delivery_update: { status: ["Out for delivery", ""], prices: false },
  order_cancelled: { status: ["Cancelled, not charged", ""], prices: false, shipTo: false },
  order_refunded: { status: ["Refunded", ""], prices: false, shipTo: false, refunded: true },
};

/** The slip the live preview draws for one email: from a real order when one is picked, else a sample. */
export function previewSlip(templateId: string, order: any = null, template: any = null): { box: any; facts: [string, string[]][] } | null {
  const kind = SLIP_STATUS[templateId];
  if (!kind) return null;
  const currency = String(order?.expectedCurrency || order?.currency || "CAD");
  const items: any[] = order?.items?.length ? order.items : [{ title: "Visions of Toronto", variantName: "Limited Edition", quantity: 1, price: 35 }];
  const prices = kind.prices !== false;
  const total = order ? order.total : 45;
  const a = order?.customer?.address || (order ? {} : { street: "120 Ossington Ave", city: "Toronto", state: "ON", zip: "M6J 2Z5" });
  const name = order?.customer?.name || (order ? "" : "Julianne Smith");
  const facts: [string, string[]][] = [];
  if (kind.shipTo !== false && a.street) facts.push(["Ship to", [name, [a.street, a.unit].filter(Boolean).join(", "), [a.city, a.state, a.zip].filter(Boolean).join(" ")].filter(Boolean)]);
  const words = templateId in SLIP_WORDS ? slipWords(templateId, template) : null;
  const local = ["pickup", "local_delivery"].includes(order?.fulfillment?.method) ? order.fulfillment : null;
  const country = a.country && !/^ca(nada)?$/i.test(String(a.country)) ? a.country : "";
  const address = a.street ? [name, [a.street, a.unit].filter(Boolean).join(", "), [a.city, a.state, a.zip].filter(Boolean).join(" "), country].filter(Boolean).join(", ") : "";
  const place = local?.address || {};
  const rows: [string, string[]][] | null = words ? slipSteps(templateId, words, {
    days: order ? order.shippingEstimate?.days : "3-7", terms: order?.shippingEstimate?.terms, address,
    carrier: order ? order.trackingCarrier || order.shippingMethod : "Canada Post", number: order ? order.trackingNumber : "123456789012",
    place: local ? { method: local.method, name: local.name || (local.method === "pickup" ? "Pickup" : "Local delivery"), lines: [[place.street, place.city, place.state, place.zip].filter(Boolean).join(", "), local.hours, local.estimate].filter(Boolean) } : null,
    digital: items.every((i) => i.digital || i.isDigital),
  }) as [string, string[]][] : null;
  const shipping = Number(order ? order.shipping : 10);
  return {
    box: {
      title: words?.boxTitle || "Your order",
      number: String(order ? order.orderId || order.id || "" : "LM-98241"),
      date: longDate(order?.paidAt || order?.createdAt || Date.now()),
      lines: items.map((i) => ({
        title: String(i.title || i.name || "Book"),
        sub: [i.variantName, Number(i.quantity) > 1 ? `${Number(i.quantity)} copies` : i.variantName ? "" : "1 copy"].filter(Boolean).join(", "),
        price: prices ? money((Number(i.price) || 0) * (Number(i.quantity) || 1), currency) : "",
        image: String(i.photoUrl || ""),
      })),
      ledger: prices ? [["Books", money(order ? order.subtotal : 35, currency)], [local ? (local.method === "pickup" ? "Pickup" : "Delivery") : "Shipping", shipping > 0 ? money(shipping, currency) : "Free"], ...(order?.tax ? [["Tax", money(order.tax, currency)]] : [])] : [],
      total: kind.refunded ? ["Refunded", money(total, currency)] : prices ? [words ? "Paid" : "Total", money(total, currency)] : null,
      strip: kind.status,
    },
    facts: rows || facts,
  };
}
