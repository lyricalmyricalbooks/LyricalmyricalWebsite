// The Order slip look's order data (Settings › Notifications › Email look › Order slip).
// Turns an order into the plain-text slip that emailTheme.slipBox draws: the order number and date, lines with
// covers, the ledger, the charged total and a status line. Values stay plain text here;
// slipBox escapes them.
const { orderMoneyFmt, chargedTotalFmt } = require("./emailMoney");
const { slipWords, slipSteps } = require("./emailTheme");

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

// "1 December 2026" (or "1 December" without the year) in the shop's time zone (Toronto), from an ISO time or a Date.
function slipDate(at, { year = true } = {}) {
  const d = at ? new Date(at) : new Date();
  if (Number.isNaN(d.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "numeric", day: "numeric" }).formatToParts(d);
  const get = type => Number(parts.find(p => p.type === type)?.value);
  return `${get("day")} ${MONTHS[get("month") - 1]}${year ? ` ${get("year")}` : ""}`;
}

function lineSub(item) {
  const bits = [];
  if (item.variantName) bits.push(String(item.variantName));
  const count = Number(item.quantity) || 1;
  // "Signed copy" says it already; a plain book says "1 copy".
  if (item.giftCard) { if (count > 1) bits.push(`${count} cards`); }
  else if (count > 1 || !bits.length) bits.push(count === 1 ? "1 copy" : `${count} copies`);
  if (item.promoGift) bits.push("Free gift");
  if (item.giftCard && item.giftCardDetails?.recipientEmail) bits.push(`For ${item.giftCardDetails.recipientName || item.giftCardDetails.recipientEmail}`);
  for (const addOn of Array.isArray(item.addOns) ? item.addOns : []) if (addOn?.label) bits.push(String(addOn.label));
  return bits.join(", ");
}

function addressLines(order) {
  const a = order?.customer?.address || {};
  const street = [a.street, a.unit].filter(Boolean).join(", ");
  const city = [a.city, a.state, a.zip].filter(Boolean).join(" ");
  return [order?.customer?.name, street, city, a.country && !/^ca(nada)?$/i.test(String(a.country)) ? a.country : ""].filter(Boolean);
}

/**
 * The slip for one order email.
 * opts: { title (the box's heading), status: [left, right], rows (ruled rows from slipSteps, in place of ship-to and delivery), prices (default true), tracking: [label, number], delivery: { heading, lines },
 *         shipTo (default true when the order has a street), at (slip date), total: [label, amount] override }
 * Returns { box, facts, preheader } for compileEmailTemplate.
 */
function orderSlip(order, { title = "Your order", status = [], rows = null, totalLabel = "Total", prices = true, tracking = null, delivery = null, shipTo = true, at = null, preheader = "", total = null } = {}) {
  const items = (Array.isArray(order?.items) ? order.items : []).filter(Boolean);
  const m = v => orderMoneyFmt(v, order);
  const lines = items.map(item => ({
    title: String(item.title || item.name || "Book"),
    sub: lineSub(item),
    price: prices ? m((Number(item.price) || 0) * (Number(item.quantity) || 1)) : "",
    image: String(item.photoUrl || ""),
  }));
  const local = ["pickup", "local_delivery"].includes(order?.fulfillment?.method) ? order.fulfillment.method : "";
  const applied = order?.appliedDiscount || {};
  const discountName = applied.automatic ? applied.title : applied.code;
  const ledger = prices ? [
    ["Books", m(order?.subtotal)],
    ...(order?.shippingMethod || local || Number(order?.shipping) > 0 ? [[local === "pickup" ? "Pickup" : local ? "Delivery" : "Shipping", Number(order?.shipping) > 0 ? m(order.shipping) : "Free"]] : []),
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
      title,
      number: String(order?.orderId || ""),
      date: slipDate(at || order?.paidAt || order?.createdAt),
      tracking,
      lines,
      ledger,
      total: total || (prices ? [totalLabel, chargedTotalFmt(order)] : null),
      strip: status,
    },
    facts: rows || facts,
    preheader,
  };
}

// The two emails with their own words and rows (emailTheme.js › SLIP_WORDS): the receipt and "on its way".
// about: what slipSteps needs beyond the order itself ({ place, digital, carrier, number }).
function letterSlip(templateId, order, template, about = {}, extra = {}) {
  const words = slipWords(templateId, template);
  const est = order?.shippingEstimate || {};
  const [name, ...rest] = addressLines(order);
  return orderSlip(order, {
    title: words.boxTitle, totalLabel: "Paid", prices: templateId === "order_confirmation",
    rows: slipSteps(templateId, words, { days: est.days, terms: est.terms, address: order?.customer?.address?.street ? [name, ...rest].join(", ") : "", ...about }),
    ...extra,
  });
}

// The slip each order email carries, by template (status strip, prices or tracking). Used for the
// test send and kept in step with the admin preview (emailPreviewData.ts › previewSlipOptions).
const SLIP_STATUS = {
  order_pending_payment: { status: ["Reserved, awaiting payment", ""] },
  delivery_update: { status: ["Out for delivery", ""], prices: false },
  order_cancelled: { status: ["Cancelled, not charged", ""], prices: false, shipTo: false },
  trade_order: { status: ["Received, packing next", "On invoice"] },
  order_refunded: { status: ["Refunded", ""], prices: false, shipTo: false, refunded: true },
};

// A sample slip for the admin's "Send test" (no real order involved).
function sampleSlip(templateId, template) {
  const kind = SLIP_STATUS[templateId];
  const letter = ["order_confirmation", "shipping_confirmation"].includes(templateId);
  if (!kind && !letter) return null;
  const order = {
    orderId: "LM-98241", shippingEstimate: { days: "3-7" },
    currency: "CAD", subtotal: 35, shipping: 10, tax: 0, total: 45, shippingMethod: "Canada Post Expedited",
    items: [{ title: "Visions of Toronto", variantName: "Limited Edition", quantity: 1, price: 35 }],
    customer: { name: "Julianne Smith", address: { street: "120 Ossington Ave", city: "Toronto", state: "ON", zip: "M6J 2Z5", country: "CA" } },
  };
  if (letter) return letterSlip(templateId, order, template, templateId === "shipping_confirmation" ? { carrier: "Canada Post", number: "123456789012" } : {});
  return orderSlip(order, {
    status: kind.status, prices: kind.prices !== false, shipTo: kind.shipTo !== false,
    total: kind.refunded ? ["Refunded", "CA$45.00"] : null,
  });
}

module.exports = { orderSlip, letterSlip, slipDate, addressLines, sampleSlip, SLIP_STATUS };
