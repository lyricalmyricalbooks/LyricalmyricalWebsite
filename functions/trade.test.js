import { test, expect, describe } from 'vitest';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const realRequire = createRequire(import.meta.url);
const source = readFileSync(new URL('./index.js', import.meta.url), 'utf8');
const SHOP = 'orders@harbour.example';
const address = { street: '1 Main', unit: '', city: 'Toronto', state: 'ON', zip: 'M6G3H1', country: 'Canada' };
const details = { shop: 'Harbour Books', contact: 'Ada', address, website: 'harbour.example', taxNumber: '123' };
const account = over => ({ ...details, email: SHOP, status: 'approved', percent: 40, pay: 'invoice', days: 30, ...over });

const LOCAL = { enabled: true, deliveryZones: [], pickupLocations: [{ id: 'shop', enabled: true, name: 'Local pickup (Toronto)', price: 7, postalPrefixes: ['M'], estimate: 'Ready in 1–2 business days', address: { street: '', city: 'Toronto', state: 'ON', zip: '', country: 'Canada' } }] };

function harness({ accounts = {}, testMode = false, local = LOCAL } = {}) {
  const docs = {
    books: {
      night: { title: 'Night', authorName: 'A', isbn: '978', status: 'published', format: 'Paperback', retailPrice: 30, stockLevel: 9, trackInventory: true, weight: '200g' },
      ed: { title: 'Editions', status: 'published', trackInventory: true, stockLevel: 6, retailPrice: 1, variants: [{ id: 'pb', name: 'Paperback', price: 20, stock: 5 }, { id: 'e', name: 'E-book', price: 9, stock: 9 }, { id: 'gone', name: 'Hardcover', price: 50, stock: 0 }] },
      sale: { title: 'Sale', status: 'published', format: 'Paperback', retailPrice: 20, isOnSale: true, salePrice: 5, stockLevel: 3 },
      draft: { title: 'Draft', status: 'draft', retailPrice: 20 },
    },
    tradeAccounts: structuredClone(accounts), orders: {}, discounts: { auto: { active: true, automatic: true, type: 'percent', value: 50, title: 'Half' } },
    settings: { website: { localFulfillment: local, taxes: { rates: [{ country: 'Canada', region: 'ON', rate: 5 }] }, payments: { testMode, stripe: { secretKey: 'sk_test_fake', testSecretKey: 'sk_test_fake' } } } },
  };
  const at = (o, path) => path.split('.').reduce((v, k) => v?.[k], o);
  const snap = (name, id) => { const data = docs[name]?.[id]; return { id, exists: !!data, data: () => structuredClone(data), ref: ref(name, id) }; };
  const write = (name, id, data) => { (docs[name] ||= {})[id] = structuredClone(data); };
  const ref = (_name, _id) => ({ _name, _id, id: _id, get: async () => snap(_name, _id), set: async (d, o) => write(_name, _id, o?.merge ? { ...docs[_name]?.[_id], ...d } : d),
    update: async d => write(_name, _id, { ...docs[_name][_id], ...d }), create: async d => { if (docs[_name]?.[_id]) throw new Error('exists'); write(_name, _id, d); }, delete: async () => { delete docs[_name]?.[_id]; } });
  const query = (name, tests = []) => ({ where: (f, op, v) => query(name, [...tests, d => (op === '==' ? at(d, f) === v : op === 'in' ? v.includes(at(d, f)) : true)]), limit() { return this; }, orderBy() { return this; }, select() { return this; },
    get: async () => { const list = Object.keys(docs[name] || {}).filter(id => tests.every(t => t(docs[name][id]))).map(id => snap(name, id)); return { docs: list, empty: !list.length, size: list.length }; } });
  const db = {
    collection: name => ({ doc: id => ref(name, id), add: async d => write(name, `r${Object.keys(docs[name] || {}).length}`, d), ...query(name) }),
    async runTransaction(fn) { const writes = []; let wrote = false;
      const queue = f => (...a) => { wrote = true; writes.push(() => f(...a)); };
      const out = await fn({ get: async r => { if (wrote) throw new Error('read after write'); return r.get(); }, getAll: async (...r) => Promise.all(r.map(x => x.get())), set: queue((r, d, o) => write(r._name, r._id, o?.merge ? { ...docs[r._name]?.[r._id], ...d } : d)), create: queue((r, d) => write(r._name, r._id, d)), update: queue((r, d) => write(r._name, r._id, { ...docs[r._name][r._id], ...d })), delete: queue(r => { delete docs[r._name]?.[r._id]; }) });
      writes.forEach(w => w()); return out; },
  };
  const users = { shop: { uid: 'u1', email: 'Orders@Harbour.example', email_verified: true }, typed: { uid: 'u2', email: SHOP, email_verified: false } };
  const firestore = Object.assign(() => db, { FieldValue: { arrayUnion: v => [v], increment: n => n, delete: () => undefined } });
  const admin = { initializeApp() {}, firestore, auth: () => ({ verifyIdToken: async t => { if (!users[t]) throw new Error('bad'); return users[t]; } }) };
  const stripeCalls = [], mails = [];
  const Stripe = class { constructor() { this.checkout = { sessions: { create: async p => { stripeCalls.push(p); return { id: 'cs_test', url: 'https://stripe.example/test' }; } } }; } };
  const mockRequire = name => name === 'firebase-admin' ? admin : name === 'stripe' ? Stripe : name === 'resend' ? { Resend: class {} }
    : name === 'nodemailer' ? { createTransport: () => ({ sendMail: async () => ({}) }) }
    : name.startsWith('firebase-functions/v2/') ? new Proxy({}, { get: () => (...a) => a.at(-1) })
    : name === 'firebase-functions/params' ? { defineSecret: () => ({ value: () => 'fake' }) } : realRequire(name);
  const module = { exports: {} };
  const ctx = { module, exports: module.exports, require: mockRequire, process, Buffer, console: { ...console, warn() {}, error() {}, log() {} }, setTimeout, clearTimeout, URL, AbortController, fetch: async () => ({ ok: true, json: async () => ({ rates: { USD: 1 } }) }) };
  vm.createContext(ctx);
  vm.runInContext(source, ctx, { filename: 'index.js' });
  ctx.__mails = mails;
  vm.runInContext('sendEmail = async m => { __mails.push(m); return { id: "1" }; };', ctx);
  // The real admin guard, with the shop's own admin address.
  users.owner = { uid: 'o', email: vm.runInContext('ADMIN_EMAILS[0]', ctx), email_verified: true };
  async function call(body, token = 'shop', headers = {}) {
    const res = { code: 200, value: null, set() { return this; }, status(c) { this.code = c; return this; }, json(v) { this.value = v; return this; }, send(v) { this.value = v; return this; } };
    await module.exports.createStripeCheckoutSession({ method: 'POST', body, headers: { origin: 'http://localhost:5173', ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers }, socket: { remoteAddress: '127.0.0.1' } }, res);
    return res;
  }
  const trade = (step, body = {}, token) => call({ action: 'trade', step, ...body }, token);
  const owner = (step, body = {}, token = 'owner') => call({ action: 'tradeAdmin', step, ...body }, token);
  const event = (id, before, after) => ({ params: { orderId: id }, data: { before: { data: () => before }, after: { data: () => after } } });
  return { docs, call, trade, owner, stripeCalls, mails, handlers: module.exports, event };
}
const items = [{ id: 'night', quantity: 3 }, { id: 'ed', variantId: 'pb', quantity: 2 }];
const place = async (app, over = {}) => {
  const quote = await app.trade('quote', { items: over.items || items, delivery: over.delivery, address: over.address });
  return app.trade('order', { items, pay: 'invoice', requestId: 'req-12345', total: quote.value.total, ...over });
};

describe('asking for access', () => {
  test('needs a signed-in, proven email', async () => {
    const app = harness();
    expect((await app.trade('me', {}, null)).code).toBe(401);
    expect((await app.trade('me', {}, 'typed')).code).toBe(401);
    expect((await app.trade('me')).value).toEqual({ state: 'none', email: SHOP });
  });
  test('saves one request, tells the owner once, and cannot approve itself', async () => {
    const app = harness();
    const r = await app.trade('apply', { details: { ...details, status: 'approved', percent: 90 } });
    expect(r.value.state).toBe('asked');
    expect(app.docs.tradeAccounts[SHOP]).toMatchObject({ status: 'asked', shop: 'Harbour Books' });
    expect(app.docs.tradeAccounts[SHOP].percent).toBeUndefined();
    await app.trade('apply', { details });
    expect(app.mails).toHaveLength(1);
    expect((await app.trade('me')).value.books).toBeUndefined();
    expect((await app.trade('quote', { items })).code).toBe(403);
  });
  test('a declined or paused shop stays that way', async () => {
    for (const status of ['declined', 'paused']) {
      const app = harness({ accounts: { [SHOP]: account({ status }) } });
      expect((await app.trade('apply', { details })).value.state).toBe(status);
      expect(app.docs.tradeAccounts[SHOP].status).toBe(status);
      expect((await app.trade('order', { items, pay: 'card', requestId: 'req-12345', total: 1 })).code).toBe(403);
    }
  });
  test('names what is missing', async () => {
    expect((await harness().trade('apply', { details: { ...details, shop: ' ' } })).value.code).toBe('shop');
    expect((await harness().trade('apply', { details: { ...details, address: { city: 'x' } } })).value.code).toBe('address');
  });
});

describe('the owner', () => {
  test('only the owner decides', async () => {
    const app = harness({ accounts: { [SHOP]: account({ status: 'asked' }) } });
    expect((await app.owner('approve', { email: SHOP, terms: { percent: 40, pay: 'card' } }, 'shop')).code).toBe(403);
    expect(app.docs.tradeAccounts[SHOP].status).toBe('asked');
  });
  test('approve, change, pause, resume, with plain refusals', async () => {
    const app = harness({ accounts: { [SHOP]: { ...details, email: SHOP, status: 'asked' } } });
    expect((await app.owner('pause', { email: SHOP })).code).toBe(409);
    expect((await app.owner('approve', { email: SHOP, terms: { percent: 95, pay: 'card' } })).code).toBe(400);
    const ok = await app.owner('approve', { email: SHOP, terms: { percent: 45, pay: 'invoice', days: 30 } });
    expect(ok.value).toMatchObject({ emailed: true, account: { status: 'approved', percent: 45, pay: 'invoice' } });
    expect(app.mails[0].to).toBe(SHOP);
    expect(app.mails[0].html).toContain('45%');
    expect((await app.owner('approve', { email: SHOP })).code).toBe(409);
    expect((await app.owner('terms', { email: SHOP, terms: { percent: 50, pay: 'card' } })).value.account.percent).toBe(50);
    expect((await app.owner('pause', { email: SHOP })).value.account.status).toBe('paused');
    expect((await app.owner('resume', { email: SHOP })).value.account.status).toBe('approved');
    expect((await app.owner('constructor', { email: SHOP })).code).toBe(400);
  });
  test('adds a shop by hand once', async () => {
    const app = harness();
    expect((await app.owner('add', { email: SHOP, details, terms: { percent: 40, pay: 'card' } })).value.account.status).toBe('approved');
    expect((await app.owner('add', { email: SHOP, details })).value.code).toBe('exists');
  });
});

describe('ordering', () => {
  test('lists printed books in stock at the shop price, never above a sale price', async () => {
    const app = harness({ accounts: { [SHOP]: account() } });
    const { books } = (await app.trade('me')).value;
    expect(books.map(b => [b.title, b.variantId, b.fullPrice, b.price, b.available])).toEqual([['Editions', 'pb', 20, 12, 5], ['Night', null, 30, 18, 9], ['Sale', null, 20, 5, null]]);
  });
  test('on invoice: priced here, stock taken once, unpaid, no offer stacked', async () => {
    const app = harness({ accounts: { [SHOP]: account() } });
    const r = await place(app);
    expect(r.code).toBe(200);
    const o = app.docs.orders[r.value.orderId];
    expect(o).toMatchObject({ paymentStatus: 'pending', status: 'open', paymentMethod: 'Invoice', subtotal: 78, discount: 0, appliedDiscount: null, trade: { account: SHOP, percent: 40 }, tradeInvoice: { days: 30 }, customer: { name: 'Harbour Books', email: SHOP } });
    expect(o.items[0]).toMatchObject({ price: 18, listPrice: 30 });
    expect(app.docs.books.night.stockLevel).toBe(6);
    expect(app.docs.books.ed.variants[0].stock).toBe(3);
    const again = await place(app);
    expect(again.value.orderId).toBe(r.value.orderId);
    expect(app.docs.books.night.stockLevel).toBe(6);
    const { orders } = (await app.trade('me')).value;
    expect(orders).toHaveLength(1);
    expect(orders[0].lines).toEqual([{ id: 'night', variantId: null, quantity: 3 }, { id: 'ed', variantId: 'pb', quantity: 2 }]);
    expect(Object.values(app.docs['stock-holds'] || {}).every(h => !Object.keys(h.holds || {}).length)).toBe(true);
  });
  test('refuses invoice for a card shop, a changed total, too many copies and test mode', async () => {
    let app = harness({ accounts: { [SHOP]: account({ pay: 'card' }) } });
    expect((await place(app)).value.code).toBe('pay');
    app = harness({ accounts: { [SHOP]: account() } });
    expect((await place(app, { total: 1 })).value.code).toBe('total_changed');
    expect((await place(app, { items: [{ id: 'night', quantity: 10 }], total: 1 })).code).toBe(400);
    expect((await place(app, { items: [{ id: 'night', quantity: 1 }, { id: 'night', quantity: 1 }], total: 1 })).value.code).toBe('items');
    expect(app.docs.orders).toEqual({});
    expect((await place(harness({ accounts: { [SHOP]: account() }, testMode: true }))).value.code).toBe('test_mode');
  });
  test('by card: unpaid until Stripe says so, charged at the shop price', async () => {
    const app = harness({ accounts: { [SHOP]: account({ pay: 'card' }) } });
    const r = await place(app, { pay: 'card' });
    expect(app.docs.orders[r.value.orderId]).toMatchObject({ paymentStatus: 'unpaid', status: 'pending_payment' });
    expect(app.docs.orders[r.value.orderId].tradeInvoice).toBeUndefined();
    expect(app.docs.books.night.stockLevel).toBe(9);
    const pay = await app.call({ orderId: r.value.orderId, currency: 'cad', returnUrl: 'http://localhost:5173/trade' }, null, { 'x-order-key': r.value.key });
    expect(pay.code).toBe(200);
    expect(app.stripeCalls[0].line_items[0].price_data.unit_amount).toBe(1800);
    expect(app.docs.orders[r.value.orderId].paymentStatus).toBe('unpaid');
    app.docs.tradeAccounts[SHOP].status = 'paused';
    expect((await app.call({ orderId: r.value.orderId, currency: 'cad' }, null, { 'x-order-key': r.value.key })).value.code).toBe('trade_closed');
  });
});

describe('pickup and drop-off', () => {
  const far = { street: '9 Rue', unit: '', city: 'Paris', state: '', zip: '75001', country: 'France' };
  const email = async (app, orderId) => { await app.handlers.onOrderCreated({ params: { orderId }, data: { data: () => app.docs.orders[orderId] } }); return app.mails.map(m => m.html); };
  test('pickup is free for a shop anywhere, keeps its own address, and is taxed where it is collected', async () => {
    const app = harness({ accounts: { [SHOP]: account({ address: far }) } });
    const r = await place(app, { delivery: 'pickup:shop', address: { ...address, street: 'Elsewhere' } });
    expect(r.code).toBe(200);
    const o = app.docs.orders[r.value.orderId];
    expect(o).toMatchObject({ shipping: 0, tax: expect.closeTo(3.9), total: 81.9, shippingMethod: 'Pickup', fulfillmentSelection: { method: 'pickup', optionId: 'pickup:shop' }, fulfillment: { method: 'pickup', price: 0, name: 'Local pickup (Toronto)', address: { city: 'Toronto' } }, customer: { address: { city: 'Paris' } } });
    expect(app.docs.tradeAccounts[SHOP].address).toEqual(far);
    const [owner, shop] = await email(app, r.value.orderId);
    expect(owner).toContain('Local pickup (Toronto)');
    expect(shop).toContain('Local pickup (Toronto)');
    expect(shop).toContain('when it is ready to collect');
    expect(shop).not.toMatch(/when it ships|9 Rue/);
    const { websiteOrder } = realRequire('./inventoryLink.js');
    expect(websiteOrder(o, { orderId: r.value.orderId, links: { night: { _: 'inv1' } } }).web).toMatchObject({ fulfillment: { method: 'pickup' }, totals: { shipping: 0 } });
  });
  test('drop-off is free nearby only, and goes to the address given', async () => {
    const app = harness({ accounts: { [SHOP]: account() } });
    const to = { ...address, street: '22 Queen' };
    const r = await place(app, { delivery: 'dropoff', address: to });
    const o = app.docs.orders[r.value.orderId];
    expect(o).toMatchObject({ shipping: 0, fulfillment: { method: 'local_delivery', name: 'Drop-off', destination: { street: '22 Queen' } } });
    expect(app.docs.tradeAccounts[SHOP].address.street).toBe('22 Queen');
    expect((await email(app, r.value.orderId))[1]).toContain('on the day we bring it to you');
    expect((await app.trade('quote', { items, delivery: 'dropoff', address: { ...address, city: 'Halifax', state: 'NS', zip: 'B3J 2J1' } })).value.code).toBe('delivery');
    expect((await app.trade('quote', { items, delivery: 'dropoff', address: far })).value.code).toBe('delivery');
  });
  test('refuses a place that is closed, unknown or switched off', async () => {
    const app = harness({ accounts: { [SHOP]: account() } });
    for (const delivery of ['pickup:gone', 'pickup:', 'local_delivery:x', 'constructor']) expect((await app.trade('quote', { items, delivery })).value.code).toBe('delivery');
    expect((await harness({ accounts: { [SHOP]: account() }, local: { ...LOCAL, enabled: false } }).trade('quote', { items, delivery: 'pickup:shop' })).value.code).toBe('delivery');
  });
  test('a card order is priced the same way again when it is paid', async () => {
    const app = harness({ accounts: { [SHOP]: account({ pay: 'card' }) } });
    const r = await place(app, { pay: 'card', delivery: 'pickup:shop' });
    expect((await app.call({ orderId: r.value.orderId, currency: 'cad', returnUrl: 'http://localhost:5173/trade' }, null, { 'x-order-key': r.value.key })).code).toBe(200);
    expect(app.docs.orders[r.value.orderId]).toMatchObject({ shipping: 0, paymentStatus: 'unpaid', fulfillment: { method: 'pickup' } });
  });
});

describe('after an invoice order', () => {
  test('emails the shop and the owner; paying later keeps the parcel, takes no stock and sends no confirmation', async () => {
    const app = harness({ accounts: { [SHOP]: account() } });
    const { orderId } = (await place(app)).value;
    await app.handlers.onOrderCreated({ params: { orderId }, data: { data: () => app.docs.orders[orderId] } });
    expect(app.mails.map(m => m.queue || 'tradeOrder')).toEqual(['shopPendingOrder', 'tradeOrder']);
    expect(app.mails[0].html).toContain('You can pack it now');
    expect(app.mails[1].html).toContain('is due');
    Object.assign(app.docs.orders[orderId], { fulfillmentStatus: 'shipped', status: 'completed' });
    const before = structuredClone(app.docs.orders[orderId]);
    const res = { code: 200, set() { return this; }, status(c) { this.code = c; return this; }, json(v) { this.value = v; return this; } };
    await app.handlers.markOrderPaid({ method: 'POST', body: { orderId }, headers: { authorization: 'Bearer owner', origin: 'http://localhost:5173' }, socket: {} }, res);
    expect(res.code).toBe(200);
    expect(app.docs.orders[orderId]).toMatchObject({ paymentStatus: 'paid', fulfillmentStatus: 'shipped', status: 'completed' });
    expect(app.docs.books.night.stockLevel).toBe(6);
    await app.handlers.onOrderUpdated(app.event(orderId, before, app.docs.orders[orderId]));
    expect(app.mails).toHaveLength(2);
    expect(app.docs.books.night.stockLevel).toBe(6);
  });
  test('cancelling puts the copies back once, and never after it left', async () => {
    const app = harness({ accounts: { [SHOP]: account() } });
    const { orderId } = (await place(app)).value;
    app.docs.orders[orderId].fulfillmentStatus = 'shipped';
    expect((await app.call({ action: 'cancelOrder', orderId }, 'owner')).value.code).toBe('shipped');
    app.docs.orders[orderId].fulfillmentStatus = 'paid';
    expect((await app.call({ action: 'cancelOrder', orderId }, 'owner')).code).toBe(200);
    expect(app.docs.books.night.stockLevel).toBe(9);
    expect(app.docs.orders[orderId].inventoryRestockedAt).toBeTruthy();
    expect((await app.call({ action: 'cancelOrder', orderId }, 'owner')).code).toBe(409);
    expect(app.docs.books.night.stockLevel).toBe(9);
  });
  test('reaches the inventory app when placed, keeps its day when paid, and gives copies back when cancelled', async () => {
    const { websiteOrder, countsForInventory } = realRequire('./inventoryLink.js');
    const app = harness({ accounts: { [SHOP]: account() } });
    const { orderId } = (await place(app)).value;
    const o = app.docs.orders[orderId], links = { night: { _: 'inv1' }, ed: { pb: 'inv2' } };
    expect(countsForInventory(o, '2026-01-01')).toBe(true);
    const open = websiteOrder(o, { orderId, links });
    expect(open.web).toMatchObject({ paymentStatus: 'invoiced', trade: { shop: 'Harbour Books', invoice: { days: 30 } } });
    expect(open.net).toEqual({ inv1: 3, inv2: 2 });
    const paid = websiteOrder({ ...o, paymentStatus: 'paid', paidAt: '2030-01-01T00:00:00Z' }, { orderId, links });
    expect([paid.web.paymentStatus, paid.web.paidDay]).toEqual(['paid', open.web.paidDay]);
    const off = websiteOrder({ ...o, status: 'cancelled', inventoryRestockedAt: 'x' }, { orderId, links });
    expect([off.web.paymentStatus, off.net]).toEqual(['cancelled', { inv1: 0, inv2: 0 }]);
  });
});
