// Reads and writes in the inventory app's Firestore (project lyricalmyrical-37c46) — docs/INVENTORY_LINK.md.
//
// The website's Functions reach it through a second Admin SDK app using their own service account.
// The owner grants that account "Cloud Datastore User" on the inventory project once; until then every
// call fails with PERMISSION_DENIED, which the admin panel reports as "not connected yet".
// The Admin SDK bypasses the inventory app's rules, so this file is the only code that may touch that
// database, and it touches only the link's own documents (plus a read of the book list, reduced to
// safe fields by projectInventoryCatalog, and the website's own cards on the agent's desk: inventoryDesk.js).
const admin = require("./adminSdk")(require("firebase-admin"));
const { getFirestore } = require("firebase-admin/firestore");
const { projectInventoryCatalog } = require("./inventoryLink");
const { createDesk } = require("./inventoryDesk");

const INVENTORY_PROJECT = "lyricalmyrical-37c46";
const APP_NAME = "inventory";
const LINK_VERSION = "website-link-1";

let cachedDb = null;
function inventoryApp() {
  try { return admin.app(APP_NAME); } catch { return admin.initializeApp({ projectId: INVENTORY_PROJECT }, APP_NAME); }
}
function inventoryDb() {
  if (cachedDb) return cachedDb;
  cachedDb = getFirestore(inventoryApp());
  return cachedDb;
}

/** Checks a stockroom sign-in (an ID token from the inventory project); throws when it isn't valid. */
function verifyStockroomToken(idToken) {
  return admin.auth(inventoryApp()).verifyIdToken(idToken);
}

/** The address the owner grants access to (the Functions' runtime service account), or "" when unknown. */
async function serviceAccountEmail() {
  if (process.env.FUNCTIONS_EMULATOR === "true") return "";
  try {
    const res = await fetch("http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/email", {
      headers: { "Metadata-Flavor": "Google" }, signal: AbortSignal.timeout(2000),
    });
    return res.ok ? (await res.text()).trim().slice(0, 200) : "";
  } catch {
    return "";
  }
}

/** "not-granted" when the inventory project refuses this service account, else a short reason. */
function connectionProblem(err) {
  const code = err && (err.code === 7 || err.code === "permission-denied" || /PERMISSION_DENIED|Missing or insufficient permissions/i.test(String(err.message)));
  if (code) return "not-granted";
  if (/has not been used|is disabled/i.test(String(err && err.message))) return "api-disabled";
  return "unreachable";
}

/** A read and the website's heartbeat write. Returns { ok, serviceAccount, problem?, error? }. */
async function checkConnection({ now = new Date() } = {}) {
  const serviceAccount = await serviceAccountEmail();
  try {
    const ref = inventoryDb().collection("websiteLink").doc("website");
    await ref.get();
    await ref.set({ at: now.toISOString(), serviceAccount, version: LINK_VERSION }, { merge: true });
    return { ok: true, serviceAccount };
  } catch (err) {
    return { ok: false, serviceAccount, problem: connectionProblem(err), error: String(err && err.message || err).slice(0, 300) };
  }
}

/**
 * Tell the inventory app that older website orders are about to arrive (the start day moved earlier).
 * Informational: the app brings website orders in by itself, linking sales already typed in by hand.
 */
async function markPastOrders({ from, at }) {
  await inventoryDb().collection("websiteLink").doc("website").set({ pastFrom: from, pastFromAt: at }, { merge: true });
}

async function heartbeat({ now = new Date(), serviceAccount = "" } = {}) {
  await inventoryDb().collection("websiteLink").doc("website").set({ at: now.toISOString(), ...(serviceAccount ? { serviceAccount } : {}), version: LINK_VERSION }, { merge: true });
}

/**
 * Put the website's view of one order in the inbox. Never goes backwards: a push built from an older
 * snapshot of the order than the one already there is refused, and the same content is not rewritten.
 * Only the website's fields are written (web, pending); the app's `imported`/`app` are left alone.
 * Returns "written" | "same" | "older".
 */
async function writeWebsiteOrder(orderId, web) {
  const db = inventoryDb();
  const ref = db.collection("websiteOrders").doc(orderId);
  return db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    const current = snap.exists ? snap.data().web : null;
    if (current && current.hash === web.hash) return "same";
    if (current && current.sourceUpdatedAt && web.sourceUpdatedAt && String(current.sourceUpdatedAt) > String(web.sourceUpdatedAt)) return "older";
    // pendingSince: when this order started waiting for the app (kept while it still waits).
    const waiting = snap.exists && snap.data().pending === true && snap.data().pendingSince;
    tx.set(ref, { web, pending: true, pendingSince: waiting || new Date().toISOString() }, { mergeFields: ["web", "pending", "pendingSince"] });
    return "written";
  });
}

/** Labels the app bought for website orders and hasn't heard back about. */
async function waitingShipments(max = 50) {
  const snap = await inventoryDb().collection("websiteOrders").where("app.shipmentWaiting", "==", true).limit(max).get();
  return snap.docs.map(doc => ({ id: doc.id, shipment: doc.data().app?.shipment || null }));
}

/**
 * The website's answer to one app shipment. Written only if the app hasn't replaced that shipment
 * since; clears app.shipmentWaiting and wakes the app (pending) in the same transaction.
 */
async function replyShipment(orderId, hash, { result, reason = "", now = new Date() }) {
  const db = inventoryDb();
  const ref = db.collection("websiteOrders").doc(orderId);
  return db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.data().app?.shipment?.hash !== hash) return false;
    tx.update(ref, {
      shipmentReply: { hash, result, reason: String(reason || "").slice(0, 500), at: now.toISOString() },
      pending: true,
      ...(snap.data().pending === true && snap.data().pendingSince ? {} : { pendingSince: now.toISOString() }),
      "app.shipmentWaiting": false,
    });
    return true;
  });
}

/** websiteStockFeed docs by inventory book id (missing books are absent). */
async function readFeeds(ids) {
  const unique = [...new Set(ids || [])].filter(Boolean);
  if (!unique.length) return {};
  const db = inventoryDb();
  const out = {};
  for (let i = 0; i < unique.length; i += 100) {
    const snaps = await db.getAll(...unique.slice(i, i + 100).map(id => db.collection("websiteStockFeed").doc(id)));
    snaps.forEach(snap => { if (snap.exists) out[snap.id] = snap.data(); });
  }
  return out;
}

/** The inventory app's books (safe fields only) with their latest published count. */
async function readCatalog() {
  const db = inventoryDb();
  const [catalogSnap, feedSnap] = await Promise.all([
    db.collection("settings").doc("catalog").get(),
    db.collection("websiteStockFeed").limit(1000).get(),
  ]);
  const feeds = {};
  feedSnap.docs.forEach(doc => { feeds[doc.id] = doc.data(); });
  const books = catalogSnap.exists ? projectInventoryCatalog(catalogSnap.data()) : [];
  const seen = new Set(books.map(book => book.id));
  // A book the catalog read couldn't see (e.g. still on the old storage) but which has published a count.
  for (const [id, feed] of Object.entries(feeds)) {
    if (!seen.has(id)) books.push({ id, title: String(feed.title || id).slice(0, 200), author: "", isbn: "", currency: "", maxPrint: null, price: null, unitCost: null });
  }
  return books.map(book => {
    const feed = feeds[book.id];
    return { ...book, onHand: feed && Number.isFinite(Number(feed.onHand)) ? Number(feed.onHand) : null, feedAt: feed?.at || null };
  });
}

/**
 * One inventory book's saved records for the Assistant's look-ups (functions/assistantInventory.js reduces them to
 * numbers). Read only: `parts` are record names ("hist", "ledger", "stores"); a record too big for one document is kept
 * in pieces (`hist@1`…), which come back as their own rows. [{ id, fields }]
 */
async function readBookRecords(bookId, parts) {
  const col = inventoryDb().collection("books").doc(bookId).collection("data");
  const heads = await inventoryDb().getAll(...parts.map(part => col.doc(part)));
  const rows = heads.filter(snap => snap.exists).map(snap => ({ id: snap.id, fields: snap.data() }));
  const pieces = rows.flatMap(({ id, fields }) => Array.from({ length: Math.min(200, Math.max(0, Math.floor(Number(fields.chunks) || 0))) }, (_, i) => col.doc(`${id}@${i + 1}`)));
  const more = pieces.length ? await inventoryDb().getAll(...pieces) : [];
  return [...rows, ...more.filter(snap => snap.exists).map(snap => ({ id: snap.id, fields: snap.data() }))];
}

/** How many website orders (new sales, refunds, shipping updates) wait for the app, and since when. */
async function pendingSummary() {
  const snap = await inventoryDb().collection("websiteOrders").where("pending", "==", true).select("web.paidAt", "web.test", "pendingSince").limit(500).get();
  let oldest = null;
  let count = 0;
  snap.docs.forEach(doc => {
    const web = doc.get("web") || {};
    if (web.test) return;
    count += 1;
    const since = doc.get("pendingSince") || web.paidAt;
    if (since && (!oldest || since < oldest)) oldest = since;
  });
  return { count, oldestSince: oldest, capped: snap.size >= 500 };
}

/** Refunded website orders the app hasn't recorded yet: [{ orderId, since }]. */
async function refundsWaiting() {
  const snap = await inventoryDb().collection("websiteOrders").where("pending", "==", true).select("web.refundState", "web.test", "pendingSince").limit(500).get();
  return snap.docs.filter(doc => { const web = doc.get("web") || {}; return !web.test && ["partial", "full"].includes(web.refundState); })
    .map(doc => ({ orderId: doc.id, since: doc.get("pendingSince") || "" }));
}

/**
 * The website's side of the shared to-do list and its answers to the app's "Add to the app" requests
 * (`websiteLink/website.todo` / `.linkReplies`). Both fields are replaced whole, leaving the heartbeat alone.
 */
async function writeWebsiteSide({ todo, linkReplies }) {
  await inventoryDb().collection("websiteLink").doc("website").set({ todo, linkReplies }, { mergeFields: ["todo", "linkReplies"] });
}

/** Printed website books the app doesn't have yet (`websiteLink/catalog`), replaced whole. */
async function writeShopCatalog({ books, linked = [], at }) {
  await inventoryDb().collection("websiteLink").doc("catalog").set({ v: 1, at, books, linked });
}

async function readAppHeartbeat() {
  const snap = await inventoryDb().collection("websiteLink").doc("app").get();
  return snap.exists ? snap.data() : null;
}

/**
 * Settings › Cloud costs in the stockroom (functions/cloudCosts.js): the one summary document, which the app only
 * reads (websiteLink/cloudCosts: the existing websiteLink rule lets only the publisher read it, and the app writes
 * only websiteLink/app).
 */
async function writeCloudCosts(summary, { merge = true } = {}) {
  await inventoryDb().collection("websiteLink").doc("cloudCosts").set(summary, { merge });
}

module.exports = {
  INVENTORY_PROJECT, inventoryDb, verifyStockroomToken, serviceAccountEmail, connectionProblem, checkConnection, heartbeat, markPastOrders,
  writeWebsiteOrder, waitingShipments, replyShipment, readFeeds, readCatalog, readBookRecords, ...createDesk(inventoryDb), pendingSummary, refundsWaiting, readAppHeartbeat,
  writeWebsiteSide, writeShopCatalog, writeCloudCosts,
};
