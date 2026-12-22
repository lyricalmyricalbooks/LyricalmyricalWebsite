// The Assistant's one door for the admin (exports.shopAssistant in index.js, which has already checked the owner's
// sign-in). Off until the owner switches it on: `adminSecrets/assistant` { on }. While it is off nothing is read, asked
// or changed; Undo still works, so switching it off never traps a change.
//
//   { op: "status" }                       the switch, this month's Claude meter and the changes list
//   { op: "switch", on }                   on or off. On needs a passed self test for the Claude model in use
//   { op: "ask", words, history }          an answer, and any prepared changes
//   { op: "draftReply", id, note }        a draft answer to one customer message (assistantReply.js); never sent from here
//   { op: "apply" | "undo" | "dismiss", id }
//   { op: "selfTest", index }              one of the made-up shop's questions (assistantTasks.js); never the real shop
//   { op: "selfTestReset" }                forgets this model's practice answers, to start again
const { callClaude, claudeModelFor, claudeCap, claudeRestReason, restError } = require("./aiClaude");
const { meterFor, NEEDS_KEY } = require("./stockroomClaude");
const { createAssistantActions, Refused } = require("./assistantActions");
const { createRequests } = require("./assistantRequests");
const { createReads } = require("./assistantReads");
const { answer } = require("./assistantAsk");
const { draftReply } = require("./assistantReply");
const { runTask, testKey, testResult } = require("./assistantTasks");

const OFF = "The Assistant is switched off.";

/** On = the owner's switch, and the practice passed for the Claude in use: a changed model has to pass its own first. */
const onFor = (own, settings) => own.on === true && testResult(own.tests?.[testKey(claudeModelFor(settings.claudeModel))]).passed;
const readOwnFrom = async (db) => { const snap = await db.collection("adminSecrets").doc("assistant").get(); return snap.exists ? snap.data() || {} : {}; };
async function assistantOn(db, readSecret) {
  const [own, settings] = await Promise.all([readOwnFrom(db), readSecret("ai")]);
  return onFor(own, settings);
}

/** deps: { db, deleted, store, readSecret, usage, allow, fetchImpl, now, by } */
async function handleAssistant(body, deps) {
  const { db, deleted, store, readSecret, usage, allow, fetchImpl, by = "", now = () => new Date() } = deps;
  const op = String(body?.op || "");
  const settingsRef = db.collection("adminSecrets").doc("assistant");
  const readOwn = () => readOwnFrom(db);
  const isOn = () => assistantOn(db, readSecret);
  const actions = createAssistantActions({ db, deleted, now, requests: createRequests({ store, uid: async () => (await readOwn()).inventoryUid || "" }) });
  const meter = async (settings) => meterFor(settings, await usage.read(), now().getTime());

  /** A model caller that stops at the owner's limit between rounds, not only at the start. */
  const caller = (settings) => async (request) => {
    const rest = claudeRestReason(await usage.read(), claudeCap(settings.claudeCap), now().getTime());
    if (rest) throw restError(rest);
    try { return await callClaude({ apiKey: settings.claudeKey, body: request, fetchImpl, onCost: usage.record }); }
    catch (err) { if (err?.pause) await usage.pause(err.pause); throw err; }
  };

  try {
    if (op === "status") {
      const settings = await readSecret("ai");
      const [own, changes, spent] = await Promise.all([readOwn(), actions.list(), meter(settings)]);
      return { status: 200, body: { on: onFor(own, settings), changes, meter: spent, test: testResult(own.tests?.[testKey(claudeModelFor(settings.claudeModel))]) } };
    }
    if (op === "switch") {
      if (typeof body.on !== "boolean") return { status: 400, body: { error: "Choose on or off." } };
      if (body.on) {
        const model = claudeModelFor((await readSecret("ai")).claudeModel);
        if (!testResult((await readOwn()).tests?.[testKey(model)]).passed) return { status: 409, body: { error: "Run the practice test first. The Assistant switches on once it passes.", needsTest: true } };
      }
      await settingsRef.set({ on: body.on, changedAt: now().toISOString(), changedBy: by }, { merge: true });
      await db.collection("audit-log").doc().set({ type: "settings", message: `Assistant switched ${body.on ? "on" : "off"}`, by, createdAt: now().toISOString() });
      return { status: 200, body: { on: body.on } };
    }
    if (op === "selfTestReset") {
      const model = claudeModelFor((await readSecret("ai")).claudeModel);
      await settingsRef.set({ tests: { [testKey(model)]: deleted() } }, { merge: true });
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
      const settings = await readSecret("ai");
      if (!settings.claudeKey) return { status: 412, body: { error: NEEDS_KEY, needsKey: true } };
      if (!(await allow())) return { status: 429, body: { error: "That's a lot of questions at once. Wait a few minutes and try again." } };
      const callModel = caller(settings);
      const model = claudeModelFor(settings.claudeModel);
      if (op === "draftReply") {
        const { draft } = await draftReply({ id: body.id, note: body.note }, { db, callModel, model });
        return { status: 200, body: { draft, meter: await meter(settings) } };
      }
      if (op === "selfTest") {
        const result = await runTask(Number(body.index), { callModel, model });
        await settingsRef.set({ tests: { [testKey(model)]: { [result.index]: result.verdict } } }, { merge: true });
        return { status: 200, body: { ...result, test: testResult((await readOwn()).tests?.[testKey(model)]), meter: await meter(settings) } };
      }
      const reads = createReads({ db, store, now });
      const result = await answer({ words: body.words, history: body.history }, { reads, propose: (request) => actions.propose(request, by), callModel, model, now });
      return { status: 200, body: { ...result, meter: await meter(settings) } };
    }
    return { status: 400, body: { error: "The Assistant doesn't know that request." } };
  } catch (err) {
    if (err instanceof Refused) return { status: 409, body: { error: err.message } };
    if (err?.upstreamStatus || err?.friendly) return { status: Number(err.status) || 502, body: { error: err.message, rest: err.claudeRest || err.pause || undefined } };
    throw err;
  }
}

module.exports = { handleAssistant, assistantOn };
