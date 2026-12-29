// The shopper in the checkout rehearsal: a real Chromium on the shop's real pages. Firestore goes to the emulator, Stripe's
// card form is a stand-in, and every other outside address is cut off.
import { chromium } from "playwright";

const LOCAL = /^https?:\/\/(127\.0\.0\.1|localhost)(:|\/)/;
export const TORONTO = { email: "reader@example.com", name: "Test Reader", street: "100 Queen St W", city: "Toronto", state: "ON", zip: "M5H 2N2" };

/** Waits until `check` returns something truthy and returns it; names what it waited for when it never does. */
export async function until(what, check, ms = 20000) {
  const end = Date.now() + ms;
  for (;;) {
    const value = await check();
    if (value) return value;
    if (Date.now() > end) throw new Error(`waited ${ms / 1000}s for ${what}`);
    await new Promise((r) => setTimeout(r, 150));
  }
}

// Stripe.js as the checkout uses it: it refuses a form that changed after submit(), as the real one does.
const stripeJs = (port) => `
window.__card = "ok"; window.__cardComplete = true;
window.Stripe = function () {
  const part = (type) => { const on = {}; return {
    on(name, fn) { on[name] = fn; return this; }, off() {}, update() {}, unmount() {}, destroy() {},
    mount(el) { const box = document.createElement("div"); box.textContent = "[" + type + "]"; el.appendChild(box); setTimeout(() => on.ready && on.ready({ availablePaymentMethods: {} }), 50); } }; };
  return {
    elements(options) { const form = { amount: options.amount, currency: options.currency }; return {
      form, create: part, getElement: () => null, update(next) { Object.assign(form, next); form.changed = true; },
      async submit() { form.changed = false; return window.__cardComplete ? {} : { error: { type: "validation_error", message: "Your card number is incomplete." } }; } }; },
    async confirmPayment({ elements, clientSecret }) { const { form } = elements;
      if (window.__throwOnce) { window.__throwOnce = false; throw new Error("The card form broke."); }
      if (form.changed) return { error: { type: "validation_error", message: "elements.submit() must be called first." } };
      const res = await fetch("http://127.0.0.1:${port}/confirm", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ secret: clientSecret, amount: form.amount, currency: form.currency, card: window.__card }) });
      return res.json(); },
    registerAppInfo() {}, _registerWrapper() {} }; };
window.Stripe.version = "v3";`;

export async function launch() {
  const path = process.env.CHROMIUM_PATH;
  // The full Chromium, not the cut-down headless one: only it has the browser's own "fill in my address".
  return chromium.launch(path ? { executablePath: path } : { channel: "chromium" });
}

export class Shopper {
  static async open(browser, base, shop, { phone = false } = {}) {
    const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1300, height: 900 }, isMobile: phone, hasTouch: phone, locale: "en-CA" });
    const me = new Shopper();
    Object.assign(me, { context, base, shop, crashes: [], failOrderSaves: 0, failPaymentStarts: 0, page: await context.newPage() });
    me.page.setDefaultTimeout(20000);
    me.page.on("pageerror", (e) => me.crashes.push(e.message));
    me.page.on("console", (m) => { if (m.type() === "error" && /failed to render|Storefront render error|error occurred in the </i.test(m.text())) me.crashes.push(m.text().slice(0, 300)); });
    await context.route((url) => !LOCAL.test(url.href), (route) => me.#outside(route));
    await context.route(/:5001\/.*\/createStripeCheckoutSession/, (route) => (/paymentElement/.test(route.request().postData() || "") && me.failPaymentStarts-- > 0 ? route.abort() : route.continue()));
    return me;
  }

  async #outside(route) {
    const req = route.request();
    const url = req.url();
    if (url.startsWith("https://js.stripe.com/")) return route.fulfill({ contentType: "text/javascript", body: stripeJs(this.shop.STRIPE_PORT) });
    if (!url.startsWith("https://firestore.googleapis.com/") || /\/(Listen|Write)\//.test(url)) return route.abort();
    const body = req.postData();
    if (/:commit/.test(url) && /documents\/orders\//.test(body || "") && this.failOrderSaves > 0) { this.failOrderSaves--; return route.abort(); }
    const headers = { "content-type": req.headers()["content-type"] || "text/plain", ...(req.headers().authorization ? { authorization: req.headers().authorization } : {}) };
    const res = await fetch(url.replace("https://firestore.googleapis.com", `http://${this.shop.EMULATOR}`), { method: req.method(), headers, body: ["GET", "OPTIONS"].includes(req.method()) ? undefined : body });
    return route.fulfill({ status: res.status, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "content-type": res.headers.get("content-type") || "application/json" }, body: await res.text() }).catch(() => {});
  }

  field(id) { return this.page.locator(`#co-field-${id}`); }
  close() { return this.context.close(); }

  /** Book page → Add to bag → checkout, like a shopper. */
  async bag(slug = "rehearsal-book", { currency } = {}) {
    const { page, base } = this;
    await page.goto(`${base}/books/${slug}`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".fm-pdp-title", { timeout: 60000 });
    await page.locator("[role=dialog][aria-label='Cookie consent'] button").filter({ hasText: /reject/i }).first().click();
    if (currency) await page.evaluate((c) => localStorage.setItem("fm_currency", c), currency);
    const edition = page.locator(".fm-pdp-card select").first();
    if (await edition.count()) await edition.selectOption({ index: await edition.locator("option").evaluateAll((all) => all.findIndex((o) => /Signed/.test(o.textContent))) });
    await page.locator(".fm-pdp-card button", { hasText: /ADD TO BAG/i }).first().click({ force: true });
    await page.waitForSelector(".fm-bag");
    await page.goto(`${base}/checkout`, { waitUntil: "domcontentloaded" });
    await this.field("email").waitFor();
  }

  async fill(details = {}) {
    const all = { ...TORONTO, ...details };
    if (all.country) { await this.field("country").click(); await this.field("country").fill(all.country); await this.page.keyboard.press("Enter"); }
    for (const id of ["email", "name", "street", "city", "zip"]) if (await this.field(id).count()) await this.field(id).fill(all[id]);
    const state = this.field("state");
    if (all.state && await state.count()) await (await state.evaluate((e) => e.tagName) === "SELECT" ? state.selectOption(all.state) : state.fill(all.state));
    await this.page.keyboard.press("Tab");
  }
  async change(id, value) { await this.field(id).fill(value); await this.page.keyboard.press("Tab"); }
  card(kind) { return this.page.evaluate((k) => { window.__card = k; }, kind); }

  payButton() { return this.page.locator("button.fm-co-paybtn").filter({ visible: true }).last(); }
  /** The number on the Pay button once it has stopped changing (0 for a free order, which shows none). */
  async price({ free = false } = {}) {
    let last = null; let since = Date.now();
    return until(free ? "the Pay button to say nothing is due" : "a price on the Pay button", async () => {
      const text = (await this.payButton().textContent().catch(() => "")) || "";
      if (text !== last) { last = text; since = Date.now(); }
      if (Date.now() - since < 1800 || await this.payButton().isDisabled()) return null;
      const number = text.match(/\d[\d,]*(\.\d+)?/)?.[0];
      if (free) return number && Number(number.replace(/,/g, "")) > 0 ? null : { amount: 0 };
      return number ? { amount: Number(number.replace(/,/g, "")) } : null;
    }).then((p) => p.amount);
  }
  async pay(options) { const amount = await this.price(options); await this.payButton().click({ force: true }); return amount; }
  async notice() { return (await this.page.locator("[role=alert],[role=status],.fm-co-notice").filter({ visible: true }).allInnerTexts()).filter(Boolean).join(" | "); }
  /** Waits for a message matching `words` (the shop's built-in wording: the fixture has no wording of its own). */
  says(words, ms) { return until(`a message like ${words}`, async () => { const text = await this.notice(); return words.test(text) && text; }, ms); }
  thanked(ms = 30000) { return this.page.waitForSelector(".fm-co-thanks-title", { timeout: ms }).catch(async () => { throw new Error(`no thank-you page; checkout says: ${(await this.notice()) || "nothing"}`); }); }

  async code(link, box, value) {
    await this.page.getByText(link).filter({ visible: true }).first().click();
    const input = this.page.getByLabel(box, { exact: true }).filter({ visible: true }).first();
    await input.fill(value);
    await input.press("Enter");
  }
  discount(value) { return this.code("Add a discount code", "Discount code", value); }
  giftCard(value) { return this.code("Use a gift card", "Gift card code", value); }
  delivery() { return this.page.locator("input[name=fulfillment-option]:checked").evaluateAll((all) => all.map((e) => e.closest("label").innerText.split("\n")[0]).join()); }
  pick(name) { return this.page.locator("label.fm-co-choice").filter({ hasText: name }).first().click(); }

  /** Chrome's own "use my saved address", started from one box. */
  async autofill(address, from = "street") {
    const cdp = await this.context.newCDPSession(this.page);
    await this.field(from).click();
    await cdp.send("DOM.enable");
    const { root } = await cdp.send("DOM.getDocument");
    const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: `#co-field-${from}` });
    const { node } = await cdp.send("DOM.describeNode", { nodeId });
    await cdp.send("Autofill.trigger", { fieldId: node.backendNodeId, address: { fields: Object.entries(address).map(([name, value]) => ({ name, value })) } });
  }
}
