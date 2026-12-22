// The Assistant's one door for the admin (exports.shopAssistant in index.js, which has already checked the owner's
// sign-in). Off until the owner switches it on: `adminSecrets/assistant` { on }. While it is off nothing is read, asked
// or changed; Undo still works, so switching it off never traps a change.
//
//   { op: "status" }                       the switch, this month's meter and the changes list
//   { op: "switch", on }                   on or off. On needs a passed self test for the AI in use
//   { op: "limit", dollars }               the month's limit in whole US dollars
//   { op: "ask", words, history }          an answer, and any prepared changes
//   { op: "draftReply", id, note }        a draft answer to one customer message (assistantReply.js); never sent from here
//   { op: "apply" | "undo" | "dismiss", id }
//   { op: "selfTest", index }              one of the made-up shop's questions (assistantTasks.js); never the real shop
//   { op: "selfTestReset" }                forgets this model's practice answers, to start again
const { DEEPSEEK_MODEL, isCap, callDeepseek, capError, meterOf } = require("./aiDeepseek");
const { createAssistantActions, Refused } = require("./assistantActions");
const { createRequests } = require("./assistantRequests");
const { createReads } = require("./assistantReads");
const { answer } = require("./assistantAsk");
const { draftReply } = require("./assistantReply");
const { runTask, testKey, testResult } = require("./assistantTasks");

const OFF = "The Assistant is switched off.";

/** The practice belongs to the AI in use: another model has to pass its own before the Assistant is on. */
const TEST = testKey(DEEPSEEK_MODEL);
const practiceOf = (own) => testResult(own.tests?.[TEST]);
const onFor = (own) => own.on === true && practiceOf(own).passed;
const readOwnFrom = async (db) => { const snap = await db.collection("adminSecrets").doc("assistant").get(); return snap.exists ? snap.data() || {} : {}; };
const assistantOn = async (db) => onFor(await readOwnFrom(db));

/** deps: { db, deleted, store, usage (deepseekUsageStore), allow, callAi, now, by } */
async function handleAssistant(body, deps) {
  const { db, deleted, store, usage, allow, callAi = callDeepseek, by = "", now = () => new Date() } = deps;
  const op = String(body?.op || "");
  const settingsRef = db.collection("adminSecrets").doc("assistant");
  const readOwn = () => readOwnFrom(db);
  const isOn = () => assistantOn(db);
  const actions = createAssistantActions({ db, deleted, now, requests: createRequests({ store, uid: async () => (await readOwn()).inventoryUid || "" }) });
  const meter = async () => { const [used, own] = await Promise.all([usage.read(), readOwn()]); return meterOf(used, own.capDollars, now().getTime()); };

  /** Stops at the owner's limit between rounds, not only at the start. */
  const callModel = async (request) => {
    if ((await meter()).rest) throw capError();
    return callAi({ body: request, onCost: usage.record });
  };

  try {
    if (op === "status") {
      const [own, changes, spent] = await Promise.all([readOwn(), actions.list(), meter()]);
      return { status: 200, body: { on: onFor(own), changes, meter: spent, test: practiceOf(own) } };
    }
    if (op === "switch") {
      if (typeof body.on !== "boolean") return { status: 400, body: { error: "Choose on or off." } };
      if (body.on && !practiceOf(await readOwn()).passed) {
        return { status: 409, body: { error: "Run the practice test first. The Assistant switches on once it passes.", needsTest: true } };
      }
      await settingsRef.set({ on: body.on, changedAt: now().toISOString(), changedBy: by }, { merge: true });
      await db.collection("audit-log").doc().set({ type: "settings", message: `Assistant switched ${body.on ? "on" : "off"}`, by, createdAt: now().toISOString() });
      return { status: 200, body: { on: body.on } };
    }
    if (op === "limit") {
      if (!isCap(body.dollars)) return { status: 400, body: { error: "Choose a whole number of dollars from 1 to 100." } };
      await settingsRef.set({ capDollars: body.dollars }, { merge: true });
      return { status: 200, body: { meter: await meter() } };
    }
    if (op === "selfTestReset") {
      await settingsRef.set({ tests: { [TEST]: deleted() } }, { merge: true });
      return { status: 200, body: { test: testResult() } };
    }
    if (op === "undo") return { status: 200, body: { change: await actions.undo(String(body.id || ""), by) } };
    if (op === "dismiss") return { status: 200, body: { change: await actions.dismiss(String(body.id || "")) } };
    if (op === "apply") {
      if (!(await isOn())) return { status: 409, body: { error: OFF, off: true } };
      return { status: 200, body: { change: await actions.apply(String(body.id || ""), by) } };
    }
    if (op === "ask" || op === "draftReply" || op === "selfTest") {
      if (op !== "selfTest" && !(await isOn())) return { status: 409, body: { error: OFF, off: true } };
      if (!(await allow())) return { status: 429, body: { error: "That's a lot of questions at once. Wait a few minutes and try again." } };
      const model = DEEPSEEK_MODEL;
      if (op === "draftReply") {
        const { draft } = await draftReply({ id: body.id, note: body.note }, { db, callModel, model });
        return { status: 200, body: { draft, meter: await meter() } };
      }
      if (op === "selfTest") {
        const result = await runTask(Number(body.index), { callModel, model });
        await settingsRef.set({ tests: { [TEST]: { [result.index]: result.verdict } } }, { merge: true });
        return { status: 200, body: { ...result, test: practiceOf(await readOwn()), meter: await meter() } };
      }
      const reads = createReads({ db, store, now });
      const result = await answer({ words: body.words, history: body.history }, { reads, propose: (request) => actions.propose(request, by), callModel, model, now });
      return { status: 200, body: { ...result, meter: await meter() } };
    }
    return { status: 400, body: { error: "The Assistant doesn't know that request." } };
  } catch (err) {
    if (err instanceof Refused) return { status: 409, body: { error: err.message } };
    if (err?.friendly) return { status: Number(err.status) || 502, body: { error: err.message, rest: err.rest } };
    throw err;
  }
}

module.exports = { handleAssistant, assistantOn };
