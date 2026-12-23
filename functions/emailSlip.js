// The Order slip look's order data (Settings › Notifications › Email look › Order slip).
// Turns an order into the plain-text slip that emailTheme.slipBox draws: numbered lines with
// covers, the ledger, the charged total and a status strip. Values stay plain text here;
// slipBox escapes them.
const { orderMoneyFmt, chargedTotalFmt } = require("./emailMoney");

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "1 Dec 2026" in the shop's time zone (Toronto), from an ISO time or a Date.
function slipDate(at) {
  const d = at ? new Date(at) : new Date();
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "numeric", day: "numeric" }).formatToParts(d);
  const get = type => Number(parts.find(p => p.type === type)?.value);
  return `${get("day")} ${MONTHS[get("month") - 1]} ${get("year")}`;
}

function lineSub(item) {
  const bits = [];
  if (item.variantName) bits.push(String(item.variantName));
  bits.push(`×${Number(item.quantity) || 1}`);
  if (item.promoGift) bits.push("Free gift");
  if (item.giftCard && item.giftCardDetails?.recipientEmail) bits.push(`For ${item.giftCardDetails.recipientName || item.giftCardDetails.recipientEmail}`);
  for (const addOn of Array.isArray(item.addOns) ? item.addOns : []) if (addOn?.label) bits.push(String(addOn.label));
  return bits.join(" · ");
}

function addressLines(order) {
  const a = order?.customer?.address || {};
  const street = [a.street, a.unit].filter(Boolean).join(", ");
  const city = [a.city, a.state, a.zip].filter(Boolean).join(" ");
  return [order?.customer?.name, street, city, a.country && !/^ca(nada)?$/i.test(String(a.country)) ? a.country : ""].filter(Boolean);
}

/**
 * The slip for one order email.
 * opts: { status: [left, right], prices (default true), tracking: [label, number], delivery: { heading, lines },
 *         shipTo (default true when the order has a street), at (slip date), total: [label, amount] override }
 * Returns { box, facts, preheader } for compileEmailTemplate.
 */
function orderSlip(order, { status = [], prices = true, tracking = null, delivery = null, shipTo = true, at = null, preheader = "", total = null } = {}) {
  const items = (Array.isArray(order?.items) ? order.items : []).filter(Boolean);
  const m = v => orderMoneyFmt(v, order);
  const lines = items.map(item => ({
    title: String(item.title || item.name || "Book"),
    sub: lineSub(item),
    price: prices ? m((Number(item.price) || 0) * (Number(item.quantity) || 1)) : "",
    image: String(item.photoUrl || ""),
  }));
  const applied = order?.appliedDiscount || {};
  const discountName = applied.automatic ? applied.title : applied.code;
  const ledger = prices ? [
    ["Subtotal", m(order?.subtotal)],
    [order?.shippingMethod ? `Shipping · ${order.shippingMethod}` : "Shipping", m(order?.shipping)],
    ...(order?.tax ? [["Tax", m(order.tax)]] : []),
    ...(order?.discount ? [[discountName ? `Discount (${discountName})` : "Discount", `−${m(order.discount)}`]] : []),
    ...(order?.giftCardAmount ? [["Gift card", `−${m(order.giftCardAmount)}`]] : []),
  ] : [];
  const facts = [];
  const address = addressLines(order);
  if (shipTo && order?.customer?.address?.street) facts.push(["Ship to", address]);
  if (delivery && Array.isArray(delivery.lines) && delivery.lines.length) facts.push([delivery.heading || "Delivery", delivery.lines]);
  return {
    box: {
      title: tracking ? "Tracking" : "Order slip",
      date: slipDate(at || order?.paidAt || order?.createdAt),
      tracking,
      lines,
      ledger,
      total: total || (prices ? ["Total", chargedTotalFmt(order)] : null),
      strip: status,
    },
    facts,
    preheader,
  };
}

// The slip each order email carries, by template (status strip, prices or tracking). Used for the
// test send and kept in step with the admin preview (emailPreviewData.ts › previewSlipOptions).
const SLIP_STATUS = {
  order_confirmation: { status: ["Paid · Packing next", "Thank you"], delivery: true },
  order_pending_payment: { status: ["Reserved · Awaiting payment", ""] },
  shipping_confirmation: { status: ["Shipped · On its way", ""], prices: false, tracking: true },
  delivery_update: { status: ["Out for delivery", ""], prices: false },
  order_cancelled: { status: ["Cancelled · Not charged", ""], prices: false, shipTo: false },
  trade_order: { status: ["Received · Packing next", "On invoice"] },
  order_refunded: { status: ["Refunded", ""], prices: false, shipTo: false, refunded: true },
};

// A sample slip for the admin's "Send test" (no real order involved).
function sampleSlip(templateId) {
  const kind = SLIP_STATUS[templateId];
  if (!kind) return null;
  const order = {
    currency: "CAD", subtotal: 35, shipping: 10, tax: 0, total: 45, shippingMethod: "Canada Post Expedited",
    items: [{ title: "Visions of Toronto", variantName: "Limited Edition", quantity: 1, price: 35 }],
    customer: { name: "Julianne Smith", address: { street: "120 Ossington Ave", city: "Toronto", state: "ON", zip: "M6J 2Z5", country: "CA" } },
  };
  return orderSlip(order, {
    status: kind.status, prices: kind.prices !== false, shipTo: kind.shipTo !== false,
    tracking: kind.tracking ? ["Canada Post tracking number", "123456789012"] : null,
    delivery: kind.delivery ? { heading: "Delivery", lines: ["Canada Post Expedited", "2-4 business days after dispatch"] } : null,
    total: kind.refunded ? ["Refunded", "CA$45.00"] : null,
  });
}

module.exports = { orderSlip, slipDate, addressLines, sampleSlip, SLIP_STATUS };
