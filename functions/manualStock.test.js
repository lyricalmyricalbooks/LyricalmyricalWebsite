import { describe, test, expect } from "vitest";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { takeManualStock, restockManualOrder } = require("./manualStock");
const { reserveStock } = require("./stockHolds");

function fakeDb(docs) {
  const ref = path => ({ path, get: async () => ({ exists: path in docs, data: () => docs[path] }) });
  const tx = {
    get: async r => r.get(),
    set: (r, data) => { docs[r.path] = data; },
    update: (r, data) => { docs[r.path] = { ...docs[r.path], ...data }; },
  };
  return { docs, collection: col => ({ doc: id => ref(`${col}/${id}`) }), runTransaction: fn => fn(tx) };
}
const order = (extra = {}) => ({ paymentMethod: "e-Transfer", paymentStatus: "paid", customer: { email: "ada@example.com" }, items: [{ id: "b1", quantity: 2 }], ...extra });
const book = stockLevel => ({ title: "Zine", trackInventory: true, stockLevel });

describe("an order paid by e-Transfer or cash", () => {
  test("takes its copies and gives up its checkout hold", async () => {
    const db = fakeDb({ "books/b1": book(5), "orders/o1": order() });
    await reserveStock(db, "o1", order().items, Date.now());
    expect(await takeManualStock(db, "o1", order())).toBe(true);
    expect(db.docs["books/b1"].stockLevel).toBe(3);
    expect(db.docs["orders/o1"].oversold).toBeUndefined();
    expect(db.docs["stock-holds/b1"].holds).toEqual({});
  });

  test("still counts, and is flagged, when fewer copies are left than were bought", async () => {
    const db = fakeDb({ "books/b1": book(1), "orders/o1": order() });
    await takeManualStock(db, "o1", order());
    expect(db.docs["books/b1"].stockLevel).toBe(0);
    expect(db.docs["orders/o1"]).toMatchObject({ oversold: true, inventoryDecrementedAt: expect.any(String) });
  });

  test("still counts while another shopper is checking out with the last copies", async () => {
    const db = fakeDb({ "books/b1": book(2), "orders/o1": order() });
    await reserveStock(db, "other", [{ id: "b1", quantity: 2 }], Date.now(), "someone-else");
    await takeManualStock(db, "o1", order());
    expect(db.docs["books/b1"].stockLevel).toBe(0);
    expect(Object.keys(db.docs["stock-holds/b1"].holds)).toEqual(["other"]);
  });

  test("the same news delivered twice moves the copies once", async () => {
    const db = fakeDb({ "books/b1": book(5), "orders/o1": order() });
    await takeManualStock(db, "o1", order());
    expect(await takeManualStock(db, "o1", order())).toBe(false);
    expect(db.docs["books/b1"].stockLevel).toBe(3);
    await restockManualOrder(db, "o1", order());
    expect(await restockManualOrder(db, "o1", order())).toBe(false);
    expect(db.docs["books/b1"].stockLevel).toBe(5);
  });

  test("a card order, a handled refund and \"don't restock\" are left alone", async () => {
    const db = fakeDb({ "books/b1": book(5), "orders/o1": order() });
    expect(await takeManualStock(db, "o1", order({ paymentMethod: "Stripe" }))).toBe(false);
    for (const extra of [{ refund: { provider: "manual" } }, { restockOnRefund: false }, { refundRequest: { restock: false } }]) {
      expect(await restockManualOrder(db, "o1", order(extra))).toBe(false);
    }
    expect(db.docs["books/b1"].stockLevel).toBe(5);
  });
});
