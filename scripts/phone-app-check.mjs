#!/usr/bin/env node
// Opens every screen of the admin's phone app (src/app/admin/phone) in a real browser, on made-up orders, at a small and a
// large phone size, by day and by night. Fails when a screen throws, runs off the side, cuts a word short, hides its end
// under the dock or has a button too small for a thumb, then taps through packing a parcel. Writes a picture of each.
//   PHONE_SHOTS=/tmp/phone node scripts/phone-app-check.mjs [only=orders,pack]
import { chromium } from "playwright";
import { createServer } from "vite";
import { mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { launchesAnswer } from "./admin-shots/launches.mjs";
import { shopAnswer } from "./admin-shots/google.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(process.env.PHONE_SHOTS || "phone-shots"); mkdirSync(out, { recursive: true });
const only = process.argv.find((a) => a.startsWith("only="))?.slice(5).split(",");
/** name: [address, ...buttons to press first] */
const SCREENS = {
  today: ["#overview"], "today-warning": ["#overview", "waiting on a cancel"],
  orders: ["#orders"], "orders-way": ["#orders", "On the way"], "orders-done": ["#orders", "Done"], "orders-find": ["#orders", "Find an order"],
  order: ["#orders/o1266"], "order-more": ["#orders/o1266", "More for this order"], "order-refund": ["#orders/o1262", "More for this order", "Refund"],
  pack: ["#m/pack"], "pack-books": ["#m/pack", "The address is right"], "pack-more": ["#m/pack", "More for this order"],
  counter: ["#m/counter"], "counter-sure": ["#m/counter", "anded over"], unpaid: ["#m/waiting/money"], ahead: ["#m/waiting/ahead"],
  books: ["#catalog"], book: ["#catalog/book/winter-ledger"], "book-price": ["#catalog/book/winter-ledger", "Price"], "book-share": ["#catalog/book/winter-ledger", "Share"], waitlist: ["#m/waitlist"],
  messages: ["#messages"], reviews: ["#reviews"], buyers: ["#customers"], message: ["#m/message/m1"], reader: ["#m/reader/mara@example.com"], "reader-note": ["#m/reader/mara@example.com", "Write a note"],
  find: ["#m/find"], more: ["#m/more"], "whole-page": ["#m/full/settings/general"],
  discounts: ["#discounts"], discount: ["#m/discount/d1"], "discount-new": ["#m/discount-edit/new"], "discount-many": ["#m/discount-edit/new", "Many codes"],
  gifts: ["#gift-cards"], gift: ["#gift-cards/g1"], "gift-balance": ["#gift-cards/g1", "Change balance"], "gift-new": ["#m/gift-new"],
  shops: ["#bookshops"], "shop-asks": ["#bookshops", "Look"], "shop-no": ["#bookshops", "Say no"], shop: ["#m/shop/harbour@example.com"], "shop-new": ["#m/shop-new"],
  "order-all": ["#m/order-all/o1262"], "order-return": ["#m/order-return/o1256"], "order-refund-part": ["#orders/o1262", "More for this order", "Refund", "1", "Next"],
  "book-all": ["#m/book-edit/winter-ledger"], ...Object.fromEntries(["words", "facts", "photos", "price", "stock", "editions", "extras", "filed", "google", "asks", "shows"].map((p) => [`book-${p}`, [`#m/book-edit/winter-ledger/${p}`]])),
  "book-edition": ["#m/book-edit/salt-road/editions", "Signed"], "book-photo": ["#m/book-edit/winter-ledger/photos", "Cover"], "book-set": ["#m/book-edit/winter-ledger/extras", "This is several", "Choose the books"], "book-new": ["#m/book-new"], activity: ["#m/activity"],
  // The assistant answers from its made-up shop (assistantSample.ts): nothing is asked of a real one.
  assistant: ["&sample=assistant#assistant"], "assistant-more": ["&sample=assistant#assistant", "Everything the assistant keeps"], ...Object.fromEntries(["yes", "jobs"].map((p) => [`assistant-${p}`, [`&sample=assistant#m/assistant-${p}`]])), ...Object.fromEntries(["week", "record", "rules", "settings"].map((p) => [`assistant-${p}`, [`&sample=assistant#assistant/${p}`]])),
  look: ["#design"], "look-pages": ["#design", "Shop, checkout and the rest"],
  launches: ["#launches"], "launch-ready": ["#launches/glass-orchard"], "launch-letter": ["#launches/glass-orchard", "Early buying opens"], "launch-early": ["#launches/glass-orchard", "Open early buying"], "launch-sell": ["#launches/low-tide", "Put it on sale"], "launch-off": ["#launches/blue-hour"], "launch-went": ["#launches/salt-road"], "launch-remind": ["#launches/salt-road", "You can remind them once"], "launch-new": ["#m/launch-new"],
  settings: ["#settings/general"], "set-state": ["#m/set-state"], "set-pause": ["#m/set-state", "Paused"], "set-shop": ["#settings/general/details"], "set-policies": ["#m/set-policies"], "set-limits": ["#m/set-limits"],
  post: ["#settings/shipping"], "post-new": ["#m/post-new"], "post-profile": ["#m/post-profile/general-profile"], "post-books": ["#m/post-profile/zines", "Books"], "post-rules": ["#m/post-profile/general-profile", "Rules"], "post-more": ["#m/post-profile/zines", "More for this profile"],
  "post-zone": ["#m/post-zone/general-profile%2Fz3"], "post-places": ["#m/post-zone/general-profile%2Fz3", "5 places"], "post-zone-new": ["#m/post-zone/general-profile%2Fnew"], "post-rate": ["#m/post-rate/general-profile%2Fz1%2Fr2"], "post-try": ["#m/post-try"],
  labels: ["#settings/shipping/carrier"], box: ["#m/box/One%20paperback"], pickup: ["#settings/shipping/local"], "pickup-place": ["#m/pickup-place/studio"], "pickup-zone": ["#m/pickup-zone/downtown"],
  pay: ["#settings/payments"], "pay-off": ["#settings/payments", "Cards"], "pay-stripe": ["#m/pay-stripe"], "pay-hand": ["#m/pay-hand/manual_1"], "pay-hand-new": ["#m/pay-hand/new"], "pay-icons": ["#m/pay-icons"], "pay-test": ["#m/pay-test"], taxes: ["#settings/taxes"], tax: ["#m/tax/1"],
  emails: ["#settings/notifications"], email: ["#m/email/order_confirmation"], "email-test": ["#m/email/order_confirmation", "Send a test"], sender: ["#settings/notifications/setup"], sent: ["#settings/notifications/deliveries"],
  "set-links": ["#m/set-links"], "ai-writing": ["#m/set-ai"], privacy: ["#m/set-privacy"], "privacy-sure": ["#m/set-privacy", "Delete"], backups: ["#m/set-backups"], errors: ["#m/set-errors"], visits: ["#settings/general/visitors"],
  stock: ["#inventory"], "stock-more": ["#inventory", "More for stock"], "stock-low": ["#inventory", "Say “low” at"], "stock-one": ["#m/stock-one/winter-ledger", "One more"], "stock-type": ["#m/stock-one/winter-ledger", "Type the count"], receive: ["#m/receive", "One more of Blue Hour"],
  numbers: ["#m/numbers"], "numbers-days": ["#m/numbers", "The last 30 days"], money: ["#overview/sales"], titles: ["#overview/titles"], "titles-one": ["#overview/titles", "The Salt Road"], visitors: ["#overview/visitors"], "visitors-read": ["#overview/visitors", "What they read"], "readers-board": ["#overview/customers"], searches: ["#overview/search"], shelf: ["#overview/stock"],
  google: ["#seo"], "google-find": ["#seo", "Can Google find every page?"], "google-pages": ["#seo", "Every page, checked"], "google-climb": ["#seo", "photobook publisher toronto"],
  links: ["&link=on#link-page"], "links-off": ["#link-page", "Change it"], "links-change": ["&link=on#link-page", "Change it"], "links-card": ["&link=on#link-page", "Change it", "Books"], "links-add": ["&link=on#link-page", "Change it", "Add something"], "links-numbers": ["&link=on#link-page", "Numbers"],
};
const SIZES = [{ name: "small", width: 360, height: 680, theme: "light" }, { name: "large", width: 412, height: 915, theme: "dark" }];

/** Runs in the page: what is wrong with the screen in front. */
const faults = () => {
  const found = [], ph = document.querySelector(".ph"), sheet = ph?.querySelector(".stage.open .sheet"), root = sheet || ph?.querySelector(".layer:not(.rest):not([inert])");
  if (!root) return ["nothing on the screen"];
  const name = (e) => `${e.tagName.toLowerCase()}.${String(e.className?.baseVal ?? e.className).split(" ").slice(0, 2).join(".")} "${(e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 30)}"`;
  const shown = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  const slides = (e) => { for (let p = e.parentElement; p && p !== root; p = p.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX) && !p.classList.contains("bd")) return true; return false; };
  if (document.documentElement.scrollWidth > innerWidth + 1) found.push(`the page is ${document.documentElement.scrollWidth - innerWidth}px too wide`);
  for (const e of root.querySelectorAll("*")) {
    if (!shown(e) || e.closest("svg")) continue;
    const r = e.getBoundingClientRect(), s = getComputedStyle(e), own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (r.width < 1 || r.height < 1 || e.closest(".vh, .as-sr")) continue;
    if (!slides(e) && (r.right > innerWidth + 1 || r.left < -1)) found.push(`off the side by ${Math.round(Math.max(r.right - innerWidth, -r.left))}px: ${name(e)}`);
    if (own && s.display !== "inline" && !/TEXTAREA|INPUT/.test(e.tagName) && e.scrollWidth > e.clientWidth + 2 && s.textOverflow !== "ellipsis") found.push(`words cut short by ${e.scrollWidth - e.clientWidth}px: ${name(e)}`);
    if (/^(BUTTON|A|INPUT|TEXTAREA)$/.test(e.tagName) && r.height < 38 && !e.closest(".fld, .find") && s.display !== "inline") found.push(`only ${Math.round(r.height)}px tall: ${name(e)}`);
  }
  if (!sheet) {
    const bd = root.querySelector(".bd"), dock = ph.querySelector(".dock:not(.off)");
    if (bd && bd.scrollHeight > 0) {
      bd.scrollTop = bd.scrollHeight;
      const last = [...bd.children].filter(shown).pop()?.getBoundingClientRect(), edge = dock ? dock.getBoundingClientRect().top : root.querySelector(".ft")?.getBoundingClientRect().top ?? innerHeight;
      if (last && last.height && last.bottom > edge + 1) found.push(`the end of the page stays ${Math.round(last.bottom - edge)}px under the bar below`);
      bd.scrollTop = 0;
    }
  }
  return [...new Set(found)];
};

const server = await createServer({ configFile: join(here, "admin-shots/vite.config.mjs"), server: { port: 5189, strictPort: false }, logLevel: "error" });
await server.listen();
const base = server.resolvedUrls.local[0].replace(/\/$/, "");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
let wrong = 0;
const report = (where, list) => { if (!list.length) return; wrong += list.length; console.log(`✗ ${where}\n${list.map((l) => `    ${l}`).join("\n")}`); };
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
const rate = (id, name, amount, estimatedDays) => ({ id, name, carrier: "Canada Post", amount, currency: "CAD", estimatedDays });

async function openPage(ctx) {
  const page = await ctx.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(`error: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|net::ERR|FirebaseError|must be signed in as admin/.test(m.text())) errors.push(`console: ${m.text().slice(0, 200)}`); });
  // Nothing may reach the shop's server or anyone else's.
  await page.route("**/*", (r) => { const u = r.request().url(); return u.startsWith(base) || /^(data|blob):/.test(u) ? r.continue() : r.abort(); });
  await page.route("**/createShippingLabel", (r) => r.fulfill({ headers: cors, json: r.request().postDataJSON?.()?.mode === "purchase" ? { success: true, labelUrl: "https://example.com/label.pdf", trackingNumber: "7023210039414604" } : { shipmentId: "shot", rates: [rate("r1", "Regular Parcel", 14.82, 6), rate("r2", "Expedited Parcel", 17.35, 3), rate("r3", "Xpresspost", 24.6, 2)] } }));
  await page.route("**/createStripeCheckoutSession", (r) => { const ask = r.request().postDataJSON?.() || {}; return r.fulfill({ headers: cors, ...(ask.action === "launches" ? { json: launchesAnswer(ask) } : ask.action ? shopAnswer(ask, { query: page.url(), slugs: ["winter-ledger", "night-ferry", "glass-orchard", "low-tide", "blue-hour"] }) : { json: {} }) }); });
  const go = async (hash) => { await page.goto(`${base}/admin?debug=true&covers=1${hash}`); await page.waitForSelector(".ph .layer .scr", { timeout: 90000 }); await page.waitForFunction(() => !document.querySelector(".ph .layer:not(.rest) .wait"), null, { timeout: 20000 }).catch(() => errors.push("still loading after 20 seconds")); await page.waitForTimeout(500); };
  const press = async (words) => {
    const scope = (await page.locator(".ph .stage.open .sheet").count()) ? page.locator(".ph .stage.open .sheet") : page.locator(".ph .layer:not(.rest):not([inert])");
    await scope.locator("button, a").filter({ visible: true }).and(page.getByRole("button", { name: words }).or(page.getByRole("link", { name: words })).or(page.getByRole("switch", { name: words }))).first().tap({ timeout: 6000 }).catch((e) => errors.push(`couldn't press "${words}": ${e.message.split("\n")[0]}`));
    await page.waitForTimeout(550);
  };
  return { page, errors, go, press };
}

for (const size of SIZES) {
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: "en-CA", timezoneId: "America/Toronto", colorScheme: size.theme });
  await ctx.addInitScript((t) => { try { localStorage.setItem("adminThemeReso", t); } catch { /* */ } }, size.theme);
  const queue = Object.entries(SCREENS).filter(([n]) => !only || only.includes(n));
  const one = async ([name, [hash, ...buttons]]) => {
    const { page, errors, go, press } = await openPage(ctx);
    await go(hash);
    for (const b of buttons) await press(b);
    await page.screenshot({ path: join(out, `${name}-${size.name}.jpg`), quality: 80, type: "jpeg" });
    report(`${name}, ${size.name}`, [...errors, ...await page.evaluate(faults)]);
    await page.close();
  };
  if (queue.length) await one(queue.shift()); // the first one warms Vite up
  await Promise.all([1, 2, 3, 4].map(async () => { while (queue.length) await one(queue.shift()); }));

  if (!only) {
    // One parcel from the line to the counter, with real taps and a real slide.
    const { page, errors, go, press } = await openPage(ctx);
    await go("#m/pack");
    const who = await page.locator(".ph .layer:not(.rest) h1").innerText();
    await press("The address is right");
    for (const b of await page.locator(".ph .layer:not(.rest) .pick").all()) { await b.tap(); await page.waitForTimeout(150); }
    await press("It's packed");
    await page.waitForTimeout(600);
    if (!await page.locator(".ph .layer:not(.rest) .pick[aria-pressed=true]").count()) await page.locator(".ph .layer:not(.rest) .pick").first().tap();
    await page.screenshot({ path: join(out, `pack-postage-${size.name}.jpg`), quality: 80, type: "jpeg" });
    report(`pack-postage, ${size.name}`, await page.evaluate(faults));
    const slide = await page.locator(".ph .slide").boundingBox();
    if (!slide) errors.push("no slide to pay");
    else {
      await page.mouse.move(slide.x + 30, slide.y + slide.height / 2); await page.mouse.down();
      for (let i = 1; i <= 12; i++) await page.mouse.move(slide.x + 30 + (slide.width - 40) * i / 12, slide.y + slide.height / 2);
      await page.mouse.up(); await page.waitForTimeout(900);
      const now = await page.locator(".ph .layer:not(.rest) h1").innerText();
      if (now === who) errors.push(`sliding to pay left ${who} on the screen`);
    }
    await page.screenshot({ path: join(out, `pack-next-${size.name}.jpg`), quality: 80, type: "jpeg" });
    // Back is the phone's own Back: out of an order, and the list is where it was.
    await go("#orders");
    await page.locator(".ph .layer:not(.rest) .list .row").nth(2).tap(); await page.waitForTimeout(500);
    if (!/#orders\/./.test(page.url())) errors.push("tapping an order didn't open it");
    await page.goBack(); await page.waitForTimeout(500);
    if (!/#orders$/.test(page.url()) || !await page.locator(".ph .layer:not(.rest) .seg").count()) errors.push("Back didn't return to Orders");
    report(`packing and Back, ${size.name}`, errors);
    await page.close();
  }
  await ctx.close();
}
await browser.close(); await server.close();
console.log(wrong ? `\n${wrong} to fix. Pictures: ${out}` : `Every phone screen is fine at both sizes. Pictures: ${out}`);
process.exit(wrong ? 1 : 0);
