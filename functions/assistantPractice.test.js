import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "./memoryDb.mjs";
import { handleAssistant } from "./assistantHandler.js";
import { TASKS, SHOP } from "./assistantTasks.js";
import { TEST, restingWords, runQuestion } from "./assistantPractice.js";
import { DEEPSEEK_MODEL } from "./aiDeepseek.js";
import { createRecord } from "./assistantRecord.js";
import { evaluateHealth } from "./healthWatch.js";

const NOW = new Date("2026-12-22T15:00:00Z");
class DeleteTransform {}
const deleted = () => new DeleteTransform();
const store = { readCatalog: async () => [], readBookRecords: async () => [] };
const words = (text) => ({ stop_reason: "end_turn", content: [{ type: "text", text }] });
const use = (name, input = {}) => ({ stop_reason: "tool_use", content: [{ type: "tool_use", id: "t", name, input }] });
const all = (verdict = "right") => Object.fromEntries(TASKS.map((_, i) => [i, verdict]));
const passing = (over = {}) => ({ on: true, tests: { [TEST]: all() }, practised: { at: NOW.toISOString(), test: TEST, passed: true }, ...over });
/** One correction asked again, as the owner's practice does. */
const again = (db, id, callModel) => runQuestion(`own-${id}`, own(db), { db, deleted, store, callModel, model: DEEPSEEK_MODEL });
const own = (db) => db.docs["adminSecrets/assistant"].data;

afterEach(() => vi.restoreAllMocks());

describe("a practice starts only from the owner's button", () => {
  it("has nothing on a timer that can ask the AI", () => {
    const index = readFileSync(new URL("./index.js", import.meta.url), "utf8");
    const timer = index.slice(index.indexOf("exports.assistantPractice ="), index.indexOf("exports.tick ="));
    expect(timer).toContain("prune()");
    expect(timer).not.toMatch(/callModel|deepseek|practise/i);
  });

  it("stays on after an update and after months, without another practice", async () => {
    const later = () => new Date("2027-06-01T15:00:00Z");
    const db = fakeDb({ ...SHOP, "adminSecrets/assistant": passing() });
    const { body } = await handleAssistant({ op: "status" }, { db, deleted, store, usage: { read: async () => ({}) }, allow: async () => true, now: later });
    expect(body).toMatchObject({ on: true, wanted: true });
    expect(restingWords(own(db))).toBe("");
  });

  it("rests after a failed or unfinished practice, and the owner is told", async () => {
    for (const verdicts of [all("wrong"), {}]) {
      const db = fakeDb({ ...SHOP, "adminSecrets/assistant": passing({ tests: { [TEST]: verdicts } }) });
      const problem = restingWords(own(db));
      expect(problem).toMatch(/resting/);
      expect(evaluateHealth({ now: NOW.getTime(), jobs: {}, assistant: { on: true, problem } }).find((c) => c.id === "assistant")).toMatchObject({ state: "problem", fix: "assistant" });
      const status = await handleAssistant({ op: "status" }, { db, deleted, store, usage: { read: async () => ({}) }, allow: async () => true, now: () => NOW });
      expect(status.body).toMatchObject({ on: false, wanted: true });
    }
  });
});

describe("the record, and \"This was wrong\"", () => {
  function setup(reply) {
    const db = fakeDb({ ...SHOP, "adminSecrets/assistant": passing() });
    const callAi = vi.fn(async ({ body, onCost }) => { await onCost(420); return typeof reply === "function" ? reply(body) : reply; });
    const ask = (body) => handleAssistant(body, { db, deleted, store, usage: { read: async () => ({}), record: async () => {} }, allow: async () => true, callAi, by: "owner@example.com", now: () => NOW });
    return { db, ask, callAi };
  }

  it("keeps what was asked, looked at, prepared and what it cost, without contact details", async () => {
    let n = 0;
    const { ask, db } = setup(() => [use("website_sales", {}), use("change_books", { items: [{ productId: "fog", set: { price: 18 } }] }), words("Ready for your yes.")][n++]);
    const { body } = await ask({ op: "ask", words: "Ada (ada@example.com) says Fog Zine is $18" });
    const kept = (await ask({ op: "record" })).body;
    expect(kept.entries).toHaveLength(1);
    expect(kept.entries[0]).toMatchObject({ id: body.id, kind: "question", from: "website", looked: ["Website orders"], ai: "DeepSeek", costMicros: 1260, changeIds: [body.changes[0].id] });
    expect(kept.changes[0]).toMatchObject({ status: "proposed", summary: "New price for Fog Zine" });
    expect(JSON.stringify(Object.entries(db.docs).filter(([p]) => /^assistant(Record|Looks)\//.test(p)))).not.toMatch(/ada@example|lovelace/i);
    await ask({ op: "apply", id: body.changes[0].id });
    expect((await ask({ op: "record", words: "fog zine" })).body.changes[0].status).toBe("done");
    expect((await ask({ op: "record", words: "harbour" })).body.entries).toEqual([]);
  });

  it("still answers when the record can't be written", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { db } = setup(words("x"));
    const broken = { ...db, collection: () => { throw new Error("down"); } };
    expect(await createRecord({ db: broken }).keep({ kind: "question", words: "x" })).toBe("");
  });

  it("turns a wrong answer into a practice question that is told to the AI, tried in the next practice and can be taken out", async () => {
    let prompt = "";
    const { ask, db } = setup((body) => { prompt = body.messages[0].content; return words("Night Walks sold 2."); });
    const { body } = await ask({ op: "ask", words: "How many Night Walks sold in shops?" });
    expect(await ask({ op: "wrong", id: body.id, wanted: " " })).toMatchObject({ status: 409 });
    const taught = await ask({ op: "wrong", id: body.id, wanted: "Count consignment only" });
    expect(taught.body.lessons).toEqual([expect.objectContaining({ id: body.id, wanted: "Count consignment only", verdict: "" })]);
    expect(taught.body.test).toMatchObject({ passed: true, left: [`own-${body.id}`] });
    await ask({ op: "ask", words: "And Harbour Light?" });
    expect(prompt).toContain("Count consignment only");

    const before = Object.keys(db.docs).length;
    const replies = [use("change_books", { items: [{ productId: "fog", set: { price: 18 } }] }), words("Ready for your yes."), words("RIGHT")];
    let n = 0;
    expect(await again(db, body.id, async () => replies[n++])).toMatchObject({ verdict: "right" });
    expect(Object.keys(db.docs)).toHaveLength(before);
    expect((await ask({ op: "record", kind: "wrong" })).body.entries).toHaveLength(1);

    const without = await ask({ op: "forget", id: body.id });
    expect(without.body).toMatchObject({ lessons: [], test: { total: TASKS.length, passed: true } });
    expect((await ask({ op: "record", kind: "wrong" })).body.entries).toEqual([]);
  });

  it("asks a correction again with the look-ups as they answered that day", async () => {
    let n = 0;
    const { ask, db } = setup(() => [use("discount_codes"), words("SPRING was used 7 times.")][n++ % 2]);
    const { body } = await ask({ op: "ask", words: "How often was SPRING used?" });
    await ask({ op: "wrong", id: body.id, wanted: "Say it is a 10% code too" });
    db.docs["discounts/spring"].data.usageCount = 99;
    let seen = "";
    const replies = [use("discount_codes"), (r) => { seen = r.messages.at(-1).content[0].content; return words("x"); }, words("WRONG")];
    let at = 0;
    await again(db, body.id, async (r) => { const next = replies[at++]; return typeof next === "function" ? next(r) : next; });
    expect(seen).toContain("7");
    expect(seen).not.toContain("99");
  });

  it("asks a correction again with what the owner had given it, and writes only its name in the record", async () => {
    const { ask, db } = setup(() => words("It is a price list."));
    const { body } = await ask({ op: "ask", words: "", given: { name: "Prices.csv", text: "Fog Zine\t18" } });
    expect(db.docs[`assistantRecord/${body.id}`].data.words).toMatch(/^Read what I gave you.*\(with Prices.csv\)$/);
    expect(JSON.stringify(db.docs[`assistantRecord/${body.id}`].data)).not.toContain("Fog Zine");
    await ask({ op: "wrong", id: body.id, wanted: "Set the price" });
    const seen = [];
    await again(db, body.id, async (r) => { seen.push(r.messages.at(-1).content); return words("WRONG"); });
    expect(seen[0]).toContain("<given name=\"Prices.csv\">\nFog Zine\t18");
  });

  it("forgets old look-ups, but not the ones a correction needs", async () => {
    const db = fakeDb({ "assistantLooks/a": { at: "2026-10-01", keep: false }, "assistantLooks/b": { at: "2026-10-01", keep: true }, "assistantLooks/c": { at: "2026-12-20", keep: false } });
    await createRecord({ db, now: () => NOW }).prune();
    expect(Object.keys(db.docs)).toHaveLength(3); // 15:00 UTC: not the daily tidy-up
    await createRecord({ db, now: () => new Date("2026-12-22T09:05:00Z") }).prune();
    expect(Object.keys(db.docs)).toEqual(["assistantLooks/b", "assistantLooks/c"]);
  });
});
