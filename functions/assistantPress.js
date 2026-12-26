// What can't be undone, prepared by the Assistant and done only by the owner's own press on a button that says exactly
// what it does ("Refund CA$24.00"). Approved 23 December 2026; docs/agent-notes/assistant.md › Named buttons.
//
// Nothing here changes the shop. Each act only works out, from the shop as it stands, the button's words, what the owner
// should see beside it, and the details its existing admin step needs. The press itself runs in the owner's browser through
// the same call as that screen's own button (src/app/admin/assistant/presses.ts), so every check of the server and of
// firestore.rules still stands between the button and the money. assistantActions.js keeps the card:
//   proposed → pressing (worked out again first; it stops if anything about it moved) → done, or back with what went wrong.
// A press is never part of "Yes to all", never comes from another app's request, and is never prepared from something the
// owner gave the Assistant to read (assistantAsk.js).
//
//   order.refund    { order, amount?, reason?, restock?, booksBack?: [{ bookId, copies }] }
//   order.step      { order, do, carrier?, number?, link?, say?, cameBack?: [{ bookId, copies, condition }] }   see STEPS
//   message.answer  { from, say } · message.delete { from }
//   giftcard        { do: issue|add|take_off|switch_off|switch_on|expiry|resend, … }
//   shop.publish    { what: book|page|design|code|photo|shipping_profile, do: publish|hide|delete|release, id }
//   person.data     { email, do: export|erase, reviews? }
//   email.waiting   { do: retry|stop }
//   message.mark    { from, do: archive|inbox|read|unread }
//   trade.step      the bookshops: assistantTrade.js
//   design.step · link.step · shop.step · shop.file   every other button of the admin: assistantUpkeep.js
//
// An act returns { button, summary, says, act, args, again, … }: `summary` is all the AI ever reads, so it never names a
// person; `says` (rows for the card) and `button` may. `again` = the request with everything it found already settled.
"use strict";
const crypto = require("crypto");
const { websiteOrderNumber } = require("./inventoryLink");
const { queueOf, dispatchProblem, canMarkManualPaid, defaultRestockOnRefund, booksLeftOutAfterRefund, fulfillmentMethod, deleteRefusal, isDigitalItem, packingKey, addressKey, addressIssues, disputeOpen, terminal } = require("./shared/orderQueue");
const { refundPlan, restockLinesFor, chargedOf } = require("./partialRefund");
const { cancelRefusal, refundProviderOf } = require("./paymentGuards");
const { returnTransition, physicalLines } = require("./returns");
const { labelHandedOver } = require("./labelVoid");
const { matchOrder } = require("./assistantRecords");
const { waitingFor } = require("./assistantBookFields");
const { labelProblem } = require("./fulfillmentGuard");
const { upkeepActions } = require("./assistantUpkeep");
const { tradeActs } = require("./assistantTrade");
const { clearedToShip, openTradeInvoice } = require("./shared/tradeOrder");

const SIGN = { CAD: "CA$", USD: "US$", EUR: "€", GBP: "£" };
const cash = (minor, currency = "CAD") => (SIGN[currency] ? `${SIGN[currency]}${(minor / 100).toFixed(2)}` : `${(minor / 100).toFixed(2)} ${currency}`);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const fold = (v) => String(v || "").normalize("NFKD").replace(/\p{M}/gu, "").trim().toLowerCase().replace(/\s+/g, " ");
const EMAIL = /^[^\s@/,<>]+@[^\s@/,<>]+\.[^\s@/,<>]{2,}$/;
const ORDER_STEPS = ["paid", "cancel", "sent", "ready_for_pickup", "collected", "ready_for_delivery", "out_for_delivery", "delivered", "email_confirmation", "email_shipping", "approve_return", "reject_return", "return_arrived", "return_checked", "close_return", "buy_postage", "cancel_postage", "postage_checked", "books_back", "payment_settled", "other_label", "check_payment", "request_handled", "reset_downloads", "delete"];
const MESSAGE_MARK = { archive: "archived", inbox: "", read: "", unread: "new" };
const PUBLISH = { book: ["publish", "hide", "release", "delete"], page: ["publish", "hide", "delete"], design: ["publish"], code: ["delete"], photo: ["delete"], shipping_profile: ["delete"] };
const GIFT_CARD = ["issue", "add", "take_off", "switch_off", "switch_on", "expiry", "resend"];
const LOCAL_NEXT = {
  pickup: { "": "ready_for_pickup", processing: "ready_for_pickup", ready_for_pickup: "collected" },
  local_delivery: { "": "ready_for_delivery", processing: "ready_for_delivery", ready_for_delivery: "out_for_delivery", out_for_delivery: "delivered" },
};
const LOCAL_WORDS = { ready_for_pickup: ["Mark as ready to pick up", "ready to pick up"], collected: ["Mark as picked up", "picked up"], ready_for_delivery: ["Mark as ready to deliver", "ready to deliver"], out_for_delivery: ["Mark as out for delivery", "out for delivery"], delivered: ["Mark as delivered", "delivered"] };

/** The same facts give the same mark; anything that moved gives another, and the press stops. */
const markOf = ({ button, says, args, state, warn }) => crypto.createHash("sha256").update(JSON.stringify([button, says, args, state ?? null, warn || ""])).digest("hex").slice(0, 32);

/** `kit` = assistantActions.js's own helpers. */
function pressActions({ refuse, text, isId, day }) {
  const row = (label, words) => ({ label, text: String(words) });
  /** A rule of the shop's own, kept where it is; its refusal is the owner's to read. */
  const by = (fn) => { try { return fn(); } catch (err) { if (err.status) return refuse(err.message); throw err; } };
  const link = (value) => { const raw = text(value, 500); if (!raw) return ""; try { const url = new URL(raw); if (url.protocol === "https:") return url.toString(); } catch { /* said below */ } return refuse("The tracking link must start with https://"); };

  /* ── Orders ── */
  async function orderOf({ db, get }, request) {
    let id = text(request.orderId, 128);
    if (!id) {
      const said = text(request.order, 80);
      if (!said) refuse("Say which order.");
      const snap = await get(db.collection("orders").orderBy("createdAt", "desc").limit(500).select("customer.name", "createdAt"));
      const found = matchOrder(snap.docs.map((d) => ({ id: d.id, data: d.data() })), said);
      if (!found.length) refuse(`I can't find the order ${text(said, 60)}. Give its number, or the buyer's name.`);
      if (found.length > 1) refuse(`More than one order fits ${text(said, 60)}: ${found.slice(0, 5).map((o) => `${websiteOrderNumber(o.id)} from ${String(o.data.createdAt || "").slice(0, 10)}`).join(", ")}. Say which number.`);
      id = found[0].id;
    }
    if (!isId(id)) refuse("That order isn't there.");
    const [snap, ops] = [await get(db.collection("orders").doc(id)), await get(db.collection("order-operations").doc(id))];
    if (!snap.exists) refuse("That order isn't there any more.");
    return { ...snap.data(), id, operations: ops.exists ? ops.data() || {} : {} };
  }
  const nameOf = (o) => `order ${websiteOrderNumber(o.id)}`;
  const buyer = (o) => text(o.customer?.name, 100) || text(o.customer?.email, 200) || "The buyer";
  const booksOf = (o) => (o.items || []).filter(Boolean).map((i) => `${Number(i.quantity) || 1} × ${text(i.title || i.name || i.id, 120)}${i.variantName ? `, ${text(i.variantName, 60)}` : ""}`).join("\n") || "None";
  const copiesOf = (o) => (o.items || []).filter((i) => i && !isDigitalItem(i)).reduce((n, i) => n + (Number(i.quantity) || 0), 0);
  const active = (o) => { if (o.isTest === true) refuse("It is a test order."); if (!clearedToShip(o) || terminal(o)) refuse("Only a paid order that hasn't been cancelled or refunded can move on."); };
  const lineOf = (o, bookId) => { const at = (o.items || []).findIndex((i) => i && (i.id === bookId || i.bookId === bookId)); return at < 0 ? refuse("One of those books isn't on the order.") : at; };

  async function refund(ctx, request) {
    const o = await orderOf(ctx, request);
    if (o.paymentStatus !== "paid") refuse(o.paymentStatus === "refunded" ? "It has already been refunded." : o.paymentStatus === "refund_pending" ? "Its refund is already on its way." : "Only a paid order can be refunded.");
    const back = o.customerRequest?.type === "return" && o.customerRequest.status === "open" ? o.returnProgress?.state : "";
    if (["approved", "received"].includes(back)) refuse("Its books are on their way back. Mark them as arrived and checked first, then refund.");
    const provider = refundProviderOf(o);
    if (!provider) refuse("It has no card or PayPal payment saved to refund. Refund it in Stripe or PayPal, and the order follows by itself.");
    const wanted = request.amount === undefined || request.amount === null || request.amount === "" ? null : Math.round(Number(request.amount) * 100);
    if (wanted !== null && !(wanted > 0)) refuse("Give an amount above 0.");
    const plan = by(() => refundPlan(o, wanted));
    if (!plan.remaining) refuse("There is nothing left to refund on it.");
    const full = plan.kind === "full";
    if (full && (o.giftCardsIssued || []).length) {
      let spent = 0;
      for (const card of o.giftCardsIssued) { const own = (await ctx.get(ctx.db.collection("giftCards").doc(card.id))).data(); if (own) spent += Math.max(0, (Number(own.initialMinor) || 0) - (Number(own.balanceMinor) || 0)); }
      if (spent) refuse(`${cash(spent)} of the gift cards it bought has already been spent, so all of it can't go back. Say how much to refund instead.`);
    }
    const booksBack = Array.isArray(request.booksBack) ? request.booksBack.map((b) => ({ index: lineOf(o, text(b?.bookId, 128)), quantity: Number(b?.copies) })) : [];
    const lines = full || back === "inspected" ? [] : by(() => restockLinesFor(o, booksBack));
    const restock = request.restock === undefined ? (full ? defaultRestockOnRefund(o) || back === "inspected" : back === "inspected") : request.restock === true;
    const reason = text(request.reason, 300);
    const total = chargedOf(o), amount = cash(plan.amountMinor, plan.currency);
    const shelves = !copiesOf(o) ? "" : back === "inspected" ? (restock ? "The copies that came back in good order go back in stock" : "None go back in stock")
      : full ? (restock ? `${plural(copiesOf(o), "copy", "copies")} back in stock` : "None go back in stock") : lines.length ? `${plural(lines.reduce((n, l) => n + l.quantity, 0), "copy", "copies")} back in stock` : "None go back in stock";
    const manual = provider === "manual";
    return {
      person: o.customer?.email, act: "refund", button: manual ? `Record a refund of ${amount}` : `Refund ${amount}`,
      summary: `${manual ? "Record a refund of" : "Refund"} ${amount} on ${nameOf(o)}`,
      says: [row("Buyer", buyer(o)), row("Goes back to", manual ? "Nobody yet: you send it yourself" : provider === "paypal" ? "Their PayPal" : "The card they paid with"), row("Out of", `${cash(total.minor, total.currency)}${plan.already ? `, ${cash(plan.already, plan.currency)} already refunded` : ""}`),
        ...(full && Number(o.giftCardAmount) > 0 ? [row("Gift card part", "Goes back on the gift card")] : []), ...(shelves ? [row("Books", shelves)] : []), ...(reason ? [row("Reason, kept on the order", reason)] : [])],
      warn: manual ? "It was paid by hand, so this only writes the refund down. Send the money back yourself." : "The money leaves right away and can't be called back.",
      args: { orderId: o.id, reason: reason || "Refunded by the owner", restock, amountMinor: full ? null : plan.amountMinor, restockLines: lines.map(({ index, quantity }) => ({ index, quantity })) },
      state: [o.paymentStatus, plan.already, o.refundRequest?.at || "", o.fulfillmentStatus || ""], again: { ...request, orderId: o.id },
    };
  }

  /** Each step of an order: (order, request, ctx) → what differs from the frame below. */
  const STEPS = {
    paid: (o) => {
      if (!canMarkManualPaid(o)) refuse(o.paymentStatus === "paid" ? "It is already paid." : ["cancelled", "refunded"].includes(o.status) ? "It was cancelled." : "Card and PayPal orders are only marked paid by the payment itself. This works for orders paid by hand, such as an e-transfer.");
      const amount = cash(Math.round(Number(o.total) * 100));
      return { act: "markPaid", button: `Yes, I got the ${amount}`, summary: `Mark ${nameOf(o)} as paid, ${amount}`, rows: [row("Paid by", text(o.paymentMethod, 60)), row("Books", booksOf(o))], warn: openTradeInvoice(o) ? "This closes the shop's invoice. Its books were taken off the stock when they ordered, and no email goes out." : "The books come off the stock and the buyer gets their confirmation email." };
    },
    cancel: (o) => {
      const why = cancelRefusal(o);
      if (why) refuse({ paid: "It is paid, so it is refunded, not cancelled.", refunded: "It was already refunded.", already_cancelled: "It is already cancelled.", completed: "It is already finished." }[why] || "It can't be cancelled.");
      if (o.reconciliationPending) refuse("A payment may still be arriving for it. Look at it in Orders first.");
      return { act: "cancelOrder", button: "Cancel this order", summary: `Cancel ${nameOf(o)}, which was never paid`, rows: [row("Total", cash(Math.round((Number(o.total) || 0) * 100))), row("Books", booksOf(o))], warn: openTradeInvoice(o) ? "Its books go back in stock and the shop owes nothing for it." : "The buyer can't pay for it any more." };
    },
    sent: (o, r) => {
      const why = dispatchProblem(o);
      if (why) refuse(why);
      const trackingCarrier = text(r.carrier || o.trackingCarrier || o.labelCarrier, 80), trackingNumber = text(r.number || o.trackingNumber, 100), trackingUrl = link(r.link || (r.number ? "" : o.trackingUrl));
      if (!trackingCarrier || !trackingNumber) refuse("Give the carrier and the tracking number.");
      return { act: "orderStep", step: ["dispatch", { trackingCarrier, trackingNumber, trackingUrl }], button: "Mark as sent and email the buyer", summary: `Mark ${nameOf(o)} as sent`, rows: [row("Tracking", `${trackingCarrier} ${trackingNumber}`), ...(trackingUrl ? [row("Link", trackingUrl)] : []), row("Books", booksOf(o))], warn: "The buyer gets the email with the tracking." };
    },
    email_confirmation: (o) => { active(o); return { act: "orderStep", step: ["resend_confirmation_email", {}], button: "Send the confirmation again", summary: `Send the confirmation of ${nameOf(o)} again`, rows: [row("To", text(o.customer?.email, 200))] }; },
    email_shipping: (o) => {
      active(o);
      if (fulfillmentMethod(o) !== "shipping" || queueOf(o) !== "In transit") refuse("The shipping email can only go again while the parcel is on its way.");
      if (!text(o.trackingNumber, 100)) refuse("It has no tracking yet.");
      return { act: "orderStep", step: ["resend_shipping_email", {}], button: "Send the shipping email again", summary: `Send the shipping email of ${nameOf(o)} again`, rows: [row("To", text(o.customer?.email, 200)), row("Tracking", `${text(o.trackingCarrier, 80)} ${text(o.trackingNumber, 100)}`)] };
    },
    buy_postage: (o) => {
      if (o.operations.labelPurchasePending) refuse("A label was being bought for it and nobody heard how that ended. Check in Shippo, then say whether one was bought.");
      const why = labelProblem(o, o.operations);
      if (why) refuse(why);
      return { act: "buyLabel", choose: "postage", button: "Show the postage prices", summary: `Buy a label for ${nameOf(o)}`, rows: [row("Going to", [o.customer?.address?.city, o.customer?.address?.state, o.customer?.address?.country].filter(Boolean).join(", ")), row("Buyer chose", text(o.shippingMethod || o.shippingMethodName, 120) || "No choice kept"), row("Books", booksOf(o))], warn: "Looking at the prices costs nothing. Buying one takes the money from your Shippo account." };
    },
    cancel_postage: (o) => {
      if (!o.labelUrl) refuse("It has no label.");
      if (labelHandedOver(o)) refuse("The parcel has already gone, so its label is in use.");
      if (o.operations.labelPurchasePending) refuse("A label is being bought for it right now. Check in Shippo first.");
      return { act: "voidLabel", button: "Cancel the label", summary: `Cancel the label of ${nameOf(o)}`, rows: [row("Label", `${text(o.trackingCarrier, 80)} ${text(o.trackingNumber, 100)}`.trim())], warn: "Shippo is asked for the money back, which can take two weeks. Don't use that label any more." };
    },
    postage_checked: (o) => {
      if (!o.operations.labelPurchasePending) refuse("No label is waiting to be checked.");
      return { act: "clearLabelLock", button: "I checked: no label was bought", summary: `Let a new label be bought for ${nameOf(o)}`, rows: [row("Started", String(o.operations.labelPurchaseStartedAt || "").slice(0, 10) || "Earlier")], warn: "Look in Shippo first. If a label was bought there, buying another costs you twice." };
    },
    books_back: (o) => {
      if (!booksLeftOutAfterRefund(o)) refuse(o.inventoryRestockedAt ? "Its books are already back in stock." : "Only a refunded order's books can be put back this way.");
      return { act: "restock", button: `Put ${plural(copiesOf(o), "copy", "copies")} back in stock`, summary: `Put the books of ${nameOf(o)} back in stock`, rows: [row("Books", booksOf(o))] };
    },
    payment_settled: (o) => {
      if (!(o.paymentMismatch && !o.paymentMismatch.resolvedAt) && !(o.giftCardConflict && !o.giftCardConflict.resolvedAt)) refuse("No payment on it needs settling.");
      return { act: "settlePayment", button: "I sent that payment back", summary: `Close the payment problem on ${nameOf(o)}`, rows: [row("What happened", "A payment arrived that didn't fit the order, so the order was not marked paid")], warn: "Only press this once you have refunded that payment in Stripe or PayPal." };
    },
    other_label: (o) => {
      active(o);
      if (o.trackingSource !== "inventory-app" || o.labelUrl) refuse("It has no label from the inventory app.");
      if (["In transit", "Completed"].includes(queueOf(o))) refuse("The parcel has already gone, so its label is in use.");
      return { act: "orderStep", step: ["clear_app_label", {}], button: "Take that label off the order", summary: `Take the inventory app's label off ${nameOf(o)}`, rows: [row("Label", `${text(o.trackingCarrier, 80)} ${text(o.trackingNumber, 100)}`.trim())], warn: "The label itself isn't cancelled. Cancel or reuse it in the inventory app, or you may pay for two." };
    },
    check_payment: (o) => {
      if (!["unpaid", "paid"].includes(o.paymentStatus) || !(String(o.stripePaymentIntentId || "").startsWith("pi_") || String(o.stripeCheckoutSessionId || "").startsWith("cs_"))) refuse("Only an order paid, or being paid, by card can be asked about at Stripe.");
      return { act: "checkPayment", button: "Ask Stripe about it", summary: `Ask Stripe whether ${nameOf(o)} was paid`, rows: [row("Total", cash(Math.round((Number(o.total) || 0) * 100)))], warn: "This only asks. The order is still marked paid by the payment itself." };
    },
    request_handled: (o) => {
      if (o.customerRequest?.status !== "open") refuse("The buyer has no open request on it.");
      return { act: "requestHandled", button: "It is dealt with", summary: `Close the buyer's request on ${nameOf(o)}`, rows: [row("They asked", text(o.customerRequest.type, 40) === "return" ? "To send it back" : text(o.customerRequest.type, 40).replace(/_/g, " ")), row("They wrote", text(o.customerRequest.message || o.customerRequest.reason, 1000))], warn: "Nothing is sent or refunded." };
    },
    reset_downloads: (o) => {
      active(o);
      if (!(o.items || []).some((i) => i && isDigitalItem(i) && !i.giftCard)) refuse("There is nothing to download on it.");
      return { act: "resetDownloads", button: "Let them download again", summary: `Start the download count of ${nameOf(o)} again`, rows: [row("Books", booksOf(o))] };
    },
    delete: (o) => {
      const why = deleteRefusal(o);
      if (why) refuse(`It can't be deleted: ${why.replace(/ — /g, ". ")}.`);
      return { act: "deleteOrder", button: `Delete ${nameOf(o)}`, summary: `Delete ${nameOf(o)}`, rows: [row("Placed", String(o.createdAt || "").slice(0, 10)), row("Total", cash(Math.round((Number(o.total) || 0) * 100))), row("Books", booksOf(o))], warn: "It is gone for good." };
    },
  };
  for (const next of Object.keys(LOCAL_WORDS)) {
    STEPS[next] = (o) => {
      active(o);
      const method = fulfillmentMethod(o), [button, words] = LOCAL_WORDS[next], now = String(o.fulfillmentStatus || "");
      if (method === "shipping") {
        if (!["out_for_delivery", "delivered"].includes(next)) refuse("It is posted, not picked up or delivered by you.");
        if (queueOf(o) !== "In transit" || next === now) refuse(next === now ? `It is already ${words}.` : "It hasn't been sent yet.");
        return { act: "orderStep", step: ["delivery_status", { status: next }], button, summary: `Mark ${nameOf(o)} as ${words}`, rows: [row("Tracking", `${text(o.trackingCarrier, 80)} ${text(o.trackingNumber, 100)}`)], warn: "The buyer gets the email for it." };
      }
      if (o.customerRequest?.type === "return" && o.customerRequest.status === "open") refuse("The buyer asked to send it back. Answer that first.");
      if (o.operations.hold) refuse("It is on hold. Take it off hold first.");
      if (queueOf(o) === "Awaiting release") refuse("It waits for a book that isn't out yet.");
      if (disputeOpen(o) && now !== "out_for_delivery") refuse("Its payment is disputed. Don't hand the books over until that is settled.");
      if (o.operations.packed !== packingKey(o)) refuse("It has to be packed first.");
      if (method === "local_delivery" && (addressIssues(o).length || o.operations.addressReviewed !== addressKey(o))) refuse("Its address has to be checked first.");
      if (LOCAL_NEXT[method][now] !== next) refuse(LOCAL_NEXT[method][now] ? `It has to be ${LOCAL_WORDS[LOCAL_NEXT[method][now]][1]} first.` : "It has already been handed over.");
      return { act: "orderStep", step: ["local_transition", { expectedStatus: now }], button, summary: `Mark ${nameOf(o)} as ${words}`, rows: [row("Books", booksOf(o))], warn: "The buyer gets the email for it." };
    };
  }
  /** Answering a return: the same steps, in the same order, as the return's own card in Orders. */
  const returnStep = (action, button, words, more = () => ({ input: {}, rows: [] })) => (o, r) => {
    const { input, rows, edit, warn } = more(o, r);
    by(() => returnTransition(o, o.operations.returnCase, action, { ...input, ...(edit ? { instructions: edit.value } : {}) }, "", ""));
    return { act: "returnStep", step: [action, input], button, summary: `${words} ${nameOf(o)}`, rows: [row("Books", booksOf(o)), ...rows], edit, warn };
  };
  const told = (label) => (_, r) => { const said = text(r.words || r.say, 3000); if (!said) refuse("Say what the buyer should be told."); return { input: {}, rows: [], edit: { label, value: said, max: 3000 }, warn: "The buyer gets this by email." }; };
  Object.assign(STEPS, {
    approve_return: returnStep("approved", "Accept the return and email the buyer", "Accept the return of", told("How to send it back")),
    reject_return: returnStep("rejected", "Say no and email the buyer", "Turn down the return of", told("What the buyer is told")),
    return_arrived: returnStep("received", "The books have arrived", "Mark as arrived back: the books of"),
    close_return: returnStep("closed", "Close the return, no refund", "Close, without a refund, the return of"),
    return_checked: returnStep("inspected", "Save what came back", "Write down what came back from", (o, r) => {
      const said = Array.isArray(r.cameBack) && r.cameBack.length ? r.cameBack.map((b) => ({ at: lineOf(o, text(b?.bookId, 128)), copies: Number(b?.copies), damaged: b?.condition === "damaged" })) : null;
      const lines = physicalLines(o).map((l) => { const own = said?.find((s) => s.at === l.index); const quantity = said ? own?.copies ?? 0 : Number(l.quantity); return { index: l.index, quantity, condition: own?.damaged ? "damaged" : "resellable", title: text(l.title || l.id, 120) }; });
      return { input: { inspection: lines.map(({ index, quantity, condition }) => ({ index, quantity, condition })) }, rows: lines.map((l) => row(l.title, l.quantity ? `${plural(l.quantity, "copy", "copies")}, ${l.condition === "damaged" ? "damaged" : "good to sell"}` : "Didn't come back")), warn: "This can't be changed after. The refund comes next, on its own button." };
    }),
  });

  async function orderStep(ctx, request) {
    if (!Object.hasOwn(STEPS, request.do)) refuse("Say what to do with the order.");
    const o = await orderOf(ctx, request);
    const { rows, step, ...rest } = STEPS[request.do](o, request);
    return {
      ...rest, person: o.customer?.email, says: [row("Buyer", buyer(o)), ...rows.filter((r) => r.text.trim())],
      args: { orderId: o.id, ...(step ? { step: step[0], details: step[1] } : {}) },
      state: [o.paymentStatus, o.status || "", o.fulfillmentStatus || "", o.trackingNumber || "", o.labelUrl || "", o.operations.returnCase?.state || "", o.customerRequest?.status || ""], again: { ...request, orderId: o.id },
    };
  }

  /* ── Messages ── */
  async function messageOf({ db, get }, request) {
    const id = text(request.messageId, 128);
    if (id) { const snap = await get(db.collection("contactMessages").doc(isId(id) ? id : "none")); return snap.exists ? { ...snap.data(), id } : refuse("That message isn't there any more."); }
    const said = fold(request.from);
    if (!said) refuse("Say whose message.");
    const all = (await get(db.collection("contactMessages").orderBy("createdAt", "desc").limit(300))).docs.map((d) => ({ ...d.data(), id: d.id }));
    const replied = (m) => m.status === "replied" || (m.replies || []).length > 0;
    let found = said === "latest" ? all.filter((m) => !replied(m) && m.status !== "archived").slice(0, 1) : all.filter((m) => { const name = fold(m.name); return name === said || name.split(" ").includes(said) || fold(m.email) === said; });
    if (found.length > 1 && found.filter((m) => !replied(m)).length === 1) found = found.filter((m) => !replied(m));
    if (!found.length) refuse(said === "latest" ? "Every message has been answered." : "I can't find a message from them. Give the name as it stands in Messages.");
    if (found.length > 1) refuse(`There are ${found.length} messages from them, the newest from ${dayOf(found[0])}. Open the right one in Messages and answer it there.`);
    return found[0];
  }
  const dayOf = (m) => { const at = m.createdAt?.toDate ? m.createdAt.toDate() : new Date(m.createdAt || ""); return Number.isNaN(at.getTime()) ? "a day not kept" : at.toISOString().slice(0, 10); };
  const wrote = (m) => [row("From", text(m.name, 100) || text(m.email, 200)), row("They wrote", text([m.subject, m.message].filter(Boolean).join("\n\n"), 4000) || "Nothing")];

  async function answerMessage(ctx, request) {
    const m = await messageOf(ctx, request);
    if (!EMAIL.test(text(m.email, 320))) refuse("That message has no email address to answer to.");
    const said = text(request.say, 500);
    let words = text(request.words, 5000);
    if (!words) {
      if (!said && !ctx.draft) refuse("Say what to answer.");
      words = ctx.draft ? await ctx.draft({ id: m.id, note: said }) : said;
    }
    return {
      act: "answerMessage", button: `Send to ${text(m.name, 60) || text(m.email, 100)}`, summary: "Answer a customer's message", says: [...wrote(m), row("Goes to", text(m.email, 320))],
      edit: { label: "Your answer", value: words, max: 5000 }, warn: "It goes out by email as soon as you press.",
      person: m.email, args: { messageId: m.id }, state: (m.replies || []).length, again: { messageId: m.id, say: said, words },
    };
  }
  async function deleteMessage(ctx, request) {
    const m = await messageOf(ctx, request);
    return { act: "deleteMessage", button: "Delete this message", summary: "Delete a customer's message", says: [...wrote(m), row("Sent", dayOf(m))], warn: "It is gone for good.", person: m.email, args: { messageId: m.id }, state: (m.replies || []).length, again: { messageId: m.id } };
  }

  async function markMessage(ctx, request) {
    const m = await messageOf(ctx, request), replied = m.status === "replied" || (m.replies || []).length > 0;
    if (!Object.hasOwn(MESSAGE_MARK, request.do)) refuse("Say what to do with the message.");
    const status = MESSAGE_MARK[request.do] || (replied ? "replied" : "read");
    if (request.do === "inbox" && m.status !== "archived") refuse("It is already in the inbox.");
    if (m.status === status || (request.do === "read" && m.status === "archived")) refuse("It already is.");
    const [button, summary] = { archive: ["Put it in the archive", "Archive a customer's message"], inbox: ["Move it to the inbox", "Move a customer's message back to the inbox"], read: ["Mark it as read", "Mark a customer's message as read"], unread: ["Mark it as unread", "Mark a customer's message as unread"] }[request.do];
    return { act: "markMessage", button, summary, says: [...wrote(m), row("Sent", dayOf(m))], person: m.email, args: { messageId: m.id, status }, state: m.status || "", again: { messageId: m.id, do: request.do } };
  }

  /* ── Gift cards ── */
  const minorOf = (value) => { const n = Math.round(Number(value) * 100); return n >= 100 && n <= 1000000 ? n : refuse("Give an amount between $1 and $10,000."); };
  async function cardOf({ db, get }, request) {
    const id = text(request.cardId, 40);
    if (id) { const snap = await get(db.collection("giftCards").doc(isId(id) ? id : "none")); return snap.exists ? { ...snap.data(), id } : refuse("That gift card isn't there any more."); }
    const said = fold(request.card);
    if (!said) refuse("Say which gift card: the last four characters of its code, or who it is for.");
    const all = (await get(db.collection("giftCards").limit(1000))).docs.map((d) => ({ ...d.data(), id: d.id }));
    const found = all.filter((c) => fold(c.last4) === said || fold(c.recipientEmail) === said || fold(c.recipientName) === said || fold(c.recipientName).split(" ").includes(said));
    if (!found.length) refuse("I can't find that gift card. Give the last four characters of its code.");
    if (found.length > 1) refuse(`More than one fits: ${found.slice(0, 5).map((c) => `…${c.last4}, ${cash(Number(c.balanceMinor) || 0)} left`).join("; ")}. Say which four characters.`);
    return found[0];
  }
  async function giftCard(ctx, request) {
    const what = GIFT_CARD.includes(request.do) ? request.do : refuse("Say what to do with the gift card.");
    const expiresOn = request.expires === undefined ? "" : day(request.expires);
    if (what === "issue") {
      const amountMinor = minorOf(request.amount), recipientEmail = text(request.email, 320).toLowerCase();
      if (recipientEmail && !EMAIL.test(recipientEmail)) refuse("That email address doesn't look right.");
      const name = text(request.name, 100), message = text(request.message, 300);
      return {
        person: recipientEmail, act: "giftCard", once: true, button: `Make${recipientEmail ? " and email" : ""} a ${cash(amountMinor)} gift card`, summary: `Make a gift card of ${cash(amountMinor)}`,
        says: [...(name ? [row("For", name)] : []), row("Emailed to", recipientEmail || "Nobody: you pass the code on yourself"), ...(message ? [row("Message on it", message)] : []), row("Works until", expiresOn || "No end date")],
        warn: "It can be spent in the shop like money, and nobody has paid for it.",
        args: { op: "issue", payload: { amountMinor, recipientEmail, recipientName: name, message, expiresOn, sendEmail: !!recipientEmail } }, again: request,
      };
    }
    const card = await cardOf(ctx, request), left = Number(card.balanceMinor) || 0, named = `the gift card ending in ${card.last4}`;
    const about = [...(card.recipientName || card.recipientEmail ? [row("For", card.recipientName || card.recipientEmail)] : []), row("Left on it", cash(left))];
    const frame = (rest) => ({ person: [card.recipientEmail, card.purchaserEmail, rest.args.payload.to], act: "giftCard", state: [left, card.enabled !== false, card.expiresOn || ""], again: { ...request, cardId: card.id }, ...rest });
    if (what === "add" || what === "take_off") {
      const amount = minorOf(request.amount), reason = text(request.reason, 300) || "Changed by the owner";
      if (what === "take_off" && amount > left) refuse(`There is only ${cash(left)} left on it.`);
      const after = left + (what === "add" ? amount : -amount);
      return frame({ button: what === "add" ? `Add ${cash(amount)}` : `Take off ${cash(amount)}`, summary: `${what === "add" ? "Add" : "Take"} ${cash(amount)} ${what === "add" ? "to" : "off"} ${named}`, says: [...about, row("After", cash(after)), row("Reason, kept with it", reason)], args: { op: "adjust", payload: { id: card.id, deltaMinor: what === "add" ? amount : -amount, reason } } });
    }
    if (what === "switch_off" || what === "switch_on") {
      const enabled = what === "switch_on";
      if ((card.enabled !== false) === enabled) refuse(`It is already ${enabled ? "on" : "off"}.`);
      return frame({ button: enabled ? "Switch the card on" : "Switch the card off", summary: `Switch ${enabled ? "on" : "off"} ${named}`, says: about, warn: enabled ? "" : "Whoever holds it can't pay with it any more.", args: { op: "setEnabled", payload: { id: card.id, enabled } } });
    }
    if (what === "expiry") return frame({ button: expiresOn ? `Let it work until ${expiresOn}` : "Let it work without an end date", summary: `Change how long ${named} works`, says: [...about, row("Works until now", card.expiresOn || "No end date")], args: { op: "setExpiry", payload: { id: card.id, expiresOn, reason: text(request.reason, 300) } } });
    const to = text(request.email, 320).toLowerCase() || text(card.recipientEmail, 320);
    if (!EMAIL.test(to)) refuse("Say which email address it should go to.");
    return frame({ button: "Email the gift card again", summary: `Email ${named} again`, says: [...about, row("Goes to", to)], warn: "Whoever gets the email can spend it.", args: { op: "resend", payload: { id: card.id, to } } });
  }

  /* ── What shoppers see ── */
  async function book(ctx, { id, do: what }) {
    const { db, get } = ctx, snap = await get(db.collection("books").doc(id));
    if (!snap.exists) refuse("There's no such book.");
    const b = snap.data(), title = text(b.title, 200), shown = b.status === "published";
    const editions = (Array.isArray(b.variants) ? b.variants : []).filter(Boolean), price = editions.length ? editions.map((v) => `${text(v.name, 60)} ${cash(Math.round(Number(v.price) * 100) || 0)}`).join(", ") : cash(Math.round(Number(b.retailPrice) * 100) || 0);
    const frame = (rest) => ({ act: "book", state: [b.status || "", b.comingSoon === true], args: { bookId: id, title, do: what }, ...rest });
    if (what === "publish") {
      if (shown) refuse(`${title} is already on the website.`);
      const wrong = (v) => v === "" || v === null || v === undefined || !(Number(v) >= 0);
      if (!title) refuse("It has no title yet.");
      if (editions.length ? editions.some((v) => wrong(v.price)) : wrong(b.retailPrice)) refuse(`${title} has no price yet. Give it one first.`);
      const missing = [...(!(b.photos || []).length ? ["a photo"] : []), ...(!text(b.description, 10) ? ["a description"] : []), ...(!editions.length && !Number(b.retailPrice) ? ["a price, so it would be free"] : []), ...(!b.weight && !editions.some((v) => v.weight) ? ["its weight for the postage"] : [])];
      return frame({ button: `Publish ${title}`, summary: `Publish ${title}`, says: [row("Price", price), row("Copies", b.trackInventory === true ? editions.length ? editions.reduce((n, v) => n + (Number(v.stockLevel ?? v.stock) || 0), 0) : Number(b.stockLevel) || 0 : "Not counted")], warn: missing.length ? `Shoppers see it right away. Still missing: ${missing.join(", ")}.` : "Shoppers see it right away." });
    }
    if (what === "hide") {
      if (!shown) refuse(`${title} isn't on the website.`);
      return frame({ button: `Take ${title} off the website`, summary: `Take ${title} off the website`, says: [row("Its page", "Becomes a hidden draft. Nothing in it is lost.")], warn: "Shoppers and search engines can't open its page until you publish it again." });
    }
    if (what === "release") {
      if (b.comingSoon !== true) refuse(`${title} isn't marked as coming soon.`);
      const people = await waitingFor(get, db, id);
      return frame({ button: people ? `Put it on sale and email ${plural(people, "person", "people")}` : "Put it on sale", summary: `Put ${title} on sale${people ? ` and tell the ${people} who asked` : ""}`, says: [row("Price", price), row("Asked to hear about it", plural(people, "person", "people"))] });
    }
    return frame({ button: `Delete ${title}`, summary: `Delete ${title} from the website`, says: [row("On the website", shown ? "Yes, shoppers see it now" : "No, it is hidden"), row("Its page, photos and words", "Gone for good"), row("Orders and the inventory app", "Keep what they have")], warn: "Taking it off the website instead keeps everything and can be put back." });
  }
  async function page(ctx, { id, do: what }) {
    const { db, get } = ctx, snap = await get(db.collection("pages").doc(id));
    if (!snap.exists) refuse("There's no such page.");
    const p = snap.data(), title = text(p.title, 200), shown = p.status === "published";
    const frame = (rest) => ({ act: "page", state: [p.status || "", crypto.createHash("sha256").update(String(p.body || "")).digest("hex").slice(0, 16)], args: { pageId: id, title, do: what }, ...rest });
    if (what === "publish") { if (shown) refuse(`${title} is already on the website.`); return frame({ button: `Publish ${title}`, summary: `Publish the page ${title}`, says: [row("Address", `/page/${text(p.slug, 120)}`), row("In the menu", p.showInNav ? "Yes" : "Not yet")], warn: "Shoppers can read it right away." }); }
    if (what === "hide") { if (!shown) refuse(`${title} isn't on the website.`); return frame({ button: `Take ${title} off the website`, summary: `Take the page ${title} off the website`, says: [row("Its words", "Stay, as a hidden draft")], warn: "Shoppers can't open it until you publish it again." }); }
    return frame({ button: `Delete ${title}`, summary: `Delete the page ${title}`, says: [row("On the website", shown ? "Yes, shoppers see it now" : "No, it is hidden"), row("Its words", "Gone for good")] });
  }
  async function design(ctx) {
    const { db, get } = ctx, own = await get(db.collection("themes").doc("workspace")), site = await get(db.collection("settings").doc("website"));
    const draft = own.exists ? own.data().draft : null, live = site.exists ? site.data().design || {} : {};
    const keys = draft ? [...new Set([...Object.keys(draft), ...Object.keys(live)])].filter((k) => canonical(draft[k]) !== canonical(live[k])) : [];
    if (!keys.length) refuse("Studio has no changes waiting: the website already looks like your draft.");
    return { act: "design", button: "Publish my design", summary: "Publish the design waiting in Studio", says: [row("Parts that change", keys.slice(0, 12).map(spoken).join(", ") + (keys.length > 12 ? ` and ${keys.length - 12} more` : "")), row("Last changed", String(own.data().updatedAt || "").slice(0, 10) || "Not known"), row("The design there now", "Stays in Studio, under Version history")], warn: "Look at it in Studio first: every change waiting there goes live together.", args: { rev: Number(own.data().rev) || 0 }, state: crypto.createHash("sha256").update(canonical(draft)).digest("hex").slice(0, 24) };
  }
  async function code(ctx, { id }) {
    const { db, get } = ctx, all = (await get(db.collection("discounts").limit(500))).docs.map((d) => ({ ...d.data(), id: d.id }));
    const found = all.filter((c) => c.id === id || fold(c.code) === fold(id) || fold(c.title) === fold(id));
    if (found.length !== 1) refuse(found.length ? "More than one code fits. Give its exact code." : "There's no such code.");
    const name = text(found[0].code || found[0].title, 80), used = Number(found[0].usageCount) || 0;
    return { act: "code", button: `Delete ${name}`, summary: `Delete the code ${name}`, says: [row("Used so far", used ? plural(used, "time") : "Never")], warn: "Ending it instead keeps its numbers in your reports.", args: { codeId: found[0].id }, state: used, id: found[0].id };
  }
  async function photo(ctx, { id }) {
    const { db, get } = ctx, snap = await get(db.collection("media").doc(id));
    if (!snap.exists) refuse("That photo isn't in the shop's photo library.");
    const item = snap.data(), urls = [...(item.variants || []), ...(item.previous || [])].map((v) => v?.url).filter(Boolean), paths = [...(item.variants || []), ...(item.previous || [])].map((v) => v?.path).filter(Boolean);
    const used = [];
    const look = (where, data) => { const whole = JSON.stringify(data ?? null); if (urls.some((u) => whole.includes(u) || whole.includes(JSON.stringify(u).slice(1, -1)))) used.push(where); };
    look("the website", (await get(db.collection("settings").doc("website"))).data()); look("your Studio draft", (await get(db.collection("themes").doc("workspace"))).data());
    for (const [collection, where] of [["pages", "a page"], ["books", "a book"], ["savedThemes", "a saved design"], ["theme-versions", "an earlier version of the design"], ["themeSchedule", "a planned design"], ["previewTokens", "a shared preview"]]) {
      if ((await get(db.collection(collection).limit(1000))).docs.some((d) => { const before = used.length; look(where, d.data()); return used.length > before; })) break;
    }
    if (used.length) refuse(`That photo is still used in ${used[0]}. Take it out there first.`);
    return { act: "photo", button: "Delete this photo", summary: `Delete the photo ${text(item.name, 100)}`, says: [row("Photo", text(item.name, 100)), ...(item.alt ? [row("Shows", text(item.alt, 200))] : []), row("Used on the website", "Nowhere")], warn: "The file is gone for good.", args: { mediaId: id, paths }, state: urls.length };
  }
  async function shippingProfile(ctx, { id }) {
    const { db, get } = ctx, all = (await get(db.collection("shipping-profiles").limit(100))).docs.map((d) => ({ ...d.data(), id: d.id }));
    const found = all.filter((p) => p.id === id || fold(p.name) === fold(id));
    if (found.length !== 1) refuse("I can't find that set of shipping rates.");
    if (found[0].id === "general-profile") refuse("The general shipping rates can't be deleted: every book without its own rates uses them.");
    const books = (await get(db.collection("books").where("shippingProfileId", "==", found[0].id).limit(1000))).docs.length, name = text(found[0].name, 100);
    return { act: "shippingProfile", button: `Delete ${name}`, summary: `Delete the shipping rates ${name}`, says: [row("Books that use it", books ? `${plural(books, "book")}, moved to the general rates` : "None")], warn: books ? "What those buyers pay for shipping changes right away." : "", args: { profileId: found[0].id }, state: books, id: found[0].id };
  }
  const SHOWN = { book, page, design, code, photo, shipping_profile: shippingProfile };
  async function publish(ctx, request) {
    const what = Object.hasOwn(PUBLISH, request.what) ? request.what : refuse("Say what to publish, hide or delete.");
    if (!PUBLISH[what].includes(request.do)) refuse(what === "code" ? "A code is ended with change_code, or deleted here." : "That can't be done with it.");
    const id = text(request.id, 128);
    if (what !== "design" && !id) refuse("Say which one.");
    if (["book", "page", "photo"].includes(what) && !isId(id)) refuse("That isn't there.");
    const { id: exact = id, ...rest } = await SHOWN[what](ctx, { id, do: request.do });
    return { ...rest, again: { what, do: request.do, id: exact } };
  }

  /* ── A person's own data, and emails that didn't go ── */
  async function personData(ctx, request) {
    const { db, get } = ctx, email = text(request.email, 320).toLowerCase(), erase = request.do === "erase";
    if (!["export", "erase"].includes(request.do)) refuse("Say whether to download or erase it.");
    if (!EMAIL.test(email)) refuse("Give the person's email address.");
    const asked = (await get(db.collection("privacyRequests").where("email", "==", email).limit(20))).docs.find((d) => d.data().status === "open" || d.data().status === "exported");
    const orders = (await get(db.collection("orders").where("customer.email", "==", email).limit(200))).docs.map((d) => d.data());
    const paid = orders.filter((o) => ["paid", "refunded", "refund_pending"].includes(o.paymentStatus)).length;
    if (erase && orders.some((o) => clearedToShip(o) && !terminal(o) && !["In transit", "Completed"].includes(queueOf({ ...o, operations: {} })))) refuse("An order of theirs still has to be sent. Send or refund it first.");
    const reviewAction = ["unpublish", "remove-text"].includes(request.reviews) ? request.reviews : "anonymize";
    return {
      person: email, act: "personData", button: erase ? `Erase ${email}` : `Download everything about ${email}`, summary: erase ? "Erase what the shop keeps about a person" : "Download what the shop keeps about a person",
      says: [row("They asked for it", asked ? `Yes, on ${dayOf(asked.data())}` : "Not through the website"), row("Paid orders", erase && paid ? `${paid}, kept for your taxes` : paid), ...(erase ? [row("Account, messages, alerts and notes", "Gone for good"), row("Their reviews", { anonymize: "Stay, without the name", unpublish: "Come off the website", "remove-text": "Lose their words and name" }[reviewAction])] : [])],
      warn: erase ? "This can't be brought back, not even from Studio or a backup you can open." : "The file holds private details. Send it only to them.",
      args: { email, erase, requestId: asked?.id || "", reviewAction }, state: orders.length, again: { ...request, email },
    };
  }
  async function waitingEmails(ctx, request) {
    const { db, get } = ctx, stop = request.do === "stop";
    if (!["retry", "stop"].includes(request.do)) refuse("Say whether to send them again or to stop them.");
    const rows = (await get(db.collection("emailOutbox").orderBy("createdAt", "desc").limit(50))).docs.filter((d) => d.data().status !== "sent").slice(0, 20);
    if (!rows.length) refuse("No emails are waiting to be sent.");
    return {
      act: "emails", button: stop ? `Stop ${plural(rows.length, "email")}` : `Send ${plural(rows.length, "email")} again`, summary: `${stop ? "Stop" : "Send again"} ${plural(rows.length, "email")} that didn't go out`,
      says: rows.map((d) => row([].concat(d.data().to || "").join(", "), text(d.data().subject, 200))), warn: stop ? "They will never be sent." : "", args: { stop, ids: rows.map((d) => d.id) }, state: null, again: request,
    };
  }

  const ACTS = { "order.refund": [refund, "orders"], "order.step": [orderStep, "orders"], "message.answer": [answerMessage, "messages"], "message.delete": [deleteMessage, "messages"], "message.mark": [markMessage, "messages"], "giftcard": [giftCard, "campaigns"], "shop.publish": [publish, "catalog"], "person.data": [personData, "privacy"], "email.waiting": [waitingEmails, "settings"], ...tradeActs({ refuse, text }), ...upkeepActions({ refuse, text, isId, day }) };
  return Object.fromEntries(Object.entries(ACTS).map(([action, [work, log]]) => [action, {
    log, press: true,
    plan: async (ctx, request) => {
      const { person, summary, says = [], warn = "", again = request, ...press } = await work(ctx, request);
      const emails = [person].flat().filter(Boolean).map(value => String(value).trim().toLowerCase());
      const people = [...new Set(emails)].map(email => crypto.createHash("sha256").update(email).digest("hex"));
      return { people, lines: [], says: says.map((s) => [s.label, s.text]), warn, summary, press: { ...press, says, held: markOf({ ...press, says, warn }), again } };
    },
    summary: (p) => p.summary,
  }]));
}

/** A design's keys always in the same order, so the same design reads the same. */
function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value).filter((k) => value[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(",")}}`;
  return JSON.stringify(value ?? null);
}
const PARTS = { heroPage: "Home page", booksPage: "Shop page", productPage: "Book pages", globalSections: "Parts on every page", footerSections: "Footer", headerSections: "Header", categories: "Collections", announcementText: "Message at the top" };
const spoken = (key) => PARTS[key] || key.replace(/Page$/, " page").replace(/([a-z])([A-Z])/g, (_, a, b) => `${a} ${b.toLowerCase()}`).replace(/^./, (c) => c.toUpperCase());

module.exports = { pressActions, ORDER_STEPS, MESSAGE_MARKS: Object.keys(MESSAGE_MARK), PUBLISH, GIFT_CARD, cash };
