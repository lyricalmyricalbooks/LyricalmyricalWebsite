// Order slip email look (Settings › Notifications › Email branding › Email look): a second look the owner
// can switch to. The classic look stays the default and stays as it was.
import { describe, expect, test } from 'vitest';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { createRequire } from 'module';
import { fileURLToPath } from 'node:url';

const realRequire = createRequire(import.meta.url);
const dir = path.dirname(fileURLToPath(import.meta.url));
const source = fs.readFileSync(path.join(dir, 'index.js'), 'utf8');
const theme = realRequire('./emailTheme.js');
const { orderSlip, sampleSlip, slipDate } = realRequire('./emailSlip.js');

function harness(notifications = {}) {
  const sent = [];
  const docs = { settings: { website: { payments: {} }, notifications } };
  const db = {
    collection(name) {
      return {
        doc: (id) => ({ async get() { const data = docs[name]?.[id]; return { exists: !!data, data: () => data }; }, async set() {}, async update() {} }),
        add: async () => {},
        where: () => ({ limit: () => ({ get: async () => ({ empty: true, docs: [] }) }) }),
      };
    },
    async runTransaction(fn) { return fn({ get: async () => ({ exists: false, data: () => ({}) }), update() {}, set() {} }); },
  };
  const admin = { initializeApp() {}, firestore: Object.assign(() => db, { FieldValue: { increment: (n) => n } }) };
  const wrap = (...args) => args.at(-1);
  const mockRequire = (name) => {
    if (name === 'firebase-admin') return admin;
    if (name === 'stripe') return class {};
    if (name === 'resend') return { Resend: class {} };
    if (name.startsWith('firebase-functions/v2/')) return new Proxy({}, { get: () => wrap });
    if (name === 'firebase-functions/params') return { defineSecret: () => ({ value: () => 'fake' }) };
    return realRequire(name);
  };
  const module = { exports: {} };
  vm.runInNewContext(`${source}
sendEmail = async (m) => { __sent.push(m); return { ok: true }; };
autoApproveShippingAddress = async () => {};
module.exports.__compile = (...a) => compileEmailTemplate(...a);
module.exports.__defaults = DEFAULT_NOTIFICATIONS;
module.exports.__wrap = (...a) => wrapEmail(...a);`, { module, exports: module.exports, require: mockRequire, process, Buffer, console, setTimeout, clearTimeout, URL, AbortController, Intl, __sent: sent, fetch: async () => { throw new Error('no network'); } }, { filename: 'index.js' });
  return { sent, exports: module.exports };
}

const order = (extra = {}) => ({
  orderId: 'LM-1', createdAt: '2026-12-01T15:00:00Z',
  customer: { name: 'Reader', email: 'reader@example.com', address: { street: '1 Main St', city: 'Toronto', state: 'ON', zip: 'M1M 1M1', country: 'CA' } },
  items: [{ id: 'b', title: 'Book <b>one</b>', variantName: 'Paperback', quantity: 2, price: 10, photoUrl: 'https://img.test/cover.png' }],
  subtotal: 20, shipping: 5, total: 25, currency: 'CAD', paymentMethod: 'Stripe', shippingMethod: 'Canada Post Expedited', ...extra,
});
const updated = (before, after) => ({ data: { before: { data: () => before }, after: { data: () => after } }, params: { orderId: 'o1' } });
const slipSettings = { brand: { emailStyle: 'slip' } };

describe('the classic look stays the default and unchanged', () => {
  test('without an Email look setting, emails use the classic shell', () => {
    const app = harness();
    expect(app.exports.__defaults.brand.emailStyle).toBe('classic');
    const { html } = app.exports.__compile('order_confirmation', app.exports.__defaults, { customer_name: 'R', order_id: 'A1' }, '', sampleSlip('order_confirmation'));
    expect(html).toContain('box-shadow:6px 6px 0 #100f0d');
    expect(html).not.toContain('sl-page');
    expect(html).not.toContain('Order slip');
  });

  test('a paid order in the classic look sends the same two emails as before', async () => {
    const app = harness();
    await app.exports.onOrderUpdated(updated(order({ paymentStatus: 'unpaid' }), order({ paymentStatus: 'paid' })));
    expect(app.sent.map((m) => m.to)).toEqual(['reader@example.com', 'lyricalmyricalbooks@gmail.com']);
    expect(app.sent[1].html).toContain('Payment Received');
  });
});

describe('Order slip look', () => {
  test('a paid order: the customer gets the slip, the shop gets its own slip alert', async () => {
    const app = harness(slipSettings);
    await app.exports.onOrderUpdated(updated(order({ paymentStatus: 'unpaid' }), order({ paymentStatus: 'paid' })));
    const [customer, shop] = app.sent;
    expect(customer.html).toContain('Thank you, Reader</h1>');
    expect(customer.html).toContain('Your order is in.');
    expect(customer.html).toContain('LM-1, 1 December 2026');
    expect(customer.html).toContain('We pack your books');
    // The button is white on black: risoize must not turn its label to ink.
    expect(customer.html).toMatch(/color:#fefefe;[^"]*">Track your order/);
    expect(customer.html).toContain('Book &lt;b&gt;one&lt;/b&gt;');
    expect(customer.html).toContain('src="https://img.test/cover.png"');
    expect(customer.html).toContain('Going to');
    expect(customer.html).toContain('Reader, 1 Main St, Toronto ON M1M 1M1');
    // Nothing quoted at checkout, so no promise about days; and no sign-off or older words.
    expect(customer.html).not.toContain('They arrive');
    expect(customer.html).not.toContain('Thanks,');
    expect(customer.html).toContain('CA$25.00');
    // The slip replaces the old order table and the separate delivery box.
    expect(customer.html).not.toContain('>Subtotal</td><td style="text-align:right;">');
    expect(customer.html).not.toContain('Expected delivery:');
    expect(shop.to).toBe('lyricalmyricalbooks@gmail.com');
    expect(shop.html).toContain('New order</h1>');
    expect(shop.html).toContain('Fulfil this order');
    expect(shop.html).toContain('Sent to you by your website.');
    expect(shop.html).not.toContain('Questions? Just reply');
  });

  test('a shipped order shows the tracking number in the slip, for the customer and the shop', async () => {
    const app = harness(slipSettings);
    const paid = order({ paymentStatus: 'paid', fulfillmentStatus: 'unfulfilled' });
    await app.exports.onOrderUpdated(updated(paid, { ...paid, fulfillmentStatus: 'shipped', status: 'shipped', trackingCarrier: 'Canada Post', trackingNumber: '7023 4410' }));
    const customer = app.sent.find((m) => m.to === 'reader@example.com');
    const shop = app.sent.find((m) => m.to === 'lyricalmyricalbooks@gmail.com');
    expect(shop.html).toContain('Canada Post tracking number');
    expect(shop.html).toContain('7023 4410');
    expect(customer.html).toContain('Canada Post, 7023 4410');
    expect(customer.html).toContain('On its way, Reader</h1>');
    expect(customer.html).toContain('Your books left us on ');
    expect(customer.html).not.toContain('CA$20.00'); // the shipped slip lists books, not prices
  });

  test('every customer email renders in the slip look with its headline, and the owner can rename it', () => {
    const app = harness();
    const settings = { ...app.exports.__defaults, brand: { emailStyle: 'slip' } };
    for (const id of Object.keys(app.exports.__defaults).filter((k) => !['brand'].includes(k))) {
      const { html } = app.exports.__compile(id, settings, { customer_name: 'R', order_id: 'A1', button_url: 'https://x.test/' }, '', sampleSlip(id));
      expect(html, id).toContain('sl-page');
      expect(html, id).toMatch(/<h1 [^>]*>[^<]+<\/h1>/);
    }
    const renamed = { ...settings, order_confirmation: { ...settings.order_confirmation, headline: 'Thanks {{customer_name}} <3' } };
    expect(app.exports.__compile('order_confirmation', renamed, { customer_name: 'Ann' }).html).toContain('>Thanks Ann &lt;3</h1>');
  });

  test('emails without a full document get the slip shell, with the owner footer only for the shop', () => {
    const app = harness();
    const toShop = app.exports.__wrap('<p>Weekly</p>', { emailStyle: 'slip' }, ['lyricalmyricalbooks@gmail.com']);
    const toReader = app.exports.__wrap('<p>Confirm</p>', { emailStyle: 'slip' }, ['reader@example.com']);
    expect(toShop).toContain('Sent to you by your website.');
    expect(toReader).toContain('Questions? Just reply to this email.');
    expect(app.exports.__wrap('<p>x</p>', {}, ['reader@example.com'])).not.toContain('sl-page');
  });
});

describe('slip pieces', () => {
  test('only https covers reach the email; every value is escaped', () => {
    const html = theme.slipBox({ lines: [{ title: '"x"', image: 'javascript:alert(1)' }, { title: 'y', image: 'https://ok.test/a.png' }], strip: ['<s>', ''] });
    expect(html).not.toContain('javascript:');
    expect(html).toContain('src="https://ok.test/a.png"');
    expect(html).toContain('&quot;x&quot;');
    expect(html).toContain('&lt;s&gt;');
  });

  test('dark theme draws the black slip', () => {
    const html = theme.slipLayout('<p>x</p>', { theme: 'dark', headline: 'Hi' });
    expect(html).toContain('background:#000000');
    expect(html).not.toContain('prefers-color-scheme');
  });

  test('the order slip lists lines, ledger and the charged total', () => {
    const slip = orderSlip(order({ tax: 1.3, discount: 2, appliedDiscount: { code: 'SPRING' } }), { status: ['Paid', ''] });
    expect(slip.box.lines[0]).toMatchObject({ title: 'Book <b>one</b>', sub: 'Paperback, 2 copies', price: 'CA$20.00' });
    expect(slip.box.ledger.map((l) => l[0])).toEqual(['Books', 'Shipping', 'Tax', 'Discount (SPRING)']);
    expect(slip.box.total).toEqual(['Total', 'CA$25.00']);
    expect(slip.facts[0]).toEqual(['Ship to', ['Reader', '1 Main St', 'Toronto ON M1M 1M1']]);
    expect(slipDate('2026-12-01T15:00:00Z')).toBe('1 December 2026');
  });
});

describe('the words of the receipt and "on its way"', () => {
  const app = harness();
  const { __defaults: defaults } = app.exports;

  test('older default words, saved or not, give way to the new ones; the owner\'s own words stay', () => {
    for (const id of ['order_confirmation', 'shipping_confirmation']) {
      const words = theme.slipWords(id, { ...defaults[id], body: `\n${defaults[id].body}`, signoff: 'Thanks,\nLyricalmyrical Books' });
      expect(words).toMatchObject({ body: theme.SLIP_WORDS[id].body, buttonText: theme.SLIP_WORDS[id].buttonText, signoff: '' });
      expect(words.subject).toBe(defaults[id].subject);
    }
    const own = { body: 'Hello {{customer_name}}!', buttonText: '', signoff: 'Giulia', packTitle: 'We wrap it' };
    expect(theme.slipWords('order_confirmation', own)).toMatchObject(own);
    expect(theme.slipWords('order_refunded', defaults.order_refunded)).toEqual(defaults.order_refunded);
  });

  test('a headline without a name closes up', () => {
    expect(theme.slipHeadline('Thank you, ')).toBe('Thank you');
    expect(theme.slipHeadline('Thank you, !')).toBe('Thank you!');
  });

  test('delivery days read as words, and pickup, drop-off and downloads get their own rows', () => {
    const w = theme.slipWords('order_confirmation', {});
    const titles = (about) => theme.slipSteps('order_confirmation', w, about).map((r) => r[0]);
    expect(theme.slipSteps('order_confirmation', w, { days: '3-7', address: 'A' })[1]).toEqual(['They arrive', ['Usually 3 to 7 business days after they ship.']]);
    expect(theme.slipSteps('order_confirmation', w, { days: '1' })[1][1][0]).toContain('1 business day after');
    expect(titles({ place: { method: 'pickup', name: 'The studio', lines: ['1 Main St'] }, address: 'A' })).toEqual(['We pack your books', 'The studio']);
    expect(titles({ place: { method: 'local_delivery', name: 'By bike', lines: [] }, address: 'A' })).toEqual(['We pack your books', 'By bike', 'Going to']);
    expect(titles({ digital: true, address: 'A' })).toEqual([]);
  });

  test('the classic look keeps the older words', () => {
    const { html } = app.exports.__compile('order_confirmation', defaults, { customer_name: 'Ann Lee', order_id: 'A1' });
    expect(html).toContain('Thank you for your purchase!');
  });
});
