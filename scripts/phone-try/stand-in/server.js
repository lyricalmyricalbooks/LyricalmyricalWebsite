// Stands in for src/app/lib/functionsBase.ts: every call the admin makes to the shop's server is answered here, in the
// page. It writes to the made-up shop what the server would write to the real one (scripts/admin-shots/fakeFirestore.js),
// so the next screen shows it, and says "practice" whenever the real call would have reached someone.
import { deleteField, doc, getDoc, getDocs, collection, setDoc, updateDoc } from "firebase/firestore";
import { shopAnswer } from "../../admin-shots/google.mjs";
import { launchesAnswer } from "../../admin-shots/launches.mjs";
import { live } from "../shop.js";
import { practice } from "../guards.js";

export const functionUrl = (name) => `https://example.com/${name}`;
const db = {}, now = () => new Date().toISOString();
const read = async (...path) => (await getDoc(doc(db, ...path))).data();
const merge = (path, data) => setDoc(doc(db, ...path), data, { merge: true });
const day = (n) => new Date(Date.now() - n * 864e5).toISOString();
class Refused extends Error { constructor(message, status = 400) { super(message); this.status = status; } }
const notHere = (what) => { throw new Refused(`${what} isn't part of this practice copy.`); };

// Two launches in launches.mjs are already out: they carry two of the press's own books here.
const OUT = { "salt-road": "the-hound", "night-ferry": "un-fantastico-altrove" }, IN = Object.fromEntries(Object.entries(OUT).map(([a, b]) => [b, a]));
const ours = (l) => { const b = live.books.find((x) => x.id === OUT[l.id]); return b ? { ...l, id: b.id, slug: b.slug, title: b.title, author: b.subtitle, photo: b.photos[0].url } : l; };
function launches(ask) {
  const a = launchesAnswer({ ...ask, ...(ask.id && { id: IN[ask.id] || ask.id }) });
  if (a.error) throw new Refused(a.error);
  if (["open", "release", "remind"].includes(ask.op)) practice("Practice page: no email was sent");
  return a.upcoming?.map ? { ...a, past: a.past.map(ours) } : ask.op === "one" ? ours(a) : a;
}

const rate = (id, name, amount, estimatedDays) => ({ id, name, carrier: "Canada Post", amount, currency: "CAD", estimatedDays });
const RATES = [rate("r1", "Regular Parcel", 14.82, 6), rate("r2", "Expedited Parcel", 17.35, 3), rate("r3", "Xpresspost", 24.6, 2), rate("r4", "Priority", 38.15, 1)];
async function label({ orderId, mode, rateId }) {
  const ops = ["order-operations", orderId], order = ["orders", orderId];
  if (mode === "rates") return { shipmentId: "practice", rates: RATES };
  if (mode === "voidLabel") { await updateDoc(doc(db, ...order), { labelUrl: deleteField(), trackingNumber: deleteField(), trackingCarrier: deleteField() }); practice("Practice page: no real label was taken back"); return { success: true, state: "pending" }; }
  if (mode === "clearPurchaseLock") { await merge(ops, { labelPurchasePending: false }); return { success: true }; }
  if (mode === "shippoOrder") return notHere("Shippo's own site");
  const price = RATES.find((r) => r.id === rateId) || RATES[1], trackingNumber = `7023210${String(Date.now()).slice(-9)}`, labelUrl = "https://example.com/label.pdf";
  await merge(order, { labelUrl, trackingNumber, trackingCarrier: "Canada Post", updatedAt: now() });
  await merge(ops, { labelBoughtAt: now(), labelPostage: { amount: price.amount, currency: "CAD" } });
  practice("Practice page: no postage was bought");
  return { success: true, labelUrl, trackingNumber };
}
async function refund({ orderId, amountMinor, restock, restockLines }) {
  const o = await read("orders", orderId); if (!o) throw new Refused("That order isn't here any more.", 404);
  const all = Math.round(o.total * 100), back = Math.min(all, (o.refundedAmountMinor || 0) + (amountMinor ?? all)), whole = back >= all;
  await merge(["orders", orderId], { refundedAmountMinor: back, paymentStatus: whole ? "refunded" : "partially_refunded", ...(whole ? { status: "refunded" } : {}), refundedAt: now(), ...(o.customerRequest?.status === "open" ? { customerRequest: { ...o.customerRequest, status: "handled", handledAt: now() } } : {}) });
  for (const l of restockLines || (restock ? o.items.map((i, index) => ({ index, quantity: i.quantity })) : [])) { const id = o.items[l.index]?.bookId, b = id && await read("books", id); if (b) await merge(["books", id], { stockLevel: (Number(b.stockLevel) || 0) + l.quantity }); }
  practice("Practice page: no money moved");
  return { status: "succeeded", provider: "stripe", refundedAmountMinor: back };
}
async function returned({ orderId, action, instructions, inspection }) {
  const o = await read("orders", orderId), ops = (await read("order-operations", orderId)) || {};
  const step = { ...(ops.returnCase || o.returnProgress || {}), state: action, updatedAt: now(), ...(instructions ? { instructions } : {}), ...(action === "inspected" ? { inspection: (inspection || []).map((r) => ({ ...r, ordered: o.items[r.index]?.quantity })) } : {}) };
  await merge(["orders", orderId], { returnProgress: { state: action, instructions: step.instructions || "" }, ...(["closed", "rejected"].includes(action) ? { customerRequest: { ...o.customerRequest, status: "handled", handledAt: now() } } : {}) });
  await merge(["order-operations", orderId], { returnCase: step });
  practice("Practice page: no email was sent");
  return { returnCase: step };
}
async function trade({ step, email, terms, details }) {
  const was = (await read("tradeAccounts", email)) || {}, status = { approve: "approved", add: "approved", resume: "approved", pause: "paused", decline: "declined" }[step];
  const account = { ...was, ...(details || {}), ...(terms || {}), ...(status ? { status } : {}), email, askedAt: was.askedAt || now() };
  await setDoc(doc(db, "tradeAccounts", email), account);
  practice("Practice page: no email was sent");
  return { account, emailed: true };
}
async function giftCard({ op, id, ...b }) {
  if (op === "issue") {
    const last4 = Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, "7"), code = `LMB-7XK2-M4QP-${last4}`, made = `g${Date.now()}`, minor = b.amountMinor || b.initialMinor || Math.round(Number(b.amount || 50) * 100);
    await setDoc(doc(db, "giftCards", made), { code, last4, balanceMinor: minor, initialMinor: minor, currency: "CAD", source: "admin", enabled: true, recipientName: b.recipientName || "", recipientEmail: b.recipientEmail || "", createdAt: now(), ledger: [] });
    if (b.sendEmail) practice("Practice page: no email was sent");
    return { ok: true, id: made, code, last4 };
  }
  const c = await read("giftCards", id); if (!c) throw new Refused("That card isn't here any more.", 404);
  if (op === "adjust") { const balanceMinor = Math.max(0, c.balanceMinor + b.deltaMinor); await merge(["giftCards", id], { balanceMinor }); return { ok: true, balanceMinor, appliedMinor: balanceMinor - c.balanceMinor, clamped: balanceMinor !== c.balanceMinor + b.deltaMinor }; }
  if (op === "setEnabled") await merge(["giftCards", id], { enabled: b.enabled });
  if (op === "setExpiry") await merge(["giftCards", id], { expiresOn: b.expiresOn || null });
  if (op === "resend") { if (b.to) await merge(["giftCards", id], { recipientEmail: b.to }); practice("Practice page: no email was sent"); }
  return { ok: true };
}
let queue = [
  { id: "q1", to: "nell@example.com", subject: "Your order LMB-1261 has shipped", kind: "shipping_confirmation", status: "pending", attempts: 2, nextAttemptAt: new Date(Date.now() + 18e5).toISOString(), lastError: "Gmail was busy. It will be tried again.", createdAt: null },
  { id: "q2", to: "theo.marsh@exmaple.com", subject: "Order confirmed: LMB-1262", kind: "order_confirmation", status: "failed", attempts: 8, nextAttemptAt: null, lastError: "The address doesn't exist.", createdAt: null }];
async function email(b) {
  if (b.action === "emailQueue") return { entries: queue };
  if (b.action === "verifyGmail") return { ok: true, user: "shop@example.com" };
  practice("Practice page: no email was sent");
  if (b.action === "retryEmail" || b.action === "cancelEmail") { queue = queue.filter((q) => q.id !== b.id); return { ok: true, status: "sent" }; }
  if (b.action === "replyToMessage") { const m = await read("contactMessages", b.messageId), reply = { at: now(), body: b.body, by: "You" }; await merge(["contactMessages", b.messageId], { status: "replied", replies: [...(m?.replies || []), reply] }); return { reply }; }
  return { ok: true, success: true };
}
let shippo = { configured: true, connected: true, hasToken: true, mode: "test", tokenHint: "practice", dynamicRatesEnabled: false, dynamicRateCountries: [], liveRateExtra: { enabled: false, amount: 0 } };

async function shop(ask) {
  switch (ask.action) {
    case "launches": return launches(ask);
    case "tradeAdmin": return trade(ask);
    case "giftCardAdmin": return giftCard(ask);
    case "aiWrite": if (ask.op === "checkClaude") return { ok: true }; return notHere("Writing with AI");
    case "image": return notHere("Touching up photos");
    case "inventoryLink": return notHere("The link to the inventory app");
    case "status": { const o = await read("orders", ask.orderId); return { status: o?.status || "", paymentStatus: o?.paymentStatus || "" }; }
    case "cancelOrder": await merge(["orders", ask.orderId], { status: "cancelled", cancelledAt: now() }); return { cancelled: true, stopped: [] };
    case "resolvePaymentMismatch": await merge(["orders", ask.orderId], { paymentMismatch: null }); return { ok: true };
    case "restockRefunded": await merge(["orders", ask.orderId], { inventoryRestockedAt: now() }); return { ok: true };
    case "webhookHealth": return { mode: "live", url: functionUrl("stripeWebhook"), found: true, enabled: true, wrongUrl: false, missingEvents: [], savedSecret: true, lastReceivedAt: day(0.1), lastEventType: "checkout.session.completed", lastFailureAt: null, lastFailure: null, actions: [] };
    case "verifyStripeKeys": return { activeMode: "live", live: { source: "stored", publishableKeyMode: "live", keyMode: "live", ok: true, accountId: "acct_practice", accountName: "Practice shop" }, test: { source: "none", publishableKeyMode: "missing" }, sameAccount: null };
    case "registerPaymentDomain": return { domain: "example.com", applePay: "active", googlePay: "active" };
    case "healthCheck": { const snap = await read("systemStatus", "health"); return { health: { ...(snap || {}), checkedAt: now(), at: now() } }; }
    case "backupNow": await merge(["systemStatus", "backup"], { lastAttemptAt: now(), lastSuccessAt: now(), finishedAt: now() }); return { ok: true };
    case "backups": if (ask.op === "list") return { backups: [0, 1, 2, 3, 4, 5, 6].map((n) => ({ day: day(n).slice(0, 10), createdAt: day(n), documents: 1284 - n * 3, complete: true, downloadable: true, hasExport: true })) }; return notHere("Putting back a backup");
    case "privacyExport": { const r = ask.requestId && await read("privacyRequests", ask.requestId); if (r) await merge(["privacyRequests", ask.requestId], { status: "exported" }); return { data: { email: ask.email, orders: [], note: "Practice" } }; }
    case "privacyErase": if (ask.requestId) await merge(["privacyRequests", ask.requestId], { status: "done", handledAt: now() }); practice("Practice page: nobody's data was touched"); return { keptOrders: [] };
    case "resetTraffic": return { ok: true };
    default: { const a = shopAnswer(ask, { query: "link=on", slugs: live.books.map((b) => b.slug), books: live.books }); if (a?.status >= 400) throw new Refused(a.json.error, a.status); return a?.json || { ok: true }; }
  }
}
const CALLS = {
  createStripeCheckoutSession: shop, createShippingLabel: label, sendTestEmail: email, refundOrder: refund, manageReturn: returned,
  markOrderPaid: async ({ orderId }) => { await merge(["orders", orderId], { paymentStatus: "paid", status: "processing", paidAt: now() }); return { ok: true }; },
  deleteTestOrders: async () => ({ deleted: 0 }), getShippoConfig: async () => shippo, saveShippoConfig: async () => notHere("Saving keys"),
  setShippoDynamicRates: async (b) => { shippo = { ...shippo, dynamicRatesEnabled: b.enabled, ...(b.countries ? { dynamicRateCountries: b.countries } : {}), ...(b.extra ? { liveRateExtra: b.extra } : {}) }; return shippo; },
  validateAddress: async () => ({ ok: true }), getShippoRates: async () => ({ rates: RATES }), shopAssistant: async () => notHere("This part of the assistant"),
  validateDiscountCode: async ({ code }) => { const d = (await getDocs(collection(db, "discounts"))).docs.map((x) => x.data()).find((x) => x.code === code); if (!d) throw new Refused("That code doesn't work."); return { discount: d }; },
};
export async function functionFetch(name, init = {}) {
  let body = {}; try { body = JSON.parse(init.body || "{}"); } catch { /* no words in it */ }
  await new Promise((r) => setTimeout(r, 140));
  const answer = (json, status = 200) => new Response(JSON.stringify(json), { status, headers: { "Content-Type": "application/json" } });
  try { return answer(CALLS[name] ? await CALLS[name](body) : { ok: true }); } catch (e) { if (!(e instanceof Refused)) console.error("[practice]", name, e); return answer({ error: e.message }, e.status || 500); }
}
