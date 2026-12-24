// The bookshops' trade page (/trade) and the admin's Bookshops page. A shop signs in (Google or an emailed link), asks
// for access, and once the owner approves it orders at its own discount, by card or on an invoice.
//
// Accounts: tradeAccounts/{lowercase email}, written only here; the admin reads them (firestore.rules).
// Orders: ordinary `orders`, priced by index.js priceOrder, with `trade` (the account) and, on invoice, `tradeInvoice`.
// - By card: created unpaid; the shop then pays with the inline card form like any order, and only the webhook marks it paid.
// - On invoice: stock is taken when the order is placed and the order stays unpaid ("pending") until the owner confirms
//   the money (markOrderPaid). It may be packed and sent before that (shared/tradeOrder clearedToShip).
//
// Each admin step is one function in `steps`, with its own checks and a plain-words TradeError, so the Assistant can
// call the same step the admin page does.
const { DEFAULT_TRADE_TERMS, cleanTradeTerms, tradeUnitPrice, addDays, openTradeInvoice } = require("./shared/tradeOrder");
const { postalRequired, regionRequired } = require("./shared/addressRules");
const { preorderLine } = require("./shared/preorder");
const { bundleComponents, isGiftCardProduct } = require("./shared/promotions");
const { readBooks, writeStock, stockChanges } = require("./inventory");

const MAX_LINES = 200;
const REQUEST_ID = /^[A-Za-z0-9-]{8,64}$/;

class TradeError extends Error {
  constructor(message, code = "trade", status = 400) { super(message); this.code = code; this.status = status; }
}

const clean = (value, max = 200) => String(value ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const cleanEmail = value => {
  const email = String(value ?? "").trim().toLowerCase();
  return email.length <= 254 && /^[^\s@/]+@[^\s@/]+\.[^\s@/]{2,}$/.test(email) ? email : "";
};
const cleanAddress = value => ({
  street: clean(value?.street), unit: clean(value?.unit, 80), city: clean(value?.city, 120),
  state: clean(value?.state, 120), zip: clean(value?.zip, 20), country: clean(value?.country, 80),
});
const addressReady = a => !!(a.street && a.city && a.country && (a.zip || !postalRequired(a.country)) && (a.state || !regionRequired(a.country)));

/** What the shop typed on the form (or the owner on "Add a shop"). Throws a TradeError naming what is missing. */
function cleanDetails(value) {
  const details = {
    shop: clean(value?.shop, 120), contact: clean(value?.contact, 120), address: cleanAddress(value?.address),
    website: clean(value?.website), taxNumber: clean(value?.taxNumber, 60),
  };
  if (!details.shop) throw new TradeError("Enter the name of the shop.", "shop");
  if (!details.contact) throw new TradeError("Enter a name we can write to.", "contact");
  if (!addressReady(details.address)) throw new TradeError("Enter the shop's full address.", "address");
  return details;
}

/** The trade list: every printed book for sale on the shop, one row per edition. Pure. */
function tradeRows(books, percent, { purchaseProblem, catalogUnitPrice, catalogDigital, catalogFormat }) {
  const rows = [];
  for (const book of books) {
    if (isGiftCardProduct(book) || bundleComponents(book).length || preorderLine(book).preorder) continue;
    const editions = Array.isArray(book.variants) && book.variants.length ? book.variants : [null];
    for (const variant of editions) {
      if (purchaseProblem(book, variant?.id) || catalogDigital(book, variant) || /e-?book|epub|pdf|audiobook|digital/i.test(catalogFormat(book, variant))) continue;
      const current = catalogUnitPrice(book, variant);
      const full = variant ? current : Number(book.retailPrice);
      const price = tradeUnitPrice(full, current, percent);
      if (!(price > 0)) continue;
      const limited = book.trackInventory === true && book.allowBackorder !== true;
      const available = limited ? Math.max(0, Math.floor(Number(variant ? variant.stock : book.stockLevel) || 0)) : null;
      if (available === 0) continue;
      const photo = (book.photos || []).find(p => p && p.hidden !== true && p.url);
      rows.push({
        id: book.id, variantId: variant?.id || null, title: clean(book.title, 300), edition: clean(variant?.name, 120),
        format: clean(catalogFormat(book, variant), 60), author: clean(book.subtitle || book.authorName, 200), isbn: clean(variant?.isbn || book.isbn, 40),
        photo: variant?.photoUrl ? { url: variant.photoUrl } : photo ? { url: photo.url, srcset: photo.srcset || null } : null,
        fullPrice: full, price, available,
      });
    }
  }
  return rows.sort((a, b) => a.title.localeCompare(b.title) || a.edition.localeCompare(b.edition));
}

/** The order lines a shop sent. Quantities are whole copies, one line per edition. */
function cleanLines(items) {
  if (!Array.isArray(items) || !items.length) throw new TradeError("Choose at least one book.", "empty");
  if (items.length > MAX_LINES) throw new TradeError("That is too many different books for one order. Please send it as two orders.", "too_many");
  const seen = new Set();
  return items.map(item => {
    const id = typeof item?.id === "string" ? item.id : "", variantId = typeof item?.variantId === "string" && item.variantId ? item.variantId.slice(0, 160) : null;
    const quantity = item?.quantity, key = `${id}|${variantId || ""}`;
    if (!id || id.length > 160 || id.includes("/") || seen.has(key) || !Number.isInteger(quantity) || quantity < 1) throw new TradeError("Check the books and copies in your order.", "items");
    if (quantity > 99) throw new TradeError("You can order up to 99 copies of one book here. For more, please write to us.", "too_many");
    seen.add(key);
    return { id, variantId, quantity };
  });
}

/** What the shop sees of one of its own orders. */
const orderRow = (id, o) => ({
  id, createdAt: o.createdAt || "", total: Number(o.total) || 0, copies: (o.items || []).reduce((n, i) => n + (Number(i?.quantity) || 0), 0),
  po: o.trade?.po || "", key: typeof o.trackingKey === "string" ? o.trackingKey : "", paymentStatus: o.paymentStatus || "", status: o.status || "",
  fulfillmentStatus: o.fulfillmentStatus || "", dueAt: o.tradeInvoice?.dueAt || "", invoice: !!o.tradeInvoice,
  // For "Order again": which books and how many, never a price.
  lines: (o.items || []).filter(i => i?.id).map(i => ({ id: String(i.id), variantId: i.variantId || null, quantity: Number(i.quantity) || 0 })),
});

/** Why a step doesn't fit where a shop stands; the Assistant refuses with the same words (assistantTrade.js). */
const REFUSALS = {
  approve: { approved: "This shop is already approved.", paused: "This shop is paused. Resume it instead." },
  decline: { approved: "This shop is approved. Pause it instead.", paused: "This shop is paused already.", declined: "This request is already declined." },
  pause: { asked: "This shop is still waiting for your answer.", declined: "This shop was declined.", paused: "This shop is already paused." },
  resume: { asked: "This shop is still waiting for your answer.", declined: "This shop was declined. Approve it instead.", approved: "This shop can already order." },
  terms: { asked: "Approve this shop first.", declined: "This shop was declined. Approve it first." },
};

function tradeActions({
  db, crypto, ADMIN_TO, LIMITS, RESEND_API_KEY, StockHoldError, catalogDigital, catalogFormat, catalogUnitPrice,
  claimEmailSend, compileEmailTemplate, escapeHtml, hitLimit, holdOwner, loadNotificationSettings, orderRequestIdentity,
  ownerAlertHtml, priceOrder, publicErrorMessage, purchaseProblem, recalculateOrder, releaseStock, requireAdmin,
  reserveStock, sendEmail, shopDate, siteLink,
}) {
  const accountRef = email => db.collection("tradeAccounts").doc(email);
  const nowIso = () => new Date().toISOString();

  /** The approved account an order is priced for. Its discount comes from here, never from the browser. */
  async function tradeAccountFor(email) {
    const id = cleanEmail(email);
    const snap = id ? await accountRef(id).get() : null;
    const account = snap?.exists ? snap.data() : null;
    if (account?.status !== "approved") throw new TradeError("Bookshop ordering is not open for this account right now. Please write to us.", "trade_closed", 403);
    return { ...account, email: id };
  }

  async function tellOwner(account) {
    if (!(await claimEmailSend(db, "tradeNotify", account.email))) return;
    const settings = await loadNotificationSettings();
    const link = siteLink("/admin#bookshops");
    const a = account.address;
    const facts = [["Shop", [account.shop, [a.street, a.unit, a.city, a.state, a.zip, a.country].filter(Boolean).join(", ")]], ["Contact", [account.contact, account.email]],
      ...(account.website ? [["Website", [account.website]]] : []), ...(account.taxNumber ? [["Tax number", [account.taxNumber]]] : [])];
    const intro = `${account.shop} would like to order books from you at a bookshop discount. Approve or decline it on your Bookshops page.`;
    await sendEmail({
      queue: "tradeRequest", to: ADMIN_TO, subject: `A bookshop is asking for access: ${account.shop}`, secret: RESEND_API_KEY.value(),
      html: ownerAlertHtml(settings, { headline: "A new bookshop", intro, button: [link, "Open Bookshops"], facts })
        || `<p>${escapeHtml(intro)}</p>${facts.map(([k, v]) => `<p><strong>${escapeHtml(k)}:</strong> ${v.map(escapeHtml).join("<br>")}</p>`).join("")}<p><a href="${link}">Open Bookshops</a></p>`,
    });
  }

  /** Approved / declined email (Settings › Notifications). A failed send never undoes the decision; returns whether it went. */
  async function tellShop(kind, account) {
    try {
      const settings = await loadNotificationSettings();
      if (settings[kind]?.enabled === false) return false;
      const compiled = compileEmailTemplate(kind, settings, {
        customer_name: account.contact || "there", shop_name: account.shop, discount: `${account.percent ?? DEFAULT_TRADE_TERMS.percent}%`,
        email: account.email, button_url: siteLink("/trade"),
      });
      await sendEmail({ queue: kind === "trade_approved" ? "tradeApproved" : "tradeDeclined", to: account.email, subject: compiled.subject, html: compiled.html, secret: RESEND_API_KEY.value() });
      return true;
    } catch (err) {
      console.error(`${kind} email failed:`, err.message);
      return err?.queued ? true : false;
    }
  }

  // ── The shop's side ────────────────────────────────────────
  async function me(email) {
    const snap = await accountRef(email).get();
    const account = snap.exists ? snap.data() : null;
    if (!account) return { state: "none", email };
    const base = { state: account.status, email, shop: account.shop };
    if (account.status !== "approved") return base;
    const [books, orders] = await Promise.all([
      db.collection("books").get(),
      db.collection("orders").where("customer.email", "==", email).limit(200).get(),
    ]);
    return {
      ...base, contact: account.contact, address: account.address, percent: account.percent, pay: account.pay, days: account.days,
      dueAt: addDays(shopDate(), account.days),
      books: tradeRows(books.docs.map(d => ({ ...d.data(), id: d.id })), account.percent, { purchaseProblem, catalogUnitPrice, catalogDigital, catalogFormat }),
      // A card order nobody finished paying is not a past order.
      orders: orders.docs.map(d => [d.id, d.data()]).filter(([, o]) => o.trade?.account === email && (o.paymentStatus !== "unpaid") && o.paymentStatus !== "failed")
        .map(([id, o]) => orderRow(id, o)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50),
    };
  }

  async function apply(email, body) {
    const details = cleanDetails(body.details);
    const now = nowIso();
    const saved = await db.runTransaction(async tx => {
      const snap = await tx.get(accountRef(email));
      const current = snap.exists ? snap.data() : null;
      // Only a new or still-waiting request can be written: a shop can't reopen its own declined or paused account.
      if (current && current.status !== "asked") return { state: current.status };
      const record = { ...details, email, status: "asked", askedAt: current?.askedAt || now, updatedAt: now };
      tx.set(accountRef(email), record);
      return { state: "asked", record, isNew: !current };
    });
    if (saved.isNew) await tellOwner(saved.record).catch(err => console.error("Bookshop request email failed:", err.message));
    return { state: saved.state, email, shop: details.shop };
  }

  // Shipped (no selection), or the pickup place or drop-off it chose. priceOrder checks the choice against the settings.
  const deliveryOf = body => {
    const id = clean(body.delivery, 200);
    return !id || id === "ship" ? null : { method: id.startsWith("pickup:") ? "pickup" : "local_delivery", optionId: id };
  };

  function draftFor(account, body) {
    const selection = deliveryOf(body);
    // A pickup order goes nowhere: it keeps the shop's own address, for the invoice.
    const address = cleanAddress(body.address && selection?.method !== "pickup" ? body.address : account.address);
    if (!addressReady(address)) throw new TradeError("Enter the full address the books should go to.", "address");
    return {
      customer: { name: account.shop, email: account.email, phone: "", address },
      items: cleanLines(body.items),
      ...(selection ? { fulfillmentSelection: selection } : {}),
      trade: { account: account.email, shop: account.shop, contact: account.contact || "", percent: account.percent, po: clean(body.po, 60) },
      referralSource: "Bookshops", appliedDiscount: null,
    };
  }

  async function quote(email, body) {
    const account = await tradeAccountFor(email);
    const priced = await priceOrder(draftFor(account, body), {});
    return {
      subtotal: priced.subtotal, shipping: priced.shipping, shippingMethod: priced.shippingMethod, tax: priced.tax, total: priced.total,
      dueAt: account.pay === "invoice" ? addDays(shopDate(), account.days) : "",
    };
  }

  async function order(email, body) {
    const account = await tradeAccountFor(email);
    const byInvoice = body.pay === "invoice";
    if (!byInvoice && body.pay !== "card") throw new TradeError("Choose how you'll pay.", "pay");
    if (byInvoice && account.pay !== "invoice") throw new TradeError("Orders from your shop are paid by card. Please choose card.", "pay");
    if (!REQUEST_ID.test(String(body.requestId || ""))) throw new TradeError("Please reload the page and try again.", "request");
    // The same click twice (or a retry after a lost reply) is the same order.
    const orderId = `TRADE-${crypto.createHash("sha256").update(`${email}|${body.requestId}`).digest("hex").slice(0, 10).toUpperCase()}`;
    const ref = db.collection("orders").doc(orderId);
    const placed = o => ({ orderId, key: o.trackingKey, total: o.total, pay: o.tradeInvoice ? "invoice" : "card", dueAt: o.tradeInvoice?.dueAt || "", paid: o.paymentStatus === "paid" });
    const before = await ref.get();
    if (before.exists) return placed(before.data());

    const draft = draftFor(account, body);
    const { convertedTotal: _c, settings: _s, testMode, testCardUsed: _t, ...trusted } = await recalculateOrder({ update: async () => {} }, draft, "cad");
    if (Math.abs(Number(body.total) - trusted.total) > 0.001) throw new TradeError("The total has changed since you opened this page. Please check it again.", "total_changed", 409);
    const now = nowIso();
    const record = {
      ...draft, ...trusted, orderId, trackingKey: crypto.randomBytes(32).toString("hex"), createdAt: now, updatedAt: now,
      ...(byInvoice ? {
        paymentStatus: "pending", status: "open", paymentMethod: "Invoice",
        tradeInvoice: { days: account.days, openedAt: now, dueAt: addDays(shopDate(), account.days) },
        activity: [{ type: "event", message: `${account.shop} ordered on invoice, due in ${account.days} days.`, createdAt: now }],
      } : {
        paymentStatus: "unpaid", status: "pending_payment", paymentMethod: "Stripe",
        activity: [{ type: "event", message: `${account.shop} ordered from the bookshops page.`, createdAt: now }],
      }),
    };
    if (!byInvoice) {
      await ref.create(record);
      await rememberAddress(account, draft.customer.address);
      return placed(record);
    }

    if (testMode) throw new TradeError("The shop is in test mode, so invoices are switched off for now. Please try again later.", "test_mode", 409);
    // Other shoppers' checkouts are respected first (their holds), then the copies are taken with the order itself.
    await reserveStock(db, orderId, record.items, Date.now(), holdOwner(record));
    let result;
    try {
      result = await db.runTransaction(async tx => {
        const [orderSnap, accountSnap] = await Promise.all([tx.get(ref), tx.get(accountRef(email))]);
        const books = await readBooks(tx, db, record.items);
        if (orderSnap.exists) return orderSnap.data();
        const fresh = accountSnap.exists ? accountSnap.data() : null;
        if (fresh?.status !== "approved" || fresh.pay !== "invoice") throw new TradeError("Paying by invoice is not open for your shop right now. Please write to us.", "trade_closed", 403);
        const strict = record.items.filter(item => books.get(item.id)?.allowBackorder !== true);
        if (stockChanges(strict, books, -1).oversold) throw new TradeError("Some of these books have just sold. Please check the copies available and try again.", "stock", 409);
        writeStock(tx, db, record.items, books, -1, now);
        const doc = { ...record, inventoryDecrementedAt: now };
        tx.set(ref, doc);
        return doc;
      });
    } finally {
      await releaseStock(db, orderId, record.items).catch(err => console.warn(`Could not release the hold of ${orderId}:`, err.message));
    }
    await rememberAddress(account, draft.customer.address);
    return placed(result);
  }

  // The next order starts from the address this one went to.
  const rememberAddress = (account, address) => JSON.stringify(cleanAddress(account.address)) === JSON.stringify(address) ? Promise.resolve()
    : accountRef(account.email).update({ address, updatedAt: nowIso() }).catch(err => console.warn("Could not save the bookshop's address:", err.message));

  const SHOP_STEPS = { me, apply, quote, order };
  async function handleTrade(req, res) {
    if (!(await hitLimit(db, "trade", req, LIMITS.trade))) return res.status(429).json({ error: "Too many tries. Please wait a few minutes and try again.", code: "slow_down" });
    const step = typeof req.body?.step === "string" && Object.hasOwn(SHOP_STEPS, req.body.step) ? SHOP_STEPS[req.body.step] : null;
    if (!step) return res.status(400).json({ error: "Unknown step." });
    const identity = await orderRequestIdentity(req);
    const email = identity?.email_verified === true ? cleanEmail(identity.email) : "";
    if (!email) return res.status(401).json({ error: "Please sign in again.", code: "sign_in" });
    try {
      return res.status(200).json(await step(email, req.body));
    } catch (err) {
      if (err instanceof TradeError) return res.status(err.status).json({ error: err.message, code: err.code });
      if (err instanceof StockHoldError) return res.status(409).json({ error: err.message, code: "stock" });
      console.error(`Trade ${req.body.step} failed:`, err);
      return res.status(400).json({ error: publicErrorMessage(err, "Something went wrong. Please try again."), ...(typeof err.code === "string" ? { code: err.code } : {}) });
    }
  }

  // ── The owner's side: one function per step, shared with the Assistant ────────────────
  const termsFrom = value => {
    const terms = cleanTradeTerms(value);
    if (!terms) throw new TradeError("Choose a discount from 1% to 70% and 1 to 120 days to pay.", "terms");
    return terms;
  };

  async function change(step, email, by, fields) {
    const id = cleanEmail(email);
    if (!id) throw new TradeError("That email address doesn't look complete.", "email");
    return db.runTransaction(async tx => {
      const snap = await tx.get(accountRef(id));
      if (!snap.exists) throw new TradeError("This shop isn't on your list.", "missing", 404);
      const current = snap.data();
      const refusal = REFUSALS[step][current.status];
      if (refusal) throw new TradeError(refusal, "state", 409);
      const now = nowIso();
      const update = { ...fields(now), updatedAt: now, updatedBy: by || "administrator" };
      tx.update(accountRef(id), update);
      return { ...current, ...update, email: id };
    });
  }

  const steps = {
    async approve({ email, terms }, by) {
      const cleaned = termsFrom(terms || DEFAULT_TRADE_TERMS);
      const account = await change("approve", email, by, now => ({ status: "approved", approvedAt: now, ...cleaned }));
      return { account, emailed: await tellShop("trade_approved", account) };
    },
    async decline({ email }, by) {
      const account = await change("decline", email, by, now => ({ status: "declined", declinedAt: now }));
      return { account, emailed: await tellShop("trade_declined", account) };
    },
    async pause({ email }, by) { return { account: await change("pause", email, by, now => ({ status: "paused", pausedAt: now })) }; },
    async resume({ email }, by) { return { account: await change("resume", email, by, () => ({ status: "approved", pausedAt: null })) }; },
    async terms({ email, terms }, by) { const cleaned = termsFrom(terms); return { account: await change("terms", email, by, () => cleaned) }; },
    async add({ email, details, terms }, by) {
      const id = cleanEmail(email);
      if (!id) throw new TradeError("That email address doesn't look complete.", "email");
      const cleaned = { ...cleanDetails(details), ...termsFrom(terms || DEFAULT_TRADE_TERMS) };
      const account = await db.runTransaction(async tx => {
        const snap = await tx.get(accountRef(id));
        if (snap.exists) throw new TradeError("A shop with this email is already on your list.", "exists", 409);
        const now = nowIso();
        const record = { ...cleaned, email: id, status: "approved", askedAt: now, approvedAt: now, addedBy: by || "administrator", updatedAt: now };
        tx.set(accountRef(id), record);
        return record;
      });
      return { account, emailed: await tellShop("trade_approved", account) };
    },
  };

  async function handleTradeAdmin(req, res) {
    const adminUser = await requireAdmin(req, res);
    if (!adminUser) return;
    const step = typeof req.body?.step === "string" && Object.hasOwn(steps, req.body.step) ? steps[req.body.step] : null;
    if (!step) return res.status(400).json({ error: "Unknown step." });
    try {
      return res.status(200).json(await step(req.body, adminUser.email || adminUser.uid));
    } catch (err) {
      if (err instanceof TradeError) return res.status(err.status).json({ error: err.message, code: err.code });
      console.error(`Bookshops ${req.body.step} failed:`, err);
      return res.status(500).json({ error: "That didn't save. Please try again." });
    }
  }

  return { handleTrade, handleTradeAdmin, tradeAccountFor, tradeAdminSteps: steps };
}

/** Puts an open invoice order's copies back, inside the cancel transaction. `books` was read before any write. */
function restockOpenInvoice(tx, db, order, books, now) {
  if (!openTradeInvoice(order) || order.inventoryDecrementedAt == null || order.inventoryRestockedAt != null) return {};
  writeStock(tx, db, order.items || [], books, 1, now);
  return { inventoryRestockedAt: now };
}

module.exports = { tradeActions, tradeRows, cleanLines, TradeError, REFUSALS, cleanDetails, cleanEmail, restockOpenInvoice };
