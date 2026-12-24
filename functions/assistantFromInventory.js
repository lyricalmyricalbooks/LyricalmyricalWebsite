// The inventory app's agent asking the website (docs/INVENTORY_LINK.md › Requests between the Assistants). It arrives on
// `stockroomClaude` as op "website", with the owner's stockroom sign-in already checked. It can look up the same facts as
// the website's Assistant, and prepare the same website changes; those wait in the website's "Needs your yes".
//   { op: "website" }                         { on, off, inventoryOff }: off = the owner switched the website's AI off
//   { op: "website", switch: { site?, inventory? } }  the same: the owner's two switches in the inventory app. `site` is the
//                                             website's own; `inventory` stops Claude being asked for that app (stockroomClaude.js)
//   { op: "website", look: <tool>, input }    { answer }
//   { op: "website", change: <tool>, input }  { ready, lines }
//   { op: "website", ask: "words", mayPrepare }  { answer: { said, ready } }: anything else about the website, handed to its own
//                                             Assistant (the one line here that asks an AI, on the website's meter)
//   { op: "website", job: { job, … } }        { plan, changes, there }: a bigger job (assistantJobs.js). The website's parts wait
//                                             here; `there` = the parts for the inventory app's own Approvals
//   { op: "website", parts: [ids] }           { changes }: what became of a job's parts here
//   { op: "website", note: true | 2 }         { note, rules, goals }: the same morning note (assistantNote.js); 2 = with open jobs and trouble
//   { op: "website", goal: { id, step, done } | { id, stop } }   { goals }: a tick on an open job (assistantGoals.js)
//   { op: "website", hush: { key, title, quiet } }  { hushed }: stop mentioning something that looks wrong (assistantTrouble.js)
//   { op: "website", addRule: "…" } / { dropRule: id }  { rules }: one list of rules for both apps
//   { op: "website", keep: { key, … } }       { id }: what was asked there, for the one record of both (assistantRecord.js)
//   { op: "website", record: { words, kind, before } }  { entries, more, changes }
// Apart from `ask`, nothing here costs more than the inventory app's own question.
const { createReads } = require("./assistantReads");
const { createAssistantActions, Refused, linesForAi } = require("./assistantActions");
const { lookUpsOf, ACTION_OF, requestOf } = require("./assistantAsk");
const { createRecord } = require("./assistantRecord");
const { onFor, aiOff, readOwnFrom, switchSite, answerGoal, handleAssistant, refuse } = require("./assistantHandler");
const { morningNote } = require("./assistantNote");
const { rulesOf, addRule, dropRule } = require("./assistantRules");
const { createGoals } = require("./assistantGoals");
const { hush } = require("./assistantTrouble");

const { createJobs, planJob, WITH_BUTTONS } = require("./assistantJobs");

const OFF = "The website's Assistant is switched off, so the link between the two is off too. Switch it on in the website: Overview, then Assistant.";
const MAX_WAITING = 20;
const MAX_PARTS = 40;
const DESK = ["parts", "note", "addRule", "dropRule", "goal", "hush", "keep", "record"];
const LOOKS = ["website_books", "website_sales", "book_words", "discount_codes", "open_jobs", "book_details", "website_orders", "collections", "reviews", "pages", "page_words"];
/** Sums over that app's own records, worked out here so both apps give the same answer. */
const SUMS = ["stock_ahead", "reprint_sums", "money_coming", "odd_things"];

/** The pages both apps share: the owner's own clicks in the inventory app, never its AI (which only has look and change). */
async function shared(op, body, { db, deleted, store, now }) {
  if (op === "parts") {
    const ids = (Array.isArray(body.parts) ? body.parts : []).slice(0, MAX_PARTS).map(String);
    return { changes: await createAssistantActions({ db, deleted, now }).many(ids) };
  }
  if (op === "addRule") return { rules: await addRule({ db, now }, body.addRule) };
  if (op === "goal") return { goals: await answerGoal({ db, now }, body.goal) };
  if (op === "hush") return { hushed: await hush({ db, now }, body.hush || {}, body.hush?.quiet !== false) };
  if (op === "dropRule") return { rules: await dropRule({ db }, String(body.dropRule || "")) };
  const record = createRecord({ db, now });
  if (op === "keep") return { id: await record.keepFromInventory(body.keep) };
  if (op === "record") {
    const { words, kind, before } = body.record || {};
    const { entries, more } = await record.list({ words, kind, before });
    return { entries, more, changes: await createAssistantActions({ db, deleted, now }).many(entries.flatMap((e) => e.changeIds)) };
  }
  const snap = await db.collection("adminSecrets").doc("assistant").get();
  const own = snap.exists ? snap.data() || {} : {};
  const note = await morningNote({ db, store, now }, own);
  // An inventory app from before these existed has no button for them: it asks for them with `note: 2`.
  if (body.note !== 2) note.items = note.items.filter((i) => !/^(?:goal|trouble|week)/.test(i.id));
  const goals = await createGoals({ db, now, refuse }).list();
  // What ends in a button of the website's own opens there.
  const launches = goals.filter((g) => g.kind === "launch").map((g) => `goal-${g.id}`);
  note.items = note.items.map((i) => (WITH_BUTTONS.includes(i.action?.job?.job) || (launches.includes(i.id) && i.action?.ask) ? { ...i, action: { label: "Open the website", short: "Open", tab: i.id === "orders" ? "orders" : "assistant" } } : i));
  return { note, rules: rulesOf(own), goals };
}

/** A job asked for over there: planned here, so both apps count the same way. Its inventory parts go back to be prepared there. */
async function planFor(job, { db, deleted, store, by, now }) {
  if (WITH_BUTTONS.includes(job.job)) return { status: 409, body: { error: "Ask for that in the website's own Assistant: its buttons are there.", refused: true } };
  const actions = createAssistantActions({ db, deleted, now, requests: { books: () => store.readCatalog() } });
  const snap = await db.collection("adminSecrets").doc("assistant").get();
  const there = [];
  const propose = async (request, about) => {
    if (request.action !== "inventory.request") return actions.propose(request, by, { askedBy: "inventory", job: about });
    const part = await actions.outline(request);
    there.push(part);
    return { id: "" };
  };
  try {
    const { plan, changes } = await planJob(job, { jobs: createJobs({ db, store, now, own: snap.exists ? snap.data() || {} : {} }), propose, replace: (key) => actions.replaceJob(key) });
    const here = changes.filter((c) => c.id);
    return { status: 200, body: { plan: { ...plan, changeIds: here.map((c) => c.id) }, changes: here, there } };
  } catch (err) {
    if (err instanceof Refused) return { status: 409, body: { error: err.message, refused: true } };
    throw err;
  }
}

/** The website's own Assistant takes it from here: it knows every part of the website and has practised on it. */
async function passOn(body, deps) {
  const actions = createAssistantActions({ db: deps.db, deleted: deps.deleted, now: deps.now });
  const mayPrepare = body.mayPrepare === true;
  if (mayPrepare && await tooMany(actions)) return { status: 409, body: { error: ENOUGH } };
  const { status, body: out } = await handleAssistant({ op: "ask", words: String(body.ask) }, { ...deps, passedOn: { mayPrepare } });
  if (status !== 200) return { status, body: out };
  return { status, body: { answer: {
    said: out.say,
    ...(out.changes.length ? { ready: out.changes.map((c) => ({ change: c.summary, lines: linesForAi(c) })), waitingFor: WAITS } : {}),
  } } };
}
const ENOUGH = "There are enough requests waiting on the website. Answer those first.";
const WAITS = "the owner's yes on the website: Overview, then Assistant";
const tooMany = async (actions) => (await actions.list()).filter((c) => c.status === "proposed" && c.askedBy === "inventory").length >= MAX_WAITING;

const switches = (own) => ({ on: onFor(own), off: aiOff(own), inventoryOff: own.inventoryOff === true });
/** The owner's own press on a switch over there, never its AI's: no tool of that app sends this. */
async function turn(wanted, { db, by, now }) {
  const { site, inventory } = wanted && typeof wanted === "object" ? wanted : {};
  if ([site, inventory].some((v) => v !== undefined && typeof v !== "boolean") || (site === undefined && inventory === undefined)) return { status: 400, body: { error: "Choose on or off." } };
  if (inventory !== undefined) await db.collection("adminSecrets").doc("assistant").set({ inventoryOff: !inventory }, { merge: true });
  if (site !== undefined) {
    const { status, body } = await switchSite(site, { db, by, now });
    if (status !== 200) return { status, body: { ...body, refused: true } };
  }
  return { status: 200, body: switches(await readOwnFrom(db)) };
}

async function handleFromInventory(body, { db, deleted, store = require("./inventoryLinkStore"), by = "", now = () => new Date(), usage, allow, callAi }) {
  const own = await readOwnFrom(db), on = onFor(own);
  if (body?.switch !== undefined) return turn(body.switch, { db, by, now });
  const look = String(body?.look || ""), change = String(body?.change || "");
  const job = body?.job && typeof body.job === "object" ? body.job : null;
  const desk = DESK.find((op) => body?.[op] !== undefined);
  if (!look && !change && !desk && !job && !body?.ask) return { status: 200, body: switches(own) };
  if (!on) return { status: 409, body: { error: OFF, off: true } };
  if (desk) {
    try { return { status: 200, body: await shared(desk, body, { db, deleted, store, now }) }; } catch (err) {
      if (err instanceof Refused) return { status: 409, body: { error: err.message, refused: true } };
      throw err;
    }
  }
  if (body.ask) return passOn(body, { db, deleted, store, by, now, usage, allow, ...(callAi ? { callAi } : {}) });
  if (job) return planFor(job, { db, deleted, store, by, now });
  const input = body.input && typeof body.input === "object" && !Array.isArray(body.input) ? body.input : {};
  if (look) {
    if (![...LOOKS, ...SUMS].includes(look)) return { status: 400, body: { error: "The website can't look that up." } };
    // No `store` for the rest: the inventory app reads its own records itself.
    const reads = createReads({ db, store: SUMS.includes(look) ? store : {}, now });
    return { status: 200, body: { answer: look === "website_books" ? await reads.books() : await lookUpsOf(reads)[look](input) } };
  }
  // The website's own requests to the inventory app aren't on this list, so the two can't pass one back and forth.
  if (!Object.hasOwn(ACTION_OF, change) || change === "ask_inventory") return { status: 400, body: { error: "The website can't make that change." } };
  const actions = createAssistantActions({ db, deleted, now });
  try {
    if (await tooMany(actions)) return { status: 409, body: { error: ENOUGH } };
    const made = await actions.propose(requestOf(change, input), by, { askedBy: "inventory" });
    await createRecord({ db, now }).keep({ kind: "request", from: "inventory", words: made.summary, say: "The inventory app asked for this. It waits for your yes.", changeIds: [made.id] });
    return { status: 200, body: { ready: made.summary, waitingFor: WAITS, lines: linesForAi(made) } };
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
