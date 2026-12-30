// Checkout rehearsal: a shopper buys books in a private copy of the shop, and every case must end with the right money, the
// right order and the right stock. The pages, the Cloud Functions and the Firestore rules are the real ones; the catalogue
// (fixture.mjs), Stripe and the email service are stand-ins (shop.cjs). Nothing real is read, written, charged or emailed.
//
//   pnpm run test:checkout                  starts the Firestore emulator (needs Java) and runs every case
//   CASES="lost,gift" pnpm run test:checkout     only the cases whose name contains one of these
//   CHROMIUM_PATH=/path/to/chrome …         use an installed Chromium
//   REHEARSAL_SHOTS=dir …                   save a picture of each case that fails
//
// Not covered: a real card, Safari, PayPal, wallets.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { createServer } from "vite";
import { listCovers } from "../../.github/scripts/affected.mjs";
import { fixture, POSTAGE, RATES, SIGNED } from "./fixture.mjs";
import { launch, Shopper, TORONTO, until } from "./shopper.mjs";

const shop = createRequire(import.meta.url)("./shop.cjs");
const { db } = shop;
const same = (what, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: got ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`); };
const all = async (name) => (await db.collection(name).get()).docs.map((d) => ({ id: d.id, ...d.data() }));
const get = async (where) => (await db.doc(where).get()).data();
const charged = () => shop.payments().filter((p) => p.status === "succeeded");
const TOTAL = SIGNED + POSTAGE.canada;

/**
 * The end of every case: a thank-you page, one paid order, one charge of the price the button showed, one copy gone from
 * stock, and one confirmation email. `total` is what the shopper pays, in dollars of `currency`.
 */
async function bought(me, { total = TOTAL, currency = "cad", shown = total, email = TORONTO.email, copies = 1 } = {}) {
  await me.thanked();
  await until("the order to be marked paid", async () => (await all("orders")).some((o) => o.paymentStatus === "paid"));
  await shop.settle();
  const paid = (await all("orders")).filter((o) => o.paymentStatus === "paid");
  same("paid orders", paid.length, 1);
  const [order] = paid;
  same("the price on the Pay button", shown, total);
  same("charges", charged().map((p) => [p.amount_received, p.currency]), total ? [[Math.round(total * 100), currency]] : []);
  if (order.paymentMismatch) throw new Error(`the order says its payment doesn't match: ${JSON.stringify(order.paymentMismatch)}`);
  same("the order's email", order.customer.email, email);
  same("signed copies left", (await get("books/rehearsal-book")).variants.find((v) => v.id === "signed").stock, 5 - copies);
  same("confirmation emails", shop.emails.filter((m) => m.to === email && /confirm/i.test(m.subject)).length, 1);
  return order;
}
const discount = (code, value) => db.doc(`discounts/${code}`).set({ code, type: "percentage", value, active: true, status: "active", appliesTo: "all", usageCount: 0 });
async function newGiftCard(dollars) {
  const code = shop.giftCards.newGiftCardCode();
  const id = shop.giftCards.giftCardId(code);
  await db.doc(`giftCards/${id}`).set({ code, last4: shop.giftCards.last4(code), enabled: true, currency: "CAD", initialMinor: dollars * 100, balanceMinor: dollars * 100, holds: {}, history: [], source: "admin", createdAt: new Date().toISOString() });
  return { code, left: async () => (await get(`giftCards/${id}`)).balanceMinor / 100, spent: async () => (await get(`giftCards/${id}`)).history.filter((h) => h.minor < 0).length };
}
const lastCopy = () => db.doc("books/rehearsal-book").update({ variants: fixture()["books/rehearsal-book"].variants.map((v) => (v.id === "signed" ? { ...v, stock: 1, stockLevel: 1 } : v)) });
/** Early buying is open for the book, for the reader TORONTO: returns the address in their email. */
async function earlyBuying({ keep = 2, max = 1 } = {}) {
  const key = "rehearsal".repeat(4), hash = shop.addressHash(TORONTO.email), id = "rehearsal-book";
  await db.doc("adminSecrets/marketing").set({ unsubscribeKey: key });
  await db.doc(`books/${id}`).update({ comingSoon: true, publishDate: "2099-01-29", early: { round: "r1", keep, max } });
  await db.doc(`launchGuests/${shop.early.guestId(id, hash)}`).set({ bookId: id, round: "r1", email: TORONTO.email, name: "Maya", mail: "sent", orders: {} });
  return `${id}?early=${shop.early.passFor(key, id, "r1", hash)}`;
}
const NEW_YORK = { NAME_FULL: "Ana Reader", EMAIL_ADDRESS: "ana@example.com", ADDRESS_HOME_LINE1: "350 5th Ave", ADDRESS_HOME_LINE2: "Apt 4B", ADDRESS_HOME_CITY: "New York", ADDRESS_HOME_STATE: "NY", ADDRESS_HOME_ZIP: "10118", ADDRESS_HOME_COUNTRY: "US" };

const CASES = {
  async "a normal order"(me) { await me.bag(); await me.fill(); await bought(me, { shown: await me.pay() }); },
  async "card declined, then paid"(me) {
    await me.bag(); await me.fill(); await me.card("declined"); await me.pay(); await me.says(/declined/i);
    await me.card("ok"); await bought(me, { shown: await me.pay() });
  },
  async "card declined, details corrected, then paid"(me) {
    await me.bag(); await me.fill(); await me.card("declined"); await me.pay(); await me.says(/declined/i);
    await me.change("email", "other@example.com"); await me.change("zip", "M5H 2N1");
    await me.card("ok"); await bought(me, { shown: await me.pay(), email: "other@example.com" });
  },
  async "card number incomplete, then paid"(me) {
    await me.bag(); await me.fill(); await me.page.evaluate(() => { window.__cardComplete = false; }); await me.pay(); await me.says(/card details/i);
    await me.page.evaluate(() => { window.__cardComplete = true; }); await bought(me, { shown: await me.pay() });
  },
  async "paid, but the answer is lost"(me) { await me.bag(); await me.fill(); await me.card("lost"); await bought(me, { shown: await me.pay() }); },
  // The double charge fixed on 29 December 2026: the first payment went through unseen, and the shopper corrected their email.
  async "paid, the answer is lost, and the status check fails too, then a corrected email"(me) {
    await me.bag(); await me.fill({ email: "typo@example.con" }); await me.card("lost");
    let cut = true;
    await me.context.route(/:5001\/.*\/createStripeCheckoutSession/, (route) => (cut && /"action":"(status|track)"/.test(route.request().postData() || "") ? route.abort() : route.fallback()));
    const shown = await me.pay(); await until("the first payment", () => charged().length);
    await me.says(/couldn.t confirm|couldn.t complete|check your order/i); cut = false;
    await me.change("email", "typo@example.com"); await me.card("ok"); await me.payButton().click({ force: true });
    await bought(me, { shown, email: "typo@example.con" });
  },
  async "paid, but the shop hears of it late"(me) { await me.bag(); await me.fill(); await me.card("late"); await bought(me, { shown: await me.pay() }); },
  async "Pay pressed three times"(me) {
    await me.bag(); await me.fill(); const shown = await me.price();
    await me.payButton().evaluate((b) => { b.click(); b.click(); b.click(); }); await bought(me, { shown });
  },
  async "the card form breaks, then paid"(me) {
    await me.bag(); await me.fill(); await me.page.evaluate(() => { window.__throwOnce = true; }); await me.pay(); await me.says(/couldn.t complete checkout/i);
    await bought(me, { shown: await me.pay() });
  },
  async "the order can't be saved, then paid"(me) {
    await me.bag(); await me.fill(); me.failOrderSaves = 99; await me.pay(); await me.says(/couldn.t save your order/i, 60000); same("charges", charged().length, 0);
    me.failOrderSaves = 0; await bought(me, { shown: await me.pay() });
  },
  async "the payment can't be started, then paid"(me) {
    await me.bag(); await me.fill(); me.failPaymentStarts = 1; await me.pay(); await me.says(/couldn.t/i); same("charges", charged().length, 0);
    await bought(me, { shown: await me.pay() });
  },
  async "page reloaded after a decline"(me) {
    await me.bag(); await me.fill(); await me.card("declined"); await me.pay(); await me.says(/declined/i);
    await me.page.reload(); await me.field("email").waitFor(); same("the street after a reload", await me.field("street").inputValue(), TORONTO.street);
    await me.fill(); await bought(me, { shown: await me.pay() });
  },
  async "last copy, declined, then a corrected email"(me) {
    await lastCopy(); await me.bag(); await me.fill({ email: "typo@example.con" }); await me.card("declined"); await me.pay(); await me.says(/declined/i);
    await me.change("email", "typo@example.com"); await me.card("ok");
    await bought(me, { shown: await me.pay(), email: "typo@example.com", copies: 5 });
  },
  async "the price goes up while paying"(me) {
    await me.bag(); await me.fill(); await me.price();
    await db.doc("books/rehearsal-book").update({ variants: fixture()["books/rehearsal-book"].variants.map((v) => ({ ...v, price: v.price + 5 })) });
    await me.pay(); await me.says(/total changed to CA\$ ?94/i); same("charges at the old price", charged().length, 0);
    await bought(me, { total: TOTAL + 5, shown: await me.pay() });
  },
  async "the price drops, then goes back up after a corrected email"(me) {
    const priceOf = (move) => db.doc("books/rehearsal-book").update({ variants: fixture()["books/rehearsal-book"].variants.map((v) => ({ ...v, price: v.price + move })) });
    await me.bag(); await me.fill(); await me.price(); await priceOf(-5); await me.pay(); await me.says(/total changed to CA\$ ?84/i);
    await me.change("email", "other@example.com"); await priceOf(0);
    same("the price before the second try", await me.pay(), TOTAL - 5); await me.says(/total changed to CA\$ ?89/i); same("charges above the price shown", charged().length, 0);
    await bought(me, { shown: await me.pay(), email: "other@example.com" });
  },
  async "the price goes up, delivery is changed and changed back"(me) {
    await me.bag(); await me.fill(); await me.price();
    await db.doc("books/rehearsal-book").update({ variants: fixture()["books/rehearsal-book"].variants.map((v) => ({ ...v, price: v.price + 5 })) });
    await me.pay(); await me.says(/total changed to CA\$ ?94/i); await me.pick("Local pickup"); await me.price(); await me.pick("Standard Shipping");
    const shown = await me.pay(); await until("a charge or a warning", async () => charged().length || /total changed/i.test(await me.notice()));
    if (shown !== TOTAL + 5) { same("charges above the price shown", charged().length, 0); await me.pay(); }
    await bought(me, { total: TOTAL + 5 });
  },
  async "in US dollars"(me) {
    await me.bag(undefined, { currency: "USD" }); await me.fill({ country: "United States", state: "NY", city: "New York", zip: "10001" });
    await bought(me, { total: Math.round((SIGNED + POSTAGE.us) * RATES.usd * 100) / 100, currency: "usd", shown: await me.pay() });
  },
  async "in euros"(me) {
    await me.bag(undefined, { currency: "EUR" }); await me.fill({ country: "France", state: "", city: "Paris", zip: "75001" });
    await bought(me, { total: Math.round((SIGNED + POSTAGE.world) * RATES.eur * 100) / 100, currency: "eur", shown: await me.pay() });
  },
  async "a country with no postal codes"(me) {
    await me.bag(); await me.fill({ country: "Hong Kong", state: "", city: "Hong Kong", zip: "" });
    await bought(me, { total: SIGNED + POSTAGE.world, shown: await me.pay() });
  },
  async "the longest name, address and note"(me) {
    const email = `${"a".repeat(50)}@example.com`;
    await me.bag(); await me.fill({ name: "N".repeat(100), email, street: `1 ${"S".repeat(150)}` });
    await me.page.locator("input[autocomplete='address-line2']").fill(`Unit ${"9".repeat(40)}`);
    await me.page.getByText("Add a note").filter({ visible: true }).first().click();
    await me.page.locator("textarea.fm-co-input").filter({ visible: true }).first().fill("n".repeat(500));
    await bought(me, { shown: await me.pay(), email });
  },
  async "local pickup"(me) { await me.bag(); await me.fill(); await me.pick("Local pickup"); await bought(me, { total: SIGNED, shown: await me.pay() }); },
  async "a 10% code keeps the chosen pickup"(me) {
    await discount("TEN", 10); await me.bag(); await me.fill(); await me.pick("Local pickup"); await me.discount("TEN");
    const shown = await me.pay(); await bought(me, { total: SIGNED * 0.9, shown });
    same("uses of the code", (await get("discounts/TEN")).usageCount, 1);
  },
  async "a 100% code, nothing to pay"(me) {
    await discount("FREE", 100); await me.bag(); await me.fill(); await me.pick("Local pickup"); await me.discount("FREE");
    await bought(me, { total: 0, shown: await me.pay({ free: true }) });
  },
  async "gift card pays part"(me) {
    const card = await newGiftCard(20); await me.bag(); await me.fill(); await me.giftCard(card.code);
    const order = await bought(me, { total: TOTAL - 20, shown: await me.pay() });
    same("gift card amount on the order", order.giftCardAmount, 20); same("left on the gift card", await card.left(), 0);
  },
  async "gift card pays all"(me) {
    const card = await newGiftCard(200); await me.bag(); await me.fill(); await me.giftCard(card.code);
    await bought(me, { total: 0, shown: await me.pay({ free: true }) }); same("left on the gift card", await card.left(), 200 - TOTAL);
  },
  async "gift card, bank card declined, corrected email, then paid"(me) {
    const card = await newGiftCard(20); await me.bag(); await me.fill({ email: "typo@example.con" }); await me.giftCard(card.code);
    await me.card("declined"); await me.pay(); await me.says(/declined/i); same("left on the gift card after a decline", await card.left(), 20);
    await me.change("email", "typo@example.com"); await me.card("ok");
    await bought(me, { total: TOTAL - 20, shown: await me.pay(), email: "typo@example.com" }); same("left on the gift card", await card.left(), 0);
  },
  async "a wrong gift card code, then paid in full"(me) {
    await me.bag(); await me.fill(); await me.giftCard("AAAA-BBBB-CCCC-DDDD"); await me.says(/find that gift card/i); await bought(me, { shown: await me.pay() });
  },
  async "two shoppers, one gift card"(me, open) {
    const card = await newGiftCard(20); const other = await open();
    for (const who of [me, other]) { await who.bag(); await who.fill({ email: who === me ? TORONTO.email : "second@example.com" }); await who.giftCard(card.code); await who.price(); }
    await other.card("declined"); await other.pay(); await other.says(/declined/i); // the second shopper now holds the balance
    const shown = await me.pay(); await me.says(/total changed to CA\$ ?89/i);
    same("charges while the card is held", charged().length, 0); same("price the first shopper saw", shown, TOTAL - 20);
    await other.card("ok"); await bought(other, { total: TOTAL - 20, shown: await other.pay(), email: "second@example.com" });
    same("left on the gift card", await card.left(), 0);
  },
  async "buying a gift card"(me) {
    await me.bag("rehearsal-gift-card"); await me.fill(); await bought(me, { total: 50, shown: await me.pay(), copies: 0 });
    const cards = await until("the gift card to be made", async () => { const list = await all("giftCards"); return list.length && list; }); await shop.settle();
    same("gift cards made", cards.map((c) => c.balanceMinor), [5000]); same("emails with the code", shop.emails.filter((m) => m.html.includes(cards[0].code)).length, 1);
  },
  async "a saved American address"(me) {
    await me.bag(); await me.autofill(NEW_YORK);
    await until("the country to follow the saved address", async () => /United States/.test(await me.field("country").inputValue()));
    const values = Object.fromEntries(await Promise.all(["email", "name", "street", "city", "state", "zip"].map(async (id) => [id, await me.field(id).inputValue()])));
    same("the filled form", values, { email: "ana@example.com", name: "Ana Reader", street: "350 5th Ave", city: "New York", state: "NY", zip: "10118" });
    same("suggestion lists over the form", await me.page.locator("ul.fm-address-suggest").count(), 0);
    const { ink, paper } = await me.field("street").evaluate((e) => { const s = getComputedStyle(e); return { ink: s.webkitTextFillColor, paper: s.boxShadow.match(/rgba?\([^)]*\)/)?.[0] }; });
    if (ink === paper) throw new Error(`filled-in text can't be read: ${ink} on ${paper}`);
    const order = await bought(me, { total: SIGNED + POSTAGE.us, shown: await me.pay(), email: "ana@example.com" });
    same("country on the order", /^(US|United States)$/.test(order.customer.address.country), true);
  },
  async "bought before everyone else, once"(me, open) {
    const link = await earlyBuying(); const other = await open();
    await other.page.goto(`${other.base}/books/rehearsal-book`); await other.page.getByRole("button", { name: /coming soon/i }).first().waitFor();
    same("early buying box for everyone else", await other.page.locator(".fm-pdp-early").count(), 0);
    await me.bag(link); same("the reader's code in the address", new URL(me.page.url()).search, "");
    await me.fill({ email: "friend@example.com" }); await me.pay(); await me.says(/belongs to the address we wrote to/i); same("charges to someone else", charged().length, 0);
    await me.change("email", TORONTO.email); await bought(me, { shown: await me.pay() });
    await me.page.goto(`${me.base}/books/rehearsal-book`); await me.page.locator(".fm-pdp-early", { hasText: /already have yours/i }).waitFor();
    same("Add to bag after buying the most allowed", await me.page.getByRole("button", { name: /add to bag/i }).count(), 0);
  },
  async "early buying closes before Pay"(me) {
    await me.bag(await earlyBuying()); await me.fill(); await me.price();
    await db.doc("books/rehearsal-book").update({ early: null });
    await me.pay(); await me.says(/not (on|for) sale|isn.t (on|for) sale|coming soon|not available/i); same("charges", charged().length, 0);
  },
  // Proves the emulator is using firestore.rules: without them every other case would pass for the wrong reason.
  async "a shopper can't mark their own order paid"(me) {
    await db.doc("orders/LM-RULES").set({ paymentStatus: "unpaid" });
    const res = await fetch(`http://${shop.EMULATOR}/v1/projects/${shop.PROJECT}/databases/(default)/documents/orders/LM-RULES?updateMask.fieldPaths=paymentStatus`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fields: { paymentStatus: { stringValue: "paid" } } }) });
    same("answer to a shopper marking an order paid", res.status, 403); return me;
  },
};

const only = (process.env.CASES || "").split(",").map((w) => w.trim()).filter(Boolean);
const names = Object.keys(CASES).filter((name) => !only.length || only.some((w) => name.includes(w)));
if (!names.length) throw new Error(`No case matches CASES=${process.env.CASES}`);
const shots = process.env.REHEARSAL_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });

await shop.start();
const vite = await createServer({ server: { port: 5173, strictPort: true, forwardConsole: false }, logLevel: "error" });
await vite.listen();
const base = "http://localhost:5173";
const browser = await launch();
await shop.reset(fixture());
{ // A cold dev server reloads the page once while it bundles packages: let that happen before the first case.
  const warm = await Shopper.open(browser, base, shop); await warm.bag().catch(() => {}); await warm.page.waitForTimeout(2000); await warm.close();
}

async function run(name, index) {
  await shop.reset(fixture());
  const shoppers = [];
  const open = async () => { const s = await Shopper.open(browser, base, shop, { phone: index % 2 === 1 }); shoppers.push(s); return s; };
  try {
    await CASES[name](await open(), open);
    const wrong = [...shoppers.flatMap((s) => s.crashes.map((c) => `the page crashed: ${c}`)), ...shop.errors];
    if (wrong.length) throw new Error(wrong.join("\n    "));
    return null;
  } catch (e) {
    if (shots) for (const [i, s] of shoppers.entries()) await s.page.screenshot({ path: join(shots, `${name.replace(/\W+/g, "-")}-${i + 1}.png`), fullPage: true }).catch(() => {});
    return String(e.message).slice(0, 900);
  } finally { for (const s of shoppers) await s.close(); }
}

const failures = [];
for (const [index, name] of names.entries()) {
  const started = Date.now();
  const problem = await run(name, index);
  if (problem) failures.push(name);
  console.log(`${problem ? "✗" : "✓"} ${name} (${Math.round((Date.now() - started) / 1000)}s)${problem ? `\n    ${problem}` : ""}`);
}
const covered = listCovers("checkout", vite);
await browser.close();
await vite.close();
console.log(failures.length ? `\n${failures.length} of ${names.length} checkout cases failed.` : `\nAll ${names.length} checkout cases passed.`);
process.exit(failures.length || !covered ? 1 : 0);
