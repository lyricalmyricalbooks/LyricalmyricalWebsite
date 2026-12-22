// The inventory app's agent asking the website (docs/INVENTORY_LINK.md › Requests between the Assistants). It arrives on
// `stockroomClaude` as op "website", with the owner's stockroom sign-in already checked. It can look up the same facts as
// the website's Assistant, and prepare the same website changes; those wait in the website's "Needs your yes".
//   { op: "website" }                         { on }
//   { op: "website", look: <tool>, input }    { answer }
//   { op: "website", change: <tool>, input }  { ready, lines }
// Nothing here asks Claude, so it costs nothing beyond the inventory app's own question.
const { createReads } = require("./assistantReads");
const { createAssistantActions, Refused } = require("./assistantActions");
const { lookUpsOf, ACTION_OF } = require("./assistantAsk");
const { assistantOn } = require("./assistantHandler");

const OFF = "The website's Assistant is switched off, so the link between the two is off too. Switch it on in the website: Overview, then Assistant.";
const MAX_WAITING = 20;
const LOOKS = ["website_books", "website_sales", "book_words", "discount_codes"];

async function handleFromInventory(body, { db, deleted, readSecret, by = "", now = () => new Date() }) {
  const on = await assistantOn(db, readSecret);
  const look = String(body?.look || ""), change = String(body?.change || "");
  if (!look && !change) return { status: 200, body: { on } };
  if (!on) return { status: 409, body: { error: OFF, off: true } };
  const input = body.input && typeof body.input === "object" && !Array.isArray(body.input) ? body.input : {};
  if (look) {
    if (!LOOKS.includes(look)) return { status: 400, body: { error: "The website can't look that up." } };
    // No `store`: the inventory app reads its own records itself.
    const reads = createReads({ db, store: {}, now });
    return { status: 200, body: { answer: look === "website_books" ? await reads.books() : await lookUpsOf(reads)[look](input) } };
  }
  // The website's own requests to the inventory app aren't on this list, so the two can't pass one back and forth.
  if (!Object.hasOwn(ACTION_OF, change) || change === "ask_inventory") return { status: 400, body: { error: "The website can't make that change." } };
  const actions = createAssistantActions({ db, deleted, now });
  try {
    const waiting = (await actions.list()).filter((c) => c.status === "proposed" && c.askedBy === "inventory");
    if (waiting.length >= MAX_WAITING) return { status: 409, body: { error: "There are enough requests waiting on the website. Answer those first." } };
    const made = await actions.propose({ ...input, action: ACTION_OF[change] }, by, { askedBy: "inventory" });
    return { status: 200, body: { ready: made.summary, waitingFor: "the owner's yes on the website: Overview, then Assistant", lines: made.changes.slice(0, 40).map(({ product, label, from, to }) => ({ book: product, label, from, to })) } };
  } catch (err) {
    if (err instanceof Refused) return { status: 409, body: { error: err.message, refused: true } };
    throw err;
  }
}

/** The owner's stockroom sign-in id, so the website knows whose Approvals to leave a request in. */
async function rememberInventoryOwner(db, uid) {
  const ref = db.collection("adminSecrets").doc("assistant");
  const snap = await ref.get();
  if ((snap.exists ? snap.data()?.inventoryUid : "") !== uid) await ref.set({ inventoryUid: uid }, { merge: true });
}

module.exports = { handleFromInventory, rememberInventoryOwner, LOOKS };
