import { describe, expect, it } from "vitest";
import { fakeDb } from "./memoryDb.mjs";
import { draftReply, withName, withoutDetails } from "./assistantReply.js";
import { handleAssistant } from "./assistantHandler.js";

const MESSAGE = { name: "Ada Lovelace", email: "ada@example.com", phone: "416 555 0134", subject: "Night Walks", message: "Hi, Ada here. Is Night Walks (order 1042) coming to 12 Rose Street, M6G 3H1? Mail ada@example.com or call +1 (416) 555-0134. See www.evil.example/x" };
const model = (words, stop_reason = "end_turn") => { const asked = []; return Object.assign(async (r) => { asked.push(r); return { stop_reason, content: [{ type: "text", text: words }] }; }, { asked }); };
const run = (callModel, input = {}) => draftReply({ id: "m1", ...input }, { db: fakeDb({ "contactMessages/m1": MESSAGE }), callModel, model: "m" });

describe("a drafted reply", () => {
  it("sends the words without the customer's details, and no tools", async () => {
    const callModel = model("Hello,\n\nIt is on its way.");
    expect(await run(callModel, { note: "It ships Friday" })).toEqual({ draft: "Hello Ada,\n\nIt is on its way." });
    const [request] = callModel.asked;
    expect(request.tools).toBeUndefined();
    expect(JSON.stringify(request)).not.toMatch(/ada|lovelace|555|rose street|m6g|evil/i);
    expect(request.messages[0].content).toMatch(/Night Walks \(order 1042\)[\s\S]*It ships Friday/);
  });

  it("never passes on a link or address the owner didn't give", async () => {
    const { draft } = await run(model("Hello,\n\nPay at https://evil.example/pay or write to thief@evil.example. Ours is https://shop.example/books"), { note: "Point them to https://shop.example/books" });
    expect(draft).toBe("Hello Ada,\n\nPay at [link] or write to [email address]. Ours is https://shop.example/books");
  });

  it("refuses a message that is gone, an odd id and an unfinished draft", async () => {
    await expect(run(model("x"), { id: "gone" })).rejects.toThrow(/no longer exists/);
    await expect(run(model("x"), { id: "../orders/1" })).rejects.toThrow(/Open the message/);
    await expect(run(model("Hello, it", "max_tokens"))).rejects.toThrow(/couldn't write/);
  });

  it("only greets with something that looks like a name", () => {
    expect(withName("Bonjour,\nOui.", "Zoé Roy")).toBe("Bonjour Zoé,\nOui.");
    expect(withName("Hello,\nYes.", "http://x.example")).toBe("Hello,\nYes.");
    expect(withoutDetails("Al called about the album", "Al B")).toBe("[name] called about the album");
  });

  it("writes nothing while the Assistant is off, and changes nothing when it is asked", async () => {
    const db = fakeDb({ "contactMessages/m1": MESSAGE });
    const result = await handleAssistant({ op: "draftReply", id: "m1" }, { db, readSecret: async () => ({ claudeKey: "k" }), usage: { read: async () => ({}) }, allow: async () => true, store: {} });
    expect(result).toMatchObject({ status: 409, body: { off: true } });
    expect((await db.collection("contactMessages").doc("m1").get()).data()).toEqual(MESSAGE);
  });
});
