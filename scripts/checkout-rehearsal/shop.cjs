// The checkout rehearsal's server side (run.mjs starts it): the real Cloud Functions code and the real Firestore rules on
// the local Firestore emulator, with a stand-in for Stripe and for the email service. It can't reach anything real: every
// web request that isn't to this machine is refused, and it won't start without a local emulator.
const path = require("path");
const http = require("http");
const https = require("https");

const PROJECT = "lyricalmyrical-web-v2"; // the id the shop's own code asks for; here it is only a name in the emulator
const EMULATOR = process.env.FIRESTORE_EMULATOR_HOST || "";
if (!/^(127\.0\.0\.1|localhost):\d+$/.test(EMULATOR)) throw new Error("The checkout rehearsal needs the local Firestore emulator (FIRESTORE_EMULATOR_HOST).");
const SHOP_PORT = 5001; // where the shop's pages look for Functions on localhost (src/app/lib/functionsBase.ts)
const STRIPE_PORT = Number(process.env.REHEARSAL_STRIPE_PORT) || 5002;
const WEBHOOK_KEY = "whsec_rehearsal";
Object.assign(process.env, {
  GCLOUD_PROJECT: PROJECT, GOOGLE_CLOUD_PROJECT: PROJECT, FIREBASE_CONFIG: JSON.stringify({ projectId: PROJECT }), FUNCTIONS_EMULATOR: "true",
  STRIPE_SECRET_KEY: "rehearsal", STRIPE_WEBHOOK_SECRET: WEBHOOK_KEY, RESEND_API_KEY: "re_rehearsal", SHIPPO_API_TOKEN: "",
});
delete process.env.GOOGLE_APPLICATION_CREDENTIALS;

const emails = [];
const isLocal = (host) => /^(127\.0\.0\.1|localhost)$/.test(String(host || "").replace(/:\d+$/, ""));
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === "string" ? input : input.url || String(input));
  if (isLocal(url.hostname)) return realFetch(input, init);
  if (url.hostname === "api.resend.com") {
    const mail = JSON.parse(init?.body || "{}");
    emails.push({ to: [].concat(mail.to || []).join(", "), subject: String(mail.subject || ""), html: String(mail.html || "") });
    return new Response(JSON.stringify({ id: `mail_${emails.length}` }), { status: 200, headers: { "content-type": "application/json" } });
  }
  throw new Error(`The checkout rehearsal refused a request to ${url.hostname}.`);
};
for (const lib of [http, https]) {
  const real = lib.request;
  lib.request = function (first, ...rest) {
    const host = typeof first === "string" || first instanceof URL ? new URL(first).hostname : first?.hostname || first?.host || "localhost";
    if (!isLocal(host)) throw new Error(`The checkout rehearsal refused a request to ${host}.`);
    return real.call(this, first, ...rest);
  };
}

const functionsDir = path.resolve(__dirname, "../../functions");
const need = (name) => require(require.resolve(name, { paths: [functionsDir] }));
const express = need("express");
const stripeModule = need("stripe");
const Stripe = stripeModule.default || stripeModule;
const LocalStripe = function (key, options) {
  return new Stripe(key, { ...options, host: "127.0.0.1", port: STRIPE_PORT, protocol: "http", maxNetworkRetries: 0 });
};
LocalStripe.webhooks = Stripe.webhooks;
require.cache[require.resolve("stripe", { paths: [functionsDir] })].exports = LocalStripe;
const functions = require(path.join(functionsDir, "index.js"));
const db = require(path.join(functionsDir, "adminSdk.js"))(need("firebase-admin")).firestore();

const errors = [];

// ---- Functions ---------------------------------------------------------------------------------------------------------
const shop = express();
shop.use(express.json({ limit: "5mb", type: ["application/json", "text/plain"], verify: (req, _res, body) => { req.rawBody = body; } }));
shop.all(`/${PROJECT}/:region/:name`, (req, res) => (functions[req.params.name] ? functions[req.params.name](req, res) : res.status(404).end()));

// Firestore calls onOrderUpdated in the cloud (emails, gift cards bought in the order). Here a listener does.
const seen = new Map();
let working = Promise.resolve();
db.collection("orders").onSnapshot((snap) => {
  for (const change of snap.docChanges()) {
    const { id } = change.doc;
    const after = change.doc.data();
    const before = seen.get(id);
    if (change.type === "removed") { seen.delete(id); continue; }
    seen.set(id, after);
    if (!before) continue;
    working = working.then(() => functions.onOrderUpdated.run({ params: { orderId: id }, data: { before: { data: () => before }, after: { data: () => after } } }))
      .catch((e) => errors.push(`onOrderUpdated: ${e.message}`));
  }
}, (e) => errors.push(`orders listener: ${e.message}`));

// ---- Stand-in Stripe ---------------------------------------------------------------------------------------------------
const intents = new Map();
const byKey = new Map();
let count = 0;
async function webhook(type, object) {
  const payload = JSON.stringify({ id: `evt_${++count}_${Date.now()}`, object: "event", type, livemode: true, created: Math.floor(Date.now() / 1000), data: { object } });
  const res = await realFetch(`http://127.0.0.1:${SHOP_PORT}/${PROJECT}/us-central1/stripeWebhook`, {
    method: "POST", body: payload,
    headers: { "Content-Type": "application/json", "stripe-signature": Stripe.webhooks.generateTestHeaderString({ payload, secret: WEBHOOK_KEY }) },
  });
  if (!res.ok) errors.push(`stripeWebhook answered ${res.status} to ${type}: ${(await res.text()).slice(0, 200)}`);
}
const stripe = express();
stripe.use(express.urlencoded({ extended: true }), express.json());
stripe.use((req, res, next) => {
  res.set({ "access-control-allow-origin": "*", "access-control-allow-headers": "*" });
  if (req.method === "OPTIONS") res.status(204).end(); else next();
});
stripe.post("/v1/payment_intents", (req, res) => {
  const key = req.headers["idempotency-key"];
  if (key && byKey.has(key)) return res.json(intents.get(byKey.get(key)));
  const id = `pi_rehearsal${++count}`;
  intents.set(id, {
    id, object: "payment_intent", amount: Number(req.body.amount), amount_received: 0, currency: req.body.currency,
    status: "requires_payment_method", client_secret: `${id}_secret_x`, metadata: req.body.metadata, livemode: true,
  });
  if (key) byKey.set(key, id);
  return res.json(intents.get(id));
});
stripe.get("/v1/payment_intents/:id", (req, res) => (intents.has(req.params.id)
  ? res.json(intents.get(req.params.id)) : res.status(404).json({ error: { type: "invalid_request_error", message: "No such payment" } })));
stripe.post("/v1/payment_intents/:id/cancel", (req, res) => res.json(Object.assign(intents.get(req.params.id), { status: "canceled" })));
// What Stripe's card form does on Pay. `card`: ok, declined, lost (paid, but the answer never reaches the shopper) or
// late (paid, but the shop hears of it seconds later).
stripe.post("/confirm", async (req, res) => {
  const { secret, amount, currency, card } = req.body;
  const intent = intents.get(String(secret).split("_secret")[0]);
  const refuse = (error) => res.json({ error: { type: "invalid_request_error", ...error } });
  if (!intent) return refuse({ message: "No such payment" });
  if (intent.amount !== amount || intent.currency !== currency) return refuse({ message: `The form says ${amount} ${currency}, the payment is ${intent.amount} ${intent.currency}.` });
  if (intent.status !== "requires_payment_method") return refuse({ code: "payment_intent_unexpected_state", message: `This payment is ${intent.status}.` });
  if (card === "declined") {
    intent.last_payment_error = { message: "Your card was declined." };
    await webhook("payment_intent.payment_failed", intent);
    return refuse({ type: "card_error", code: "card_declined", message: "Your card was declined." });
  }
  Object.assign(intent, { status: "succeeded", amount_received: intent.amount, latest_charge: `ch_${intent.id}`, payment_method_types: ["card"] });
  if (card === "late") setTimeout(() => webhook("payment_intent.succeeded", intent), 5000);
  else await webhook("payment_intent.succeeded", intent);
  return card === "lost" ? refuse({ type: "api_connection_error", message: "Connection lost." }) : res.json({ paymentIntent: intent });
});
stripe.use((req, res) => { errors.push(`Stripe was asked for something the rehearsal doesn't know: ${req.method} ${req.path}`); res.json({ object: "list", data: [], has_more: false }); });

module.exports = {
  EMULATOR, PROJECT, STRIPE_PORT, db, errors, emails,
  giftCards: require(path.join(functionsDir, "giftCards.js")),
  early: require(path.join(functionsDir, "earlyAccess.js")), addressHash: require(path.join(functionsDir, "marketingOptOut.js")).optOutId,
  payments: () => [...intents.values()],
  settle: async () => { await new Promise((r) => setTimeout(r, 300)); await working; },
  async start() {
    const listen = (app, port) => new Promise((ok, fail) => { const s = app.listen(port, "127.0.0.1", () => ok(s)); s.on("error", fail); });
    return Promise.all([listen(shop, SHOP_PORT), listen(stripe, STRIPE_PORT)]);
  },
  /** An empty shop holding only `docs` ({ "books/x": {...} }), so no case sees another's orders, holds or rate limits. */
  async reset(docs) {
    await working;
    const res = await realFetch(`http://${EMULATOR}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: "DELETE" });
    if (!res.ok) throw new Error(`Could not empty the emulator (${res.status}).`);
    seen.clear(); intents.clear(); byKey.clear(); errors.length = 0; emails.length = 0;
    await Promise.all(Object.entries(docs).map(([where, data]) => db.doc(where).set(data)));
  },
};
