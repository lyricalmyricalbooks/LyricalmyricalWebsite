// The Assistant and the Bookshops page: who asks for access, who may order at trade prices, and which invoices are still
// open. Every step is a named button (the frame of assistantPress.js): nothing here changes a shop's account. The owner's
// press runs the page's own step (functions/trade.js › tradeAdminSteps), which checks everything again and emails the shop.
//
//   trade.step  { do: approve|decline|pause|resume|terms|add, shop?, percent?, pay?, days?, …details for add }
//
// The AI reads a shop's name, its terms and its open invoices. Who works there, their email and their address stand on the
// owner's card only.
"use strict";
const { DEFAULT_TRADE_TERMS, MAX_TRADE_DAYS, MAX_TRADE_PERCENT, cleanTradeTerms, openTradeInvoice, tradeInvoiceOverdue } = require("./shared/tradeOrder");
const { REFUSALS, TradeError, cleanDetails, cleanEmail } = require("./trade");
const { websiteOrderNumber } = require("./inventoryLink");
const { shopDate } = require("./shared/preorder");

const TRADE = ["approve", "decline", "pause", "resume", "terms", "add"];
const fold = (v) => String(v || "").normalize("NFKD").replace(/\p{M}/gu, "").trim().toLowerCase().replace(/\s+/g, " ");
const row = (label, words) => ({ label, text: String(words ?? "") });
const cad = (n) => `CA$${(Math.round(Number(n) * 100) / 100 || 0).toFixed(2)}`;
const payWords = (t) => (t.pay === "invoice" ? `On invoice, ${t.days} days to pay` : "By card when they order");
const addressLine = (a = {}) => [a.street, a.unit, a.city, a.state, a.zip, a.country].map((v) => String(v || "").trim()).filter(Boolean).join(", ");

const accountsOf = async (get, db) => (await get(db.collection("tradeAccounts").limit(1000))).docs.map((d) => ({ ...d.data(), email: d.id }));
/** Trade orders on an invoice nobody has paid yet, the first one due first. */
async function openInvoices(get, db, today) {
  const snap = await get(db.collection("orders").where("paymentStatus", "==", "pending").limit(500));
  return snap.docs.map((d) => ({ ...d.data(), id: d.id })).filter((o) => o.isTest !== true && openTradeInvoice(o))
    .map((o) => ({ id: o.id, shop: String(o.trade?.shop || "").slice(0, 120), account: o.trade?.account || "", total: Number(o.total) || 0, due: o.tradeInvoice.dueAt || "", late: tradeInvoiceOverdue(o, today) }))
    .sort((a, b) => a.due.localeCompare(b.due));
}

/** The look-up: names, terms and open invoices. */
async function bookshopsForAi({ db, now }) {
  const get = (ref) => ref.get();
  const [accounts, invoices] = await Promise.all([accountsOf(get, db), openInvoices(get, db, shopDate(now))]);
  const status = { asked: "waiting for the owner's answer", approved: "can order", declined: "declined", paused: "paused" };
  return {
    shops: accounts.slice(0, 200).map((a) => ({
      shop: String(a.shop || "").slice(0, 120), status: status[a.status] || status.asked,
      ...(["approved", "paused"].includes(a.status) ? { percentOff: Number(a.percent) || 0, pays: a.pay === "invoice" ? `on invoice within ${a.days} days` : "by card" } : { asked: String(a.askedAt || "").slice(0, 10) }),
    })),
    openInvoices: invoices.slice(0, 100).map((i) => ({ order: websiteOrderNumber(i.id), shop: i.shop, totalCAD: i.total, due: i.due, late: i.late })),
    note: "Bookshops that order on the website at trade prices. Shops that sell the books for the owner are in money_coming instead.",
  };
}
/** For what waits today: how many ask, and the invoices past their day. */
async function tradeWaiting({ db, now }) {
  const [asked, invoices] = await Promise.all([db.collection("tradeAccounts").where("status", "==", "asked").limit(100).get(), openInvoices((ref) => ref.get(), db, shopDate(now))]);
  return { asking: asked.docs.map((d) => String(d.data().shop || "").slice(0, 120)), late: invoices.filter((i) => i.late) };
}

/** `kit` = assistantActions.js's own helpers. */
function tradeActs({ refuse, text }) {
  const plain = (work) => { try { return work(); } catch (err) { if (err instanceof TradeError) return refuse(err.message); throw err; } };
  /** The terms asked for, over the ones there are. */
  const termsOf = (r, now) => {
    const pay = r.pay === undefined ? (r.days !== undefined ? "invoice" : now.pay) : r.pay;
    const terms = cleanTradeTerms({ percent: r.percent ?? now.percent, pay, days: r.days ?? now.days ?? DEFAULT_TRADE_TERMS.days });
    return terms || refuse(`Choose a discount from 1% to ${MAX_TRADE_PERCENT}%, card or invoice, and 1 to ${MAX_TRADE_DAYS} days to pay.`);
  };
  async function shopOf({ db, get }, request) {
    const all = await accountsOf(get, db), email = text(request.account, 254);
    if (email) return all.find((a) => a.email === email) || refuse("That shop isn't on your list any more.");
    const said = fold(request.shop);
    // "Approve the new shop": one waiting is the one meant.
    if (!said) { const asking = all.filter((a) => a.status === "asked"); return ["approve", "decline"].includes(request.do) && asking.length === 1 ? asking[0] : refuse(`Say which bookshop.${all.length ? ` There is: ${all.slice(0, 12).map((a) => a.shop).join("; ")}.` : " There are none yet."}`); }
    const exact = all.filter((a) => fold(a.shop) === said || a.email === said), found = exact.length ? exact : all.filter((a) => fold(a.shop).includes(said));
    if (found.length === 1) return found[0];
    return refuse(`${found.length ? "More than one bookshop fits that name." : "I can't find that bookshop."}${all.length ? ` There is: ${all.slice(0, 12).map((a) => a.shop).join("; ")}.` : " There are none yet."}`);
  }

  async function tradeStep(ctx, request) {
    const { db, get, now } = ctx;
    let step = TRADE.includes(request.do) ? request.do : refuse("Say what to do with the bookshop.");
    const terms = (t) => [row("Discount", `${t.percent}% off the full price`), row("Pays", payWords(t))];
    if (step === "add") {
      const email = cleanEmail(request.email) || refuse("Give the shop's email address: that is what they sign in with.");
      const details = plain(() => cleanDetails({ shop: request.shop, contact: request.contact || request.shop, website: request.website, taxNumber: request.taxNumber, address: { street: request.street, unit: request.unit, city: request.city, state: request.province, zip: request.postalCode, country: request.country || "Canada" } }));
      if ((await get(db.collection("tradeAccounts").doc(email))).exists) refuse("A shop with this email is already on your list.");
      const agreed = termsOf(request, DEFAULT_TRADE_TERMS);
      return {
        act: "trade", button: `Add ${details.shop} and email them`, summary: `Add the bookshop ${details.shop}, ${agreed.percent}% off`,
        says: [row("Shop", details.shop), row("Contact", details.contact), row("Signs in with", email), row("Address", addressLine(details.address)), ...terms(agreed)], warn: "They can order right away, and get an email that says so.",
        args: { step, body: { email, details, terms: agreed } }, state: null, again: request,
      };
    }
    const a = await shopOf(ctx, request);
    // Terms for a shop that still waits for an answer are a yes with those terms.
    if (step === "terms" && a.status === "asked") step = "approve";
    const why = REFUSALS[step][a.status];
    if (why) refuse(why);
    const about = [row("Shop", a.shop), row("Contact", [a.contact, a.email].filter(Boolean).join(", ")), row("Address", addressLine(a.address))];
    const frame = (rest) => ({ act: "trade", args: { step, body: { email: a.email } }, state: [a.status, a.percent ?? null, a.pay || "", a.days ?? null], again: { ...request, account: a.email }, ...rest });
    if (step === "approve") {
      const agreed = termsOf(request, a.percent ? a : DEFAULT_TRADE_TERMS);
      return frame({ button: `Approve ${a.shop} and email them`, summary: `Approve the bookshop ${a.shop}, ${agreed.percent}% off`, says: [...about, ...(a.website ? [row("Website", a.website)] : []), ...(a.taxNumber ? [row("Tax number", a.taxNumber)] : []), ...terms(agreed)], warn: "They can order right away, and get an email that says so.", args: { step, body: { email: a.email, terms: agreed } } });
    }
    if (step === "decline") return frame({ button: `Decline ${a.shop} and email them`, summary: `Decline the bookshop ${a.shop}`, says: about, warn: "They get a short, polite email. You can still approve them later." });
    if (step === "resume") return frame({ button: `Let ${a.shop} order again`, summary: `Let the bookshop ${a.shop} order again`, says: [row("Shop", a.shop), ...terms(a)] });
    if (step === "terms") {
      const agreed = termsOf(request, a);
      if (agreed.percent === a.percent && agreed.pay === a.pay && (agreed.pay === "card" || agreed.days === a.days)) refuse("Those are its terms already.");
      return frame({ button: `Change the terms of ${a.shop}`, summary: `Change the terms of ${a.shop}: ${agreed.percent}% off, ${agreed.pay === "invoice" ? `invoice, ${agreed.days} days` : "by card"}`, says: [row("Shop", a.shop), row("Discount", `${a.percent}% now, then ${agreed.percent}%`), row("Pays", payWords(a) === payWords(agreed) ? payWords(a) : `${payWords(a)} now, then: ${payWords(agreed)}`)], warn: "It counts from their next order. Orders already placed stay as they are, and no email goes out.", args: { step, body: { email: a.email, terms: agreed } } });
    }
    const open = (await openInvoices(get, db, shopDate(now))).filter((i) => i.account === a.email);
    return frame({ button: `Pause ${a.shop}`, summary: `Pause the bookshop ${a.shop}`, says: [row("Shop", a.shop), row("Open invoices", open.length ? `${open.length}, ${cad(open.reduce((n, i) => n + i.total, 0))}` : "None")], warn: "They can't order until you let them again. Orders and invoices already there stay as they are, and no email goes out." });
  }
  return { "trade.step": [tradeStep, "settings"] };
}

module.exports = { TRADE, tradeActs, bookshopsForAi, tradeWaiting };
