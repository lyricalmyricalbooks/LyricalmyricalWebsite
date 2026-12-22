// The inventory app's agent desk: agentDesks/{uid}/records/{id} = { id, revision, payload } (lyrical-inventory
// src/agent/journal.js; payload is JSON). The website only adds its own "website-…" cards, takes one back while it is
// unanswered, and reads what became of them. Reached only through inventoryLinkStore.js. docs/INVENTORY_LINK.md ›
// Requests between the Assistants.
"use strict";

/** `database()` = the inventory app's Firestore. */
function createDesk(database) {
  const deskRecords = uid => database().collection("agentDesks").doc(uid).collection("records");
  const WEBSITE_CARD = /^website-[A-Za-z0-9_-]{1,128}$/;
  const deskPayload = snap => { try { return snap.exists ? JSON.parse(snap.data().payload) : null; } catch { return null; } };

  /** The agent keeps something here, so a card left here will be seen. */
  const deskInUse = async uid => !(await deskRecords(uid).limit(1).get()).empty;

  /** Leaves one card. The same card a second time changes nothing. */
  async function leaveDeskRequest(uid, card) {
    if (!WEBSITE_CARD.test(card.id)) throw new Error("not a website card");
    const ref = deskRecords(uid).doc(card.id);
    return database().runTransaction(async tx => {
      if ((await tx.get(ref)).exists) return "same";
      tx.set(ref, { id: card.id, revision: 1, payload: JSON.stringify(card) });
      return "left";
    });
  }

  /** True when it was still unanswered and is now taken back (the revision lets the app's devices notice). */
  async function withdrawDeskRequest(uid, id) {
    if (!WEBSITE_CARD.test(id)) return false;
    const ref = deskRecords(uid).doc(id);
    return database().runTransaction(async tx => {
      const snap = await tx.get(ref);
      const card = deskPayload(snap);
      if (card?.status === "withdrawn") return true;
      if (!card || !["open", "postponed"].includes(card.status)) return false;
      tx.set(ref, { id, revision: snap.data().revision + 1, payload: JSON.stringify({ ...card, status: "withdrawn", updated: Date.now() }) });
      return true;
    });
  }

  /** { id: { row, batch, receipt } }: each card, the change it became there, and what saving that change did. */
  async function readDeskRequests(uid, ids) {
    const wanted = ids.filter(id => WEBSITE_CARD.test(id)).slice(0, 50);
    const read = async names => (names.length ? (await database().getAll(...names.map(id => deskRecords(uid).doc(id)))).map(deskPayload) : []);
    const rows = await read(wanted);
    const batchIds = [...new Set(rows.map(row => String(row?.batchId || "")).filter(id => /^[A-Za-z0-9-]{1,128}$/.test(id)))];
    const [batches, receipts] = await Promise.all([read(batchIds.map(id => `batch-${id}`)), read(batchIds.map(id => `execution-${id}`))]);
    return Object.fromEntries(wanted.map((id, i) => {
      const at = batchIds.indexOf(String(rows[i]?.batchId || ""));
      return [id, { row: rows[i], batch: batches[at] || null, receipt: receipts[at] || null }];
    }));
  }

  return { deskInUse, leaveDeskRequest, withdrawDeskRequest, readDeskRequests };
}

module.exports = { createDesk };
