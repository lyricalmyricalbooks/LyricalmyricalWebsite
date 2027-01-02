// Made-up orders, readers and messages for the admin screenshots. The books and shop settings come from `live.json` when
// it is there (a local copy of the public catalogue, never committed), else from the few sample books below.
// `?big=1` fills the shop with years of a busy shop's records (about 3,000 orders, 120 books): judge speed on that.
import { addressKey, packingKey } from "../../src/app/admin/fulfillment";
import { starterLinkPage } from "../../src/shared/linkPage.ts";
import { templateBoard, TEMPLATES } from "../../src/app/admin/overview/overviewBoard.ts";
const BOARD = typeof location !== "undefined" && TEMPLATES.find((t) => t.id === new URLSearchParams(location.search).get("board"));
const BIG = typeof location !== "undefined" && new URLSearchParams(location.search).has("big");
const DAYS = BIG ? 900 : 90, more = (n) => (BIG ? Array.from({ length: n }, (_, i) => i) : []);
const live = Object.values(import.meta.glob("./live.json", { eager: true, import: "default" }))[0];
const day = (n, h = 10, m = 15) => { const d = new Date(Date.now() - n * 86400000); d.setHours(h, m, 0, 0); return d.toISOString(); };
const rand = (s) => { const x = Math.sin(s * 9301 + 49297) * 233280; return x - Math.floor(x); };
const SAMPLE = [["salt-road", "The Salt Road", "M. Okafor", 64, 24], ["winter-ledger", "Winter Ledger", "H. Lindqvist", 4, 31.5], ["night-ferry", "Night Ferry", "A. Duarte", 38, 26], ["glass-orchard", "Glass Orchard", "L. Byrne", 0, 28], ["low-tide", "Low Tide", "P. Moreau", 17, 23], ["blue-hour", "Blue Hour", "N. Haddad", 44, 27]]
  .map(([id, title, subtitle, stockLevel, retailPrice], i) => ({ id, slug: id, title, subtitle, stockLevel, retailPrice, status: "published", trackInventory: true, photos: [], categories: ["Books"], variants: [], tags: [], sortOrder: i, createdAt: day(90 - i) }));
const books = [...(live?.books || SAMPLE), ...more(114).map((i) => ({ ...SAMPLE[i % 6], id: `book-${i}`, slug: `book-${i}`, title: `${SAMPLE[i % 6].title} ${i + 2}`, sortOrder: 20 + i }))].map((b, i) => ({ ...b, stockLevel: [44, 105, 0, 48, 0, 4, 69, 0, 21][i % 9], status: i === 7 ? "draft" : b.status, ...(i === 3 ? { preorder: true, publishDate: day(-40).slice(0, 10) } : {}), ...(i === 0 ? { variants: [{ id: "signed", name: "Signed" }, { id: "plain", name: "Unsigned" }] } : {}) }));

const PEOPLE = [["Mara Ellison", "Toronto", "ON", "CA", "M6G 3H1"], ["Jon Takeda", "Vancouver", "BC", "CA", "V5K 0A1"], ["Priya Nair", "Montréal", "QC", "CA", "H2X 1Y4"], ["Leo Brandt", "Berlin", "", "DE", "10999"], ["Ada Kim", "Brooklyn", "NY", "US", "11211"], ["Sofia Conti", "Milano", "", "IT", "20121"], ["Theo Marsh", "Halifax", "NS", "CA", "B3H 1A1"], ["Noor Aziz", "London", "", "GB", "E8 1HP"]];
// One title never sells, so "Slow-moving stock" has something to say.
const pick = (x) => { const i = Math.floor(x * books.length); return i === 1 ? 0 : i; };
const orders = [], operations = [];
let n = 1180;
for (let d = DAYS - 1; d >= 0; d--) for (let k = 0; k < Math.floor(rand(d) * (BIG ? 7.6 : d < 8 ? 4.6 : 3.2)); k++) {
  const s = d * 10 + k; n += 1;
  // Half the orders come from regulars, half from readers who buy once.
  const place = PEOPLE[Math.floor(rand(s + 1) * PEOPLE.length)];
  const who = rand(s + 11) > 0.5 ? place : [`${["Nell", "Omar", "Rosa", "Finn", "Yuki", "Tara", "Hugo", "Lena", "Ravi", "Edie"][s % 10]} ${["Grant", "Silva", "Moss", "Kerr", "Ito", "Blum", "Vance"][Math.floor(rand(s + 13) * 7)]}`, ...place.slice(1)], b = books[pick(rand(s + 3))], b2 = rand(s + 4) > 0.72 ? books[Math.floor(rand(s + 6) * books.length)] : null;
  const items = [b, b2].filter(Boolean).map((x, i) => ({ id: x.id, bookId: x.id, title: x.title, quantity: i ? 1 : 1 + Math.floor(rand(s + 5) * 1.4), price: x.retailPrice, ...(x.preorder ? { preorder: true, releaseDate: x.publishDate } : {}), ...(x === books[0] ? (rand(s + 17) > 0.55 ? { variantName: "Signed", variant: "Signed", price: x.retailPrice + 12 } : { variantName: "Unsigned", variant: "Unsigned" }) : {}), image: x.photos?.[0]?.url, photoUrl: x.photos?.[0]?.url }));
  const subtotal = items.reduce((t, i) => t + i.price * i.quantity, 0), shipping = who[3] === "CA" ? 14 : 32, tax = who[3] === "CA" ? Math.round(subtotal * 5) / 100 : 0;
  const state = d === 0 && k === 0 ? "unpaid" : d < 3 ? "new" : d < 7 ? "shipped" : "delivered";
  const id = `o${n}`;
  orders.push({ id, orderId: `LMB-${n}`, orderNumber: `LMB-${n}`, createdAt: day(d, 9 + k * 2), updatedAt: day(Math.max(0, d - 1)), paymentStatus: state === "unpaid" ? "unpaid" : s === 45 ? "refunded" : "paid", paymentMethod: rand(s + 7) > 0.86 ? "PayPal" : "Stripe", currency: "CAD",
    status: state === "unpaid" ? "pending" : state === "new" ? "processing" : state === "shipped" ? "shipped" : "completed", fulfillmentStatus: state === "delivered" ? "delivered" : state === "shipped" ? "shipped" : "unfulfilled",
    ...(state === "shipped" || state === "delivered" ? { shippedAt: day(Math.max(0, d - 2)), trackingNumber: `7023210${n}4451`, carrier: "Canada Post" } : {}),
    subtotal, shipping, tax, ...(s % 7 === 2 ? { discount: Math.round(subtotal * 15) / 100, appliedDiscount: { code: s % 2 ? "WINTER15" : "FAIR10" } } : { discount: 0 }), total: subtotal + shipping + tax - (s % 7 === 2 ? Math.round(subtotal * 15) / 100 : 0), items, shippingMethod: "Expedited Parcel",
    customer: { name: who[0], email: `${(PEOPLE.includes(who) ? who[0].split(" ")[0] : who[0].replace(" ", ".")).toLowerCase()}@example.com`, phone: "416 555 0142", address: { line1: `${12 + s} Example Street`, address: `${12 + s} Example Street`, street: `${12 + s} Example Street`, city: who[1], province: who[2], state: who[2], country: who[3], postalCode: who[4], zip: who[4] } }, referralSource: ["google", "direct", "instagram", "newsletter"][s % 4],
    acquisition: { source: ["google", "direct", "instagram", "newsletter"][s % 4], medium: ["organic", "", "social", "email"][s % 4], campaign: s % 8 === 3 ? "winter-books" : s % 8 === 6 ? "art-book-fair" : "", landingPage: s % 3 ? "/" : `/books/${b.slug}`, firstSource: ["google", "instagram", "google", "chatgpt.com"][s % 4], firstPage: "/", firstAt: "2026-12-01" } });
  operations.push({ id, status: state === "new" ? "new" : "dispatched", notes: [], events: [{ at: day(d), message: "Order placed" }] });
}
// One order at each step of the order page: ready to pack, ready to ship, and a return at each stage.
const waiting = orders.filter((o) => o.fulfillmentStatus === "unfulfilled" && o.paymentStatus === "paid"), arrived = orders.filter((o) => o.fulfillmentStatus === "delivered");
const ops = (o) => operations.find((x) => x.id === o?.id) || {};
if (waiting[0]) ops(waiting[0]).addressReviewed = addressKey(waiting[0]);
if (waiting[1]) Object.assign(ops(waiting[1]), { addressReviewed: addressKey(waiting[1]), packed: packingKey(waiting[1]) });
if (waiting[2]) { Object.assign(waiting[2], { labelUrl: "https://example.com/label.pdf", trackingNumber: "7023210039414604", trackingCarrier: "Canada Post" }); Object.assign(ops(waiting[2]), { addressReviewed: addressKey(waiting[2]), packed: packingKey(waiting[2]), labelBoughtAt: day(0, 8) }); }
// Voided labels: one late (its order still waits for a new label), one still in time.
if (waiting[0]) Object.assign(ops(waiting[0]), { labelRefundOpen: true, labelRefunds: [{ state: "pending", trackingNumber: "7023210039418822", carrier: "Canada Post", transactionId: "tx_sample_1", refundId: "rf_sample_1", requestedAt: day(24), postage: { amount: 18.4, currency: "CAD" } }] });
if (waiting[1]) Object.assign(ops(waiting[1]), { labelRefundOpen: true, labelRefunds: [{ state: "refunded", trackingNumber: "7023210039411170", requestedAt: day(30), settledAt: day(12), postage: { amount: 14.05, currency: "CAD" } }, { state: "pending", trackingNumber: "7023210039416641", requestedAt: day(8) }] });
// Labels bought and never sent: one on a refunded order, one forgotten on an order that still waits (--query=labels=unused).
if (typeof location !== "undefined" && /labels=unused/.test(location.search)) {
  if (waiting[0]) { Object.assign(waiting[0], { labelUrl: "https://example.com/label.pdf", trackingNumber: "7023210039418822", trackingCarrier: "Canada Post", status: "cancelled", paymentStatus: "refunded" }); Object.assign(ops(waiting[0]), { labelBoughtAt: day(3), labelPostage: { amount: 18.4, currency: "CAD" }, labelRefunds: undefined, labelRefundOpen: undefined }); }
  if (waiting[2]) Object.assign(ops(waiting[2]), { labelBoughtAt: day(81) });
}
["requested", "approved", "received"].forEach((step, i) => { const o = arrived.at(-1 - i); if (!o) return;
  o.customerRequest = { type: "return", status: "open", createdAt: day(1), message: "Two corners were bent when it arrived. Could I send it back?" };
  if (step !== "requested") o.returnProgress = { state: step, instructions: "Post it to 12 Example Street, Toronto within 14 days. Please keep the wrapping." }; });
// Bookshops' orders: paid by card, on an open invoice, and one invoice past its day.
[["harbour", "Harbour Books", 2, 437.12, 28], ["harbour", "Harbour Books", 40, 776.88], ["papier", "Papier Paris", 12, 512.4], ["northwest", "Northwest Shelf", 66, 320, -6], ["northwest", "Northwest Shelf", 30, 1718.5]].forEach(([who, shop, ago, total, due], i) => {
  const id = `TRADE-7F3A19C2${i}E`;
  orders.push({ id, orderId: id, createdAt: day(ago), updatedAt: day(ago), total, subtotal: total, shipping: 0, tax: 0, discount: 0, currency: "CAD", paymentMethod: due == null ? "Stripe" : "Invoice", paymentStatus: due == null ? "paid" : "pending", status: due == null || due < 0 ? "completed" : "open", fulfillmentStatus: due == null || due < 0 ? "delivered" : "unfulfilled", referralSource: "Bookshops",
    trade: { account: `${who}@example.com`, shop, contact: "Dana Reyes", percent: 40, po: i ? "" : "PO-2210" }, ...(due == null ? {} : { tradeInvoice: { days: 30, openedAt: day(ago), dueAt: day(-due).slice(0, 10) } }),
    customer: { name: shop, email: `${who}@example.com`, address: { street: "1586 Queen St", city: "Halifax", state: "NS", zip: "B3J 2J1", country: "CA" } }, items: books.slice(0, 2).map((b) => ({ id: b.id, bookId: b.id, title: b.title, quantity: 4, price: Math.round(b.retailPrice * 60) / 100 })) });
  operations.push({ id, status: "new", notes: [], events: [{ at: day(ago), message: "Order placed" }] });
});
// The order page's rarer states, one order each (the screen finder asks for them with ?finder=1; screenshots stay as they were).
if (typeof location !== "undefined" && /[?&]finder=1/.test(location.search)) {
  const address = { line1: "1 Example Street", address: "1 Example Street", street: "1 Example Street", city: "Toronto", province: "ON", state: "ON", country: "CA", postalCode: "M6G 3H1", zip: "M6G 3H1" };
  const book = { id: books[0].id, bookId: books[0].id, title: books[0].title, quantity: 1, price: 30 };
  const add = (id, order, op = {}) => {
    const o = { id, orderId: `LMB-${id}`, orderNumber: `LMB-${id}`, createdAt: day(2), updatedAt: day(1), currency: "CAD", paymentMethod: "Stripe", paymentStatus: "paid", status: "processing", fulfillmentStatus: "unfulfilled", subtotal: 30, shipping: 14, tax: 0, discount: 0, total: 44, items: [book], stripePaymentIntentId: "pi_sample", customer: { name: "Mara Ellison", email: "mara@example.com", address }, ...order };
    orders.push(o);
    operations.push({ id, status: "new", notes: [], events: [{ at: day(2), message: "Order placed" }], addressReviewed: addressKey(o), ...op });
  };
  add("mismatch", { paymentStatus: "unpaid", status: "pending", paymentMismatch: { at: day(1), expected: 4400, received: 400, currency: "cad" } });
  add("leftout", { paymentStatus: "refunded", status: "refunded", inventoryRestockedAt: null });
  add("dispute", { disputeStatus: "needs_response", disputeId: "dp_sample" });
  add("twice", { duplicatePayments: [{ id: "pi_sample_2", paymentIntentId: "pi_sample_2", amount: 4400, currency: "cad", provider: "stripe", at: day(1) }] });
  add("giftshort", { paymentStatus: "unpaid", status: "pending", giftCardConflict: { at: day(1) }, giftCardRedemptions: [{ id: "g0", last4: "4F2A", amountMinor: 1000 }] });
  add("cancelask", { customerRequest: { type: "cancel", status: "open", createdAt: day(1), message: "I ordered twice by mistake." } });
  add("ebook", { items: [{ ...book, format: "PDF", digital: true }], shipping: 0, total: 30 });
  add("preorder", { items: [{ ...book, preorder: true, releaseDate: day(-30).slice(0, 10) }] });
  add("labelcheck", {}, { packed: packingKey({ items: [book] }), labelPurchasePending: true });
  add("applabel", { trackingSource: "inventory-app", trackingNumber: "7023210039419999", trackingCarrier: "Canada Post" }, { packed: packingKey({ items: [book] }) });
  add("etransfer", { paymentMethod: "e-Transfer", paymentStatus: "unpaid", status: "pending", stripePaymentIntentId: undefined });
  add("pickup", { fulfillmentSelection: { method: "pickup", label: "Pick up at the studio" }, shipping: 0, total: 30 }, { packed: packingKey({ items: [book] }) });
  add("testrun", { isTest: true });
  add("unusedlabel", { status: "cancelled", paymentStatus: "refunded", labelUrl: "https://example.com/label.pdf", trackingNumber: "7023210039418800", trackingCarrier: "Canada Post" }, { labelBoughtAt: day(3), labelPostage: { amount: 18.4, currency: "CAD" } });
  add("returned", { fulfillmentStatus: "delivered", status: "completed", customerRequest: { type: "return", status: "open", createdAt: day(1), message: "Could I send it back?" }, returnProgress: { state: "inspected", instructions: "Post it to 12 Example Street.", inspection: [{ index: 0, quantity: 1, ordered: 1, condition: "Like new" }] } });
  add("local", { fulfillmentSelection: { method: "local_delivery", label: "Local delivery" }, fulfillmentStatus: "ready_for_delivery" }, { packed: packingKey({ items: [book] }) });
}
// Checkouts begun and never paid (Visitors › Buying › Checkout trouble), and buyers who were found one way and bought another.
[["Ines Moreau", 2, 62], ["Tom Achebe", 6, 48], ["Ruth Calder", 13, 115]].forEach(([name, ago, total], i) => orders.push({ id: `unpaid${i}`, orderId: `LMB-unpaid${i}`, orderNumber: `LMB-9${i}0`, createdAt: day(ago), currency: "CAD", paymentMethod: "Stripe", paymentStatus: "unpaid", status: "pending", subtotal: total, total, items: [{ id: books[i].id, title: books[i].title, quantity: 1, price: total }], customer: { name, email: `reader${i}@example.com` } }));
orders.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
// `?link=on`: the link page switched on, with a few sales that came through it.
const LINK_ON = typeof location !== "undefined" && new URLSearchParams(location.search).get("link") === "on";
if (LINK_ON) orders.filter((o) => o.paymentStatus === "paid").slice(-9).forEach((o, i) => { if (i % 2) o.acquisition = JSON.stringify({ source: "instagram", medium: "social", landingPage: "/links", content: i === 3 ? "link-1" : `products-1.${books[i % 3].id}`, firstSeenAt: o.createdAt }); });
const asOrder = (o) => o.reverse();
const ids = books.map((b) => b.id);
// `?heads=1` is a shop with something to hear about today: fewer visits, and a post that took off.
const HEADS = typeof location !== "undefined" && new URLSearchParams(location.search).has("heads");
const analytics = Array.from({ length: DAYS + 10 }, (_, i) => { const v = Math.round((60 + 40 * Math.sin(i / 5) + rand(i) * 50) * (HEADS && i >= 1 && i <= 3 ? 0.25 : 1)); return { id: day(i).slice(0, 10), date: day(i).slice(0, 10), visits: v, visitors: Math.round(v * 0.7), pageViews: v * 3, views: v * 3, sources: { google: Math.round(v * 0.4), direct: Math.round(v * 0.3), instagram: Math.round(v * 0.2), newsletter: Math.round(v * 0.1) },
  searches: Object.fromEntries([["photobook", 5], ["poetry", 4], ["japan", 3], ["zine", 3], ["signed", 2], ["risograph", 2], ["box set", 1]].map(([w, k]) => [w, Math.round(rand(i * 7 + k) * k)])),
  noResults: Object.fromEntries([["darkroom", 2], ["tote bag", 2], ["gift wrap", 1], ["cyanotype", 1], ["calendar 2027", 1]].map(([w, k]) => [w, Math.round(rand(i * 5 + w.length) * k * 0.7)])),
  funnel: { view: Math.round(v * 0.62), add_to_cart: Math.round(v * 0.11), checkout_start: Math.round(v * 0.05), purchase: Math.round(v * 0.021) },
  checkout: { email: Math.round(v * 0.044), address: Math.round(v * 0.037), delivery: Math.round(v * 0.034), pay: Math.round(v * 0.024), fields: i % 3 ? 0 : 1, declined: i % 11 ? 0 : 1, failed: i % 17 ? 0 : 1 },
  links: { "winter-books": Math.round(rand(i + 3) * 4), "art-book-fair": HEADS && i < 2 ? 22 : Math.round(rand(i + 5) * 3), "fair-table-card": i < 9 ? Math.round(rand(i) * 4) : 0, bag_reminder: i % 6 ? 0 : 1 },
  deliveryTo: { Canada_seen: Math.round(v * 0.02), Canada_pay: Math.round(v * 0.017), "United States_seen": Math.round(v * 0.01), "United States_pay": Math.round(v * 0.007), Italy_seen: i % 3 ? 0 : 1, Italy_pay: i % 12 ? 0 : 1 },
  devices: { phone: Math.round(v * 0.55), computer: Math.round(v * 0.4), tablet: Math.round(v * 0.05) },
  bookViews: Object.fromEntries(ids.slice(0, 9).map((id, j) => [id, Math.round(v * (0.16 - j * 0.015))])),
  bookAdds: Object.fromEntries(ids.slice(0, 9).map((id, j) => [id, j === 2 ? 0 : Math.round(v * (0.03 - j * 0.003) * rand(i + j) * 2)])),
  bookDid: Object.fromEntries(ids.slice(0, 9).flatMap((id, j) => { const n = v * (0.16 - j * 0.015); return [[`${id}:photos`, Math.round(n * 0.7)], [`${id}:details`, Math.round(n * 0.3)], [`${id}:from:google`, Math.round(n * 0.5)], [`${id}:from:instagram`, Math.round(n * 0.3)], [`${id}:from:direct`, Math.round(n * 0.2)]]; })),
  wishlistAdds: Object.fromEntries(ids.slice(0, 5).map((id, j) => [id, Math.round(rand(i * 3 + j) * 1.1)])),
  unbuyableViews: Object.fromEntries(ids.slice(2, 5).map((id, j) => [id, Math.round(v * (0.06 - j * 0.015))])),
  categoryViews: { Photobooks: Math.round(v * 0.12), Zines: Math.round(v * 0.07), Books: Math.round(v * 0.05) },
  pageSpeed: i > 24 ? {} : Object.fromEntries([["home", 0.1, 0.45, 0.4], [`books ${books[2]?.slug}`, 0.12, 0.78, 0.45], [`books ${books[5]?.slug}`, 0.07, 0.64, 0.38]].flatMap(([k, part, slow, quick]) => [[`${k}:p:left`, Math.round(v * part * slow)], [`${k}:p:on`, Math.round(v * part * (1 - slow))], [`${k}:g:left`, Math.round(v * part * quick)], [`${k}:g:on`, Math.round(v * part * (1 - quick))]])),
  vitals: { phone_ggg: Math.round(v * 0.24), phone_pgg: Math.round(v * 0.1), phone_ogo: Math.round(v * 0.05), computer_ggg: Math.round(v * 0.2), computer_ggo: Math.round(v * 0.02) } }; });

export const seed = {
  books, orders: asOrder(orders), "order-operations": operations, analytics,
  shopChanges: [[0, 17, "price", { book: 42 }, { book: 38 }], [2, 24, "photo", { first: "a", all: "a" }, { first: "b", all: "b" }], ["dom", 4, "delivery", { ca: 18 }, { ca: 14 }, { ca: "Canada" }], [5, 20, "title", { title: "The Blue Hour" }, { title: "x" }]].map(([who, ago, kind, was, now, labels = {}]) => { const b = books[who]; return { id: `${day(ago).slice(0, 10)}_${b?.id || who}_${kind}`, kind, name: b?.title || "Books by post", bookId: b?.id || null, was, now, labels, day: day(ago).slice(0, 10), at: day(ago) }; }),
  settings: [{ id: "parcelPresets", presets: [["One paperback", 9, 6, 1, 320], ["Two paperbacks", 9, 6, 2, 620], ["Large photobook", 13, 10, 2, 1450]].map(([name, length, width, height, weight]) => ({ name, parcel: { length, width, height, weight } })) }, { id: "website", ...(LINK_ON ? { linkPage: { ...starterLinkPage(live?.pages || [], day(0).slice(0, 10)), on: true } } : {}), ...(live?.settings || { info: { storeName: "Lyricalmyrical Books", email: "hello@example.com" }, inventory: { lowStockThreshold: 5 } }), analytics: { ...(live?.settings?.analytics || {}), clarityProjectId: "abcd1234ef" }, taxes: { collect: true, rates: [{ country: "Canada", region: "", rate: 5 }, { country: "Canada", region: "Ontario", rate: 13 }, { country: "Canada", region: "Quebec", rate: 14.98 }, { country: "United States", region: "New York", rate: 8.88 }] } }, { id: "notifications" }],
  "shipping-profiles": live?.shipping || [], pages: live?.pages || [["about", "About"], ["open-call", "Open call"], ["stockists", "Stockists"]].map(([slug, title], i) => ({ id: `p${i + 1}`, title, slug, status: "published" })), authors: [],
  discounts: [
    { id: "d1", code: "WINTER15", type: "percentage", value: 15, appliesTo: "all", isActive: true, usageCount: 23, usageLimit: 100, method: "code", expiryDate: day(-20).slice(0, 10), createdAt: day(30) },
    { id: "d2", code: "FAIR10", type: "fixed", value: 10, appliesTo: "all", minOrderAmount: 60, isActive: true, usageCount: 8, method: "code", createdAt: day(44) },
    { id: "d3", title: "Free shipping over $120", code: "", type: "freeship", value: 0, method: "automatic", minOrderAmount: 120, isActive: true, usageCount: 31, createdAt: day(60) },
    { id: "d4", code: "LAUNCH20", type: "percentage", value: 20, appliesTo: "all", isActive: false, usageCount: 40, usageLimit: 40, method: "code", createdAt: day(80) },
  ],
  emailLog: [["mara", "Order confirmed: LMB-1268", "sent", 0.1], ["priya", "Order confirmed: LMB-1267", "sent", 0.2], ["nell", "Your order LMB-1261 has shipped", "queued", 0.4, "Gmail was busy."], ["noor", "Your order LMB-1264 has shipped", "sent", 1, "", 2], ["theo.marsh", "Order confirmed: LMB-1262", "failed", 4, "The address doesn't exist."], ["rosa", "How are you enjoying your book?", "fallback", 5, "Gmail refused the last email."], ["cleo", "You have a gift card", "sent", 6]]
    .map(([who, subject, status, days, error, attempt], i) => ({ id: `mail${i}`, at: new Date(Date.now() - days * 864e5).toISOString(), to: `${who}@example.com`, subject, status, keySource: "gmail", ...(error ? { error } : {}), ...(attempt ? { attempt } : {}) })),
  giftCards: [["4F2A", 50, 50, "Cleo Hart"], ["9KQ7", 32.5, 100, "Ben Osei"], ["T3MX", 0, 25, "Iris Lund"], ["7WPD", 75, 75, "Sam Reyes"]].map(([last4, bal, init, who], i) => ({ id: `g${i}`, code: `LMB-XXXX-XXXX-${last4}`, last4, balanceMinor: bal * 100, initialMinor: init * 100, currency: "CAD", source: "order", orderId: orders[i + 3]?.id, recipientName: who, recipientEmail: `${who.split(" ")[0].toLowerCase()}@example.com`, senderName: "Mara Ellison", purchaserEmail: "mara@example.com", enabled: true, emailedAt: day(i * 6), createdAt: day(i * 6 + 1), history: [{ at: day(i * 6 + 1), type: "issued", amountMinor: init * 100 }] })),
  reviews: [
    { id: "r1", bookId: ids[1], authorName: "Mara Ellison", rating: 5, title: "Beautifully made", body: "The paper and the binding are lovely. I read it in one sitting, then went straight back to the start.", status: "pending", createdAt: day(0) },
    { id: "r2", bookId: ids[0], authorName: "Leo Brandt", rating: 4, body: "Arrived in Berlin quickly and very well packed.", status: "pending", createdAt: day(1) },
    { id: "r3", bookId: ids[3], authorName: "Ada Kim", rating: 5, title: "A gift that landed", body: "Bought two, one for a friend who has not stopped talking about it.", status: "approved", createdAt: day(3), verified: true },
    { id: "r4", bookId: ids[6 % ids.length], authorName: "Theo Marsh", rating: 4, body: "Generous printing, great sequence.", status: "approved", createdAt: day(6), featured: true },
    ...more(400).map((i) => ({ id: `rb${i}`, bookId: ids[i % ids.length], authorName: `Reader ${i}`, rating: 3 + (i % 3), body: "Lovely printing and a great sequence.", status: i % 20 ? "approved" : "pending", createdAt: day(i * 2) })),
  ],
  "abandoned-carts": [[0, 0, 1, 0], [2, 2, 3, 1], [4, 4, 5, 0], [6, 3, 6, 1], [9, 1, 4, 0], [13, 5, 2, 0]].map(([d, who, b, back], i) => ({ id: `cart${i}`, cartKey: `cart${i}`, email: `${PEOPLE[who][0].split(" ")[0].toLowerCase()}@example.com`, customer: { name: PEOPLE[who][0], address: { city: PEOPLE[who][1], country: PEOPLE[who][3] } }, subtotal: books[b % books.length].retailPrice, createdAt: day(d, 8), updatedAt: day(d, 8), notified: d > 0, notifiedAt: d > 0 ? day(d, 9) : null, recovered: !!back, recoveredAt: back ? day(d - 1) : null, items: [{ title: books[b % books.length].title, quantity: 1, price: books[b % books.length].retailPrice }] })).concat(more(300).map((i) => ({ id: `cb${i}`, cartKey: `cb${i}`, email: `reader${i}@example.com`, customer: { name: `Reader ${i}` }, subtotal: 30, createdAt: day(i), updatedAt: day(i), notified: true, notifiedAt: day(i), recovered: i % 5 === 0, items: [{ title: books[i % books.length].title, quantity: 1, price: 30 }] }))),
  tradeAccounts: [["harbour", "Harbour Books", "Dana Reyes", "Halifax", "NS", "Canada", "approved", 40, "invoice", 30], ["papier", "Papier Paris", "Inès Morel", "Paris", "", "France", "approved", 40, "card", 30], ["northwest", "Northwest Shelf", "Theo Lang", "Vancouver", "BC", "Canada", "approved", 45, "invoice", 60], ["foghorn", "Foghorn Print & Paper", "Sam Osei", "St. John's", "NL", "Canada", "paused", 40, "card", 30], ["riverside", "Riverside Books", "Riley Chen", "Ottawa", "ON", "Canada", "asked"], ["okami", "Ōkami Photo Shop", "Aiko Mori", "Kyoto", "", "Japan", "asked"]]
    .map(([id, shop, contact, city, state, country, status, percent, pay, days], i) => ({ id: `${id}@example.com`, email: `${id}@example.com`, shop, contact, status, percent, pay, days, askedAt: day(i === 4 ? 0 : i === 5 ? 1 : 60 + i), website: `${id}.example`, taxNumber: i % 2 ? "" : "GST 12345 6789", address: { street: `${210 + i} Elgin St`, unit: "", city, state, zip: "K2P 1L6", country } })),
  contactMessages: [
    { id: "m1", name: "Noor Aziz", email: "noor@example.com", subject: "Stockist enquiry", message: "Hello, I run a small shop in Hackney and would love to carry three of your titles. Do you offer consignment, and what are your terms for the UK?\n\nBest,\nNoor", status: "new", createdAt: day(0, 8) },
    { id: "m2", name: "Jon Takeda", email: "jon@example.com", subject: "Where is my parcel?", message: "Tracking has not moved since Friday. Could you take a look?", status: "new", createdAt: day(1) },
    { id: "m3", name: "Sofia Conti", email: "sofia@example.com", subject: "Press copy", message: "I am writing about Italian photobooks this spring and would like to include you.", status: "read", createdAt: day(3) },
    { id: "m4", name: "Priya Nair", email: "priya@example.com", subject: "Thank you", message: "The signed copy arrived today. It is perfect.", status: "replied", replies: [{ body: "So glad!", at: day(4) }], createdAt: day(5) },
    ...more(300).map((i) => ({ id: `mb${i}`, name: `Reader ${i}`, email: `reader${i}@example.com`, subject: "A question about my order", message: "Hello, could you tell me when this ships?", status: i % 15 ? "read" : "new", createdAt: day(6 + i) })),
  ],
  clientErrors: [
    { id: "e1", kind: "script", message: "Cannot read properties of undefined (reading 'price')", section: "Book page", count: 12, lastPath: "/books/the-hound", paths: ["/books/the-hound", "/books/salt-roads"], lastSeenAt: day(1, 9), firstSeenAt: day(6), stack: "TypeError: Cannot read properties of undefined\n    at PriceLine (BookDetail)" },
    { id: "e2", kind: "script", message: "Loading a page part failed after an update", section: "Checkout", count: 3, lastPath: "/checkout", paths: ["/checkout"], lastSeenAt: day(2, 14), firstSeenAt: day(3), stack: "" },
  ],
  privacyRequests: [
    { id: "p1", email: "noor@example.com", type: "delete", status: "open", message: "Please remove my account.", createdAt: day(1, 10) },
    { id: "p2", email: "jon@example.com", type: "export", status: "open", createdAt: day(3, 16) },
    { id: "p3", email: "sofia@example.com", type: "export", status: "exported", createdAt: day(20) },
  ],
  systemStatus: [{ id: "backup", lastAttemptAt: day(0, 3), lastSuccessAt: day(0, 3), finishedAt: day(0, 3), ok: true, status: "ok", files: 412, copy: { ok: true, documents: 1284 }, export: { ok: true }, outside: { configured: true, ok: true, lastSuccessDay: day(0, 3).slice(0, 10), photos: { total: 412 } } }, { id: "health", checkedAt: new Date().toISOString(), pingedAt: new Date().toISOString(), checks: ["Stripe", "PayPal", "Shippo labels", "Email sending", "Nightly backup"].map((label) => ({ id: label, label, state: "ok", lastOkAt: day(0, 6) })) }],
  "audit-log": [["catalog", "Updated the price of “" + (books[0]?.title || "Field Notes") + "”"], ["inventory", "Stock set to 48 after a reprint"], ["shipping", "Marked order LMB-1048 as sent"], ["settings", "Changed the Canada shipping rate"], ["campaigns", "Created discount code WINTER15"], ["catalog", "Published “" + (books[1]?.title || "Night Swim") + "”"], ["shipping", "Bought a label for order LMB-1044"], ["campaigns", "Newsletter draft saved"], ["settings", "Turned on gift cards"]].map(([type, message], i) => ({ id: `al${i}`, type, message, createdAt: day(i >> 1, i * 2) })),
  stockAlerts: [2, 2, 2, 2, 7, 7, 4].map((b, i) => ({ id: `sa${i}`, bookId: ids[b % ids.length], email: `reader${i}@example.com`, status: "waiting", createdAt: day(i * 3) })),
  adminPrefs: [{ id: "overviewNotes", updatedAt: 2, data: JSON.stringify([{ id: "n1", day: day(22).slice(0, 10), text: "Newsletter sent" }, { id: "n2", day: day(9).slice(0, 10), text: "Art book fair weekend" }]) }, { id: "visitorGoals", updatedAt: 2, data: JSON.stringify({ sales: 4500, visits: 2600, signups: 12 }) }, { id: "visitorLinks", updatedAt: 2, data: JSON.stringify([["Winter books newsletter", "newsletter", "winter-books", 16, true, null], ["Art book fair reel", "post", "art-book-fair", 11, true, 40], ["Fair table card", "print", "fair-table-card", 9, false, 25]].map(([name, place, campaign, ago, mark, cost], i) => ({ id: `l${i}`, name, place, campaign, path: i ? "/links" : `/books/${books[0]?.slug}`, day: day(ago).slice(0, 10), mark, cost }))) }, { id: "seoChanges", updatedAt: 2, data: JSON.stringify({ seen: {}, changes: [["un-fantastico-altrove", 12], ["the-hound", 36], ["cream-show", 41]].map(([slug, ago], n) => [Math.max(n, books.findIndex((b) => b.slug === slug)), ago]).flatMap(([i, ago]) => (books[i] ? [{ key: `book:${books[i].id}`, name: books[i].title, day: day(ago).slice(0, 10) }] : [])) }) }, ...(BOARD ? [{ id: "overviewBoard", updatedAt: 2, data: (() => { const b = { ...templateBoard(BOARD.id), id: "shots" }; for (const band of b.bands) for (const w of band.widgets) if (w.type === "goal") w.config = { goal: 4500 }; return JSON.stringify({ v: 1, activeId: b.id, boards: [b], updatedAt: 2 }); })() }] : [])],
  adminSecrets: [{ id: "ai", voice: "Warm and plain-spoken. Canadian spelling. Say when a book is risograph-printed in Toronto.", claudeKey: "saved" }, { id: "claudeUsage", months: { [new Date().toISOString().slice(0, 7)]: { costMicros: 1840000, requests: 61 } } }, { id: "stripeWebhookStatus", ok: true, lastEventAt: day(0, 7), livemode: true }],
  newsletter: [...PEOPLE, ...[0, 1, 3, 6, 9, 10, 15, 16, 17, 22, 24, 31, 38, 39, 45].map((d) => [`Reader${d} X`, d])].map((p, i) => ({ id: `n${i}`, email: `${p[0].split(" ")[0].toLowerCase()}@example.com`, status: "subscribed", createdAt: day(i < PEOPLE.length ? i * 7 : p[1]), subscribedAt: day(i < PEOPLE.length ? i * 7 : p[1]), confirmedAt: day(i < PEOPLE.length ? i * 7 : p[1]) })).concat([2, 5].map((d) => ({ id: `np${d}`, email: `waiting${d}@example.com`, status: "pending", requestedAt: day(d), createdAt: day(d) }))).concat(more(1200).map((i) => ({ id: `nb${i}`, email: `reader${i}@example.com`, status: "subscribed", createdAt: day(i % DAYS), subscribedAt: day(i % DAYS), confirmedAt: day(i % DAYS) }))),
};

// What the finder also needs to reach the settings pages' pop-ups: stored keys, redirects and shipping profiles.
if (typeof location !== "undefined" && /[?&]finder=1/.test(location.search)) {
  const site = seed.settings.find((x) => x.id === "website");
  site.payments = { ...site.payments, stripe: { ...site.payments?.stripe, connected: true, secretKeyStored: true, testSecretKeyStored: true }, paypal: { ...site.payments?.paypal, connected: true, clientSecretStored: true, testClientSecretStored: true }, manualMethods: [{ id: "etransfer", name: "e-Transfer", instructions: "Send it to hello@example.com.", enabled: true }] };
  seed.settings.push({ id: "redirects", items: [{ from: "/old-shop", to: "/", createdAt: day(5) }] });
  seed.adminSecrets = [...seed.adminSecrets.filter((x) => x.id !== "ai"), { ...seed.adminSecrets.find((x) => x.id === "ai"), geminiKey: "saved", openrouterKey: "saved" }, { id: "gmail", appPassword: "saved" }, { id: "resend", apiKey: "saved" }, { id: "addressLookup", googlePlacesKey: "saved" }, { id: "stripe", secretKey: "saved", testSecretKey: "saved" }, { id: "paypal", clientSecret: "saved", testClientSecret: "saved" }];
  const zone = (id, name, countries) => ({ id, name, countries, rates: [{ id: `${id}-r1`, name: "Standard", type: "flat", price: 14 }] });
  seed["shipping-profiles"] = [{ id: "unpriced", name: "Unpriced", zones: [{ id: "z4", name: "Canada", countries: ["Canada"], rates: [] }] }, { id: "general-profile", name: "General Profile", zones: [zone("z1", "Canada", ["Canada"]), zone("z2", "United States", ["United States"])] }, { id: "prints", name: "Prints", zones: [zone("z3", "Canada", ["Canada"])] }];
}

// Books with photos, a box set and a download file, so the book editor's own pop-ups have something to work on.
if (typeof location !== "undefined" && /[?&]finder=1/.test(location.search)) {
  const picture = (colour) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="${colour}"/></svg>`)}`;
  seed.books[1] = { ...seed.books[1], photos: [{ id: "ph1", url: picture("#c96"), altText: "A rust-coloured cover" }, { id: "ph2", url: picture("#69c") }], bundleItems: [{ bookId: seed.books[2].id, quantity: 1 }], description: "<p>A ledger of one winter.</p>", metaTitle: "Winter Ledger", metaDescription: "A ledger of one winter." };
  seed.books[4] = { ...seed.books[4], format: "E-book (PDF)", digitalFileName: "low-tide.pdf", digitalFilePath: "digital/low-tide.pdf" };
}

// ?covers=1: a made-up cover for every book, so the phone app's picture-led screens look as they do with a real shop's photos.
if (typeof location !== "undefined" && /[?&]covers=1/.test(location.search)) {
  const inks = [["#1f4e79", "#ffcca2"], ["#b9573a", "#efede8"], ["#3c5a3e", "#f0c7f9"], ["#1f1e1b", "#f08a3c"], ["#a9e8c6", "#1f1e1b"], ["#ffd9d1", "#a8372a"]];
  const cover = (title, [paper, ink]) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="760"><rect width="600" height="760" fill="${paper}"/><circle cx="420" cy="250" r="150" fill="${ink}" opacity=".85"/><text x="48" y="620" font-family="sans-serif" font-size="64" font-weight="700" fill="${ink}">${title.split(" ").slice(0, 2).join(" ")}</text></svg>`)}`;
  seed.books = seed.books.map((b, i) => (b.photos?.length ? b : { ...b, photos: [{ id: `cover${i}`, url: cover(b.title, inks[i % inks.length]) }] }));
  // Postage, ways to pay and pickup as a shop that sells has them, for the phone app's settings screens.
  const rate = (id, name, base, additional, days, more) => ({ id, name, type: "flat", enabled: true, base, additional, perKg: 0, percent: 0, handlingFee: 0, freeOver: null, minPrice: null, maxPrice: null, minWeight: null, maxWeight: null, minItems: null, maxItems: null, deliveryDays: days, note: "", ...more });
  const zone = (id, name, countries, rates) => ({ id, name, countries, continents: [], restOfWorld: !countries.length, rates });
  seed["shipping-profiles"] = [
    { id: "general-profile", name: "General Profile", freeShippingOver: 150, handlingFee: null, defaultItemWeightG: 500, zones: [zone("z1", "Canada", ["CA"], [rate("r1", "Standard", 14, 4, "3-5"), rate("r2", "Express", 24, 6, "1-2", { minWeight: 1000, enabled: false })]), zone("z2", "United States", ["US"], [rate("r3", "Standard", 19, 6, "6-10")]), zone("z3", "Europe", ["IT", "FR", "DE", "ES", "NL"], [rate("r4", "Airmail", 32, 9, "10-15")]), zone("z4", "Everywhere else", [], [rate("r5", "Airmail", 38, 11, "15-20")])] },
    { id: "zines", name: "Zines", freeShippingOver: null, handlingFee: null, defaultItemWeightG: 150, zones: [zone("z5", "Canada", ["CA"], [rate("r6", "Letter post", 5, 1, "4-7")])] },
  ];
  const site = seed.settings.find((x) => x.id === "website");
  site.payments = { ...site.payments, stripe: { ...site.payments?.stripe, connected: true, applePay: true, publicKey: `pk_live_${"x".repeat(24)}`, secretKeyStored: true }, paypal: { ...site.payments?.paypal, connected: false }, footerBadges: ["visa", "mastercard", "applepay"], manualMethods: [{ id: "manual_1", type: "bank", name: "E-transfer", instructions: "Send it to books@example.com with your order number.", enabled: true }] };
  seed.adminSecrets = [...(seed.adminSecrets || []).filter((x) => x.id !== "stripe"), { id: "stripe", secretKey: "saved" }];
  site.location = { street: "12 Made-up Lane", city: "Toronto", state: "Ontario", zip: "M6G 1A1", country: "Canada", ...site.location };
  site.policies = { shipping: "We send books within three days, from Toronto.", privacy: "We keep what we need to send your order.", ...site.policies };
  site.localFulfillment = { enabled: true, pickupLocations: [{ id: "studio", enabled: true, name: "The studio", price: 0, postalPrefixes: ["M"], address: { street: "", city: "Toronto", state: "ON", zip: "", country: "Canada" }, instructions: "Ring the second bell.", hours: "Fridays, 12 to 6", estimate: "In 1 or 2 working days" }], deliveryZones: [{ id: "downtown", enabled: false, name: "Downtown", price: 6, minimumSubtotal: 40, postalPrefixes: ["M5V", "M6G"], postalCodes: [], instructions: "", estimate: "Within 2 working days" }] };
}
