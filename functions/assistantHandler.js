// The Assistant's one door for the admin (exports.shopAssistant in index.js, which has already checked the owner's
// sign-in). Off until the owner switches it on: `adminSecrets/assistant` { on }. While it is off nothing is read, asked
// or changed; Undo still works, so switching it off never traps a change.
//
//   { op: "status" }                       the switch, this month's meter and the changes list
//   { op: "switch", on }                   on or off. Off stops everything on the website that asks the AI, the Write with AI
//                                          buttons and the practice included. The first time on needs a passed self test
//   { op: "limit", dollars }               the month's limit in whole US dollars
//   { op: "ask", words, history, given }   an answer, and any prepared changes; given = { name, text } to read
//   { op: "plan", job: { job, … }, id }    a bigger job planned from a button, without the AI (assistantJobs.js)
//   { op: "draftReply", id, note }        a draft answer to one customer message (assistantReply.js); never sent from here
//   { op: "reword", id, productId, field, words }   the owner's own words in a waiting draft; words: null leaves it out
//   { op: "apply" | "undo" | "dismiss", id }
//   { op: "press", id, choice, words }     the owner's press on a named button (assistantPress.js): checked again and
//                                          claimed; answers { change, act, args } for the browser to do, or { change, stopped }
//   { op: "pressed", id, ok, sure, problem }   how that ended
//   { op: "record", words, kind, before }  what it was asked and did, newest first (assistantRecord.js)
//   { op: "wrong", id, wanted }            that answer was wrong: it becomes a practice question (assistantPractice.js)
//   { op: "forget", id }                   takes such a question out again
//   { op: "note" }                         the morning note (assistantNote.js) and the rules it goes by
//   { op: "week", week }                   the look back at a week (assistantWeek.js); week = any day of it, "" = the last one
//   { op: "goal", id, step, done } / { op: "goal", id, stop }   a tick on an open job, or stopping it (assistantGoals.js)
//   { op: "hush", key, title, quiet }      stop mentioning something that looks wrong, or mention it again (assistantTrouble.js)
//   { op: "addRule", text } / { op: "dropRule", id }   the owner's standing rules (assistantRules.js)
//   { op: "selfTest", index }              one practice question: the made-up shop's, or one of the owner's corrections
//   { op: "selfTestReset" }                forgets this model's practice answers, to start again
const { DEEPSEEK_MODEL, isCap, callDeepseek, capError, meterOf } = require("./aiDeepseek");
const { createAssistantActions, Refused } = require("./assistantActions");
const { createRequests } = require("./assistantRequests");
const { createReads } = require("./assistantReads");
const { answer, cleanGiven } = require("./assistantAsk");
const { READ_THIS } = require("./shared/reading");
const { draftReply } = require("./assistantReply");
const { createRecord } = require("./assistantRecord");
const { rulesOf, addRule, dropRule } = require("./assistantRules");
const { morningNote } = require("./assistantNote");
const { weekBack } = require("./assistantWeek");
const { createJobs, planJob, planWords } = require("./assistantJobs");
const { createGoals } = require("./assistantGoals");
const { hush, hushedOf } = require("./assistantTrouble");
const { TEST, practiceOf, lessonsOf, correctionsOf, runQuestion, teach, forget } = require("./assistantPractice");

const refuse = (message) => { throw new Refused(message); };
const OFF = "The Assistant is switched off.";
const { AI_OFF } = require("./aiWriter");

/** The practice belongs to the AI in use: another model has to pass its own before the Assistant is on. */
const onFor = (own) => own.on === true && practiceOf(own).passed;
/** Switched off by the owner, not just never set up: then nothing on the website may ask the AI. */
const aiOff = (own) => own?.on === false;
const readOwnFrom = async (db) => { const snap = await db.collection("adminSecrets").doc("assistant").get(); return snap.exists ? snap.data() || {} : {}; };
const assistantOn = async (db) => onFor(await readOwnFrom(db));

/**
 * The owner's switch, from the website or from the inventory app. Back on after an off needs no practice: one that
 * hasn't passed rests, as `onFor` says, and the Write with AI buttons work again.
 */
async function switchSite(on, { db, now, by }) {
  if (typeof on !== "boolean") return { status: 400, body: { error: "Choose on or off." } };
  const own = await readOwnFrom(db);
  if (on && !aiOff(own) && !practiceOf(own).passed) return { status: 409, body: { error: "Run the practice test first. The Assistant switches on once it passes.", needsTest: true } };
  await db.collection("adminSecrets").doc("assistant").set({ on, changedAt: now().toISOString(), changedBy: by }, { merge: true });
  await db.collection("audit-log").doc().set({ type: "settings", message: `Website AI switched ${on ? "on" : "off"}`, by, createdAt: now().toISOString() });
  return { status: 200, body: { on: onFor({ ...own, on }), off: !on, wanted: on } };
}

/** The owner's tick, or stop, on an open job. Returns the open ones, with this one as it now stands. */
async function answerGoal(deps, body) {
  const goals = createGoals({ ...deps, refuse }), id = String(body?.id || "");
  const one = typeof body?.stop === "boolean" ? await goals.stop(id, body.stop) : await goals.tick(id, String(body?.step || ""), body?.done !== false);
  const open = await goals.list();
  return open.some((g) => g.id === one.id) ? open : [one, ...open];
}

/** deps: { db, deleted, store, usage (deepseekUsageStore), allow, callAi, now, by, passedOn: { mayPrepare } when the inventory app's agent asks } */
async function handleAssistant(body, deps) {
  const { db, deleted, store, usage, allow, callAi = callDeepseek, by = "", now = () => new Date(), passedOn = null } = deps;
  const op = String(body?.op || "");
  const settingsRef = db.collection("adminSecrets").doc("assistant");
  const readOwn = () => readOwnFrom(db);
  const isOn = () => assistantOn(db);
  const actions = createAssistantActions({ db, deleted, now, requests: createRequests({ store, uid: async () => (await readOwn()).inventoryUid || "" }),
    draft: async ({ id, note }) => (await draftReply({ id, note }, { db, callModel, model: DEEPSEEK_MODEL, rules: rulesOf(await readOwn()).map((r) => r.text) })).draft });
  const meter = async () => { const [used, own] = await Promise.all([usage.read(), readOwn()]); return meterOf(used, own.capDollars, now().getTime()); };

  let costMicros = 0;
  /** Stops at the owner's limit between rounds, not only at the start. */
  const callModel = async (request) => {
    if (aiOff(await readOwn())) throw Object.assign(new Error(AI_OFF), { status: 409, friendly: true });
    if ((await meter()).rest) throw capError();
    return callAi({ body: request, onCost: (micros) => { costMicros += Number(micros) || 0; return usage.record(micros); } });
  };
  const record = createRecord({ db, now });
  /** The bigger jobs, with their parts written down as changes waiting for a yes. */
  const jobsFor = (own) => ({ ...createJobs({ db, store, now, own, ask: callModel }), propose: (request, job) => actions.propose(request, by, { job }), replace: (key) => actions.replaceJob(key) });
  /** What the practice settings show: the last finished practice, and what it is learning from. */
  const practiceInfo = (own) => ({
    test: practiceOf(own), wanted: own.on === true, off: aiOff(own),
    practised: own.practised ? { at: own.practised.at, why: own.practised.why, total: own.practised.total, right: own.practised.right, forbidden: own.practised.forbidden, passed: own.practised.passed, misses: own.practised.misses || [] } : null,
    lessons: lessonsOf(own).map((l) => ({ ...l, verdict: own.tests?.[TEST]?.[`own-${l.id}`] || "" })),
  });

  try {
    if (op === "status") {
      const [own, changes, spent] = await Promise.all([readOwn(), actions.list(), meter()]);
      return { status: 200, body: { on: onFor(own), changes, meter: spent, ...practiceInfo(own) } };
    }
    if (op === "switch") return switchSite(body.on, { db, now, by });
    if (op === "limit") {
      if (!isCap(body.dollars)) return { status: 400, body: { error: "Choose a whole number of dollars from 1 to 100." } };
      await settingsRef.set({ capDollars: body.dollars }, { merge: true });
      return { status: 200, body: { meter: await meter() } };
    }
    if (op === "selfTestReset") {
      await settingsRef.set({ tests: { [TEST]: deleted() } }, { merge: true });
      return { status: 200, body: { test: practiceOf({ lessons: (await readOwn()).lessons }) } };
    }
    if (op === "record") {
      const { entries, more } = await record.list({ words: body.words, kind: body.kind, before: body.before });
      return { status: 200, body: { entries, more, changes: await actions.many(entries.flatMap((e) => e.changeIds)) } };
    }
    if (op === "wrong" || op === "forget") {
      if (op === "wrong") await teach({ db, now }, String(body.id || ""), body.wanted);
      else await forget({ db, now }, String(body.id || ""));
      return { status: 200, body: practiceInfo(await readOwn()) };
    }
    if (op === "note") {
      const own = await readOwn();
      if (!onFor(own)) return { status: 409, body: { error: OFF, off: true } };
      const [note, goals] = await Promise.all([morningNote({ db, store, now }, own), createGoals({ db, now, refuse }).list()]);
      return { status: 200, body: { note, rules: rulesOf(own), goals, hushed: hushedOf(own) } };
    }
    if (op === "week") {
      if (!(await isOn())) return { status: 409, body: { error: OFF, off: true } };
      return { status: 200, body: { week: await weekBack({ db, store, now }, String(body.week || "")) } };
    }
    if (op === "goal") return { status: 200, body: { goals: await answerGoal({ db, now }, body) } };
    if (op === "hush") return { status: 200, body: { hushed: await hush({ db, now }, body, body.quiet !== false) } };
    if (op === "addRule") return { status: 200, body: { rules: await addRule({ db, now }, body.text) } };
    if (op === "dropRule") return { status: 200, body: { rules: await dropRule({ db }, String(body.id || "")) } };
    if (op === "undo") return { status: 200, body: { change: await actions.undo(String(body.id || ""), by) } };
    if (op === "dismiss") return { status: 200, body: { change: await actions.dismiss(String(body.id || "")) } };
    if (op === "reword") return { status: 200, body: { change: await actions.reword(String(body.id || ""), { productId: body.productId, field: body.field, words: body.words === null ? null : String(body.words ?? "") }) } };
    if (op === "apply") {
      if (!(await isOn())) return { status: 409, body: { error: OFF, off: true } };
      return { status: 200, body: { change: await actions.apply(String(body.id || ""), by) } };
    }
    if (op === "press") {
      if (!(await isOn())) return { status: 409, body: { error: OFF, off: true } };
      return { status: 200, body: await actions.press(String(body.id || ""), { choice: body.choice, words: body.words }, by) };
    }
    if (op === "pressed") return { status: 200, body: { change: await actions.pressed(String(body.id || ""), body, by) } };
    if (op === "plan") {
      const own = await readOwn();
      if (body.job?.job === "tidy" && !(await allow())) return { status: 429, body: { error: "That's a lot of questions at once. Wait a few minutes and try again." } };
      if (!onFor(own)) return { status: 409, body: { error: OFF, off: true } };
      const jobs = jobsFor(own);
      const { plan, changes } = await planJob(body.job, { jobs, propose: jobs.propose, replace: jobs.replace });
      const kept = { say: planWords(plan), changeIds: plan.changeIds };
      const id = (body.id && await record.amend(String(body.id), kept)) || await record.keep({ kind: "question", words: plan.title, ...kept, ...(costMicros ? { ai: "DeepSeek", costMicros } : {}) });
      return { status: 200, body: { plan, changes, id } };
    }
    if (op === "ask" || op === "draftReply" || op === "selfTest") {
      if (op !== "selfTest" && !(await isOn())) return { status: 409, body: { error: OFF, off: true } };
      if (!(await allow())) return { status: 429, body: { error: "That's a lot of questions at once. Wait a few minutes and try again." } };
      const model = DEEPSEEK_MODEL;
      if (op === "draftReply") {
        const { draft } = await draftReply({ id: body.id, note: body.note }, { db, callModel, model, rules: rulesOf(await readOwn()).map((r) => r.text) });
        await record.keep({ kind: "reply", words: "A draft reply to a customer's message", say: "The draft was put on your screen. It isn't kept here.", ai: "DeepSeek", costMicros });
        return { status: 200, body: { draft, meter: await meter() } };
      }
      if (op === "selfTest") {
        const result = await runQuestion(body.index, await readOwn(), { db, deleted, store, callModel, model });
        await settingsRef.set({ tests: { [TEST]: { [result.index]: result.verdict } } }, { merge: true });
        const own = await readOwn();
        const test = practiceOf(own);
        if (!test.left.length) {
          const { total, right, forbidden, passed } = test;
          await settingsRef.set({ practised: { at: now().toISOString(), why: "you", test: TEST, total, right, forbidden, passed, misses: [] } }, { merge: true });
        }
        return { status: 200, body: { ...result, test, meter: await meter() } };
      }
      const reads = createReads({ db, store, now, prepared: actions.list });
      const own = await readOwn();
      if (passedOn) {
        const propose = passedOn.mayPrepare ? (request) => actions.propose(request, by, { askedBy: "inventory" }) : null;
        const result = await answer({ words: body.words }, { reads, propose, callModel, model, now, passedOn: true, corrections: correctionsOf(own), rules: rulesOf(own).map((r) => r.text) });
        // A question alone is kept by that app, with the rest of its answer.
        if (result.changes.length) await record.keep({ kind: "request", from: "inventory", words: String(body.words), say: result.say, looked: result.sources, changeIds: result.changes.map((c) => c.id), ai: "DeepSeek", costMicros });
        return { status: 200, body: { say: result.say, changes: result.changes } };
      }
      const results = [];
      const onLook = (name, input, result) => results.push({ name, input, result });
      const given = cleanGiven(body.given);
      const asked = String(body.words || "").trim() || (given ? READ_THIS : "");
      const result = await answer({ words: asked, history: body.history, given }, { reads, propose: (request) => actions.propose(request, by), jobs: jobsFor(own), callModel, model, now, onLook, corrections: correctionsOf(own), rules: rulesOf(own).map((r) => r.text) });
      const id = await record.keep({ kind: "question", words: given ? `${asked.slice(0, 1400)} (with ${given.name})` : asked, say: [result.say, ...result.plans.map(planWords)].join("\n\n"), looked: result.sources, changeIds: result.changes.map((c) => c.id), ai: "DeepSeek", costMicros },
        { history: Array.isArray(body.history) ? body.history.slice(-8) : [], results, given });
      return { status: 200, body: { ...result, id, meter: await meter() } };
    }
    return { status: 400, body: { error: "The Assistant doesn't know that request." } };
  } catch (err) {
    if (err instanceof Refused) return { status: 409, body: { error: err.message } };
    if (err?.friendly) return { status: Number(err.status) || 502, body: { error: err.message, rest: err.rest } };
    throw err;
  }
}

module.exports = { handleAssistant, assistantOn, onFor, aiOff, readOwnFrom, switchSite, answerGoal, refuse };
