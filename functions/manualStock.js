// Stock for an order paid outside Stripe and PayPal (e-Transfer, cash, a cheque), moved when the owner marks it paid
// or refunded (onOrderUpdated). Each move is stamped on the order in the same transaction and checked there, so an
// event delivered twice moves the copies once.
//
// The money is already in, often days after the order was placed, so a shortage never stops the count: the copies there
// are get taken and the order is flagged oversold for the owner, exactly like a card payment (settlePayment.js).
const { readBooks, writeStock } = require("./inventory");
const { releaseStock } = require("./stockHolds");

const isManual = order => !!order.paymentMethod && order.paymentMethod !== "Stripe" && order.paymentMethod !== "PayPal";

async function takeManualStock(db, orderId, order) {
  if (!isManual(order) || order.inventoryDecrementedAt != null) return false;
  const items = order.items || [];
  const ref = db.collection("orders").doc(orderId);
  const taken = await db.runTransaction(async transaction => {
    const snap = await transaction.get(ref);
    if (!snap.exists || snap.data().inventoryDecrementedAt != null) return false;
    const books = await readBooks(transaction, db, items);
    const now = new Date().toISOString();
    const oversold = writeStock(transaction, db, items, books, -1, now);
    transaction.update(ref, { inventoryDecrementedAt: now, ...(oversold ? { oversold: true } : {}) });
    return true;
  });
  // The copies are gone for real now: a hold left from checkout would count them a second time.
  if (taken) await releaseStock(db, orderId, items);
  return taken;
}

async function restockManualOrder(db, orderId, order) {
  // applyOrderRefund already handled stock (or the admin's "don't restock" choice) when it set refund.provider.
  if (!isManual(order) || order.refund?.provider || order.refundRequest?.restock === false
    || order.restockOnRefund === false || order.inventoryRestockedAt != null) return false;
  const items = order.items || [];
  const ref = db.collection("orders").doc(orderId);
  return db.runTransaction(async transaction => {
    const snap = await transaction.get(ref);
    if (!snap.exists || snap.data().inventoryRestockedAt != null) return false;
    const books = await readBooks(transaction, db, items);
    const now = new Date().toISOString();
    writeStock(transaction, db, items, books, 1, now);
    transaction.update(ref, { inventoryRestockedAt: now });
    return true;
  });
}

module.exports = { takeManualStock, restockManualOrder };
