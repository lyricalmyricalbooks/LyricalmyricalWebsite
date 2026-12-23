import { describe, expect, it } from "vitest";
import { wrongTool } from "./assistantHints.js";
import { answer, secondLook } from "./assistantAsk.js";
import { NOW, TASKS, shop } from "./assistantTasks.js";

const books = [{ id: "salt", title: "Salt Roads", editions: [{ id: "std", name: "Standard", inventoryId: "inv-salt" }, { id: "signed", name: "Signed" }] }, { id: "night", title: "Night Walks", inventoryId: "inv-night" }];
const check = (name, input, said) => wrongTool(name, input, { said, books });

describe("a tool close to what the owner said, but not it", () => {
  it.each([
    ["keep_rule", {}, "SPRING should only work on Fog Zine and Night Walks", /change_code/],
    ["refund_order", { order: "2" }, "Cancel the last order", /not refund/],
    ["ask_inventory", { what: "fair" }, "From the Toronto zine fair 5 Night Walks and 6 Harbour Light came back", /fair_back/],
    ["ask_inventory", { what: "stock", inventoryId: "inv-salt" }, "We only have 1 signed Salt Roads left", /variantId signed/],
    ["plan_job", { job: "launch" }, "Take pre-orders for Winter Rooms, it comes out on March 1", /preorder true/],
  ])("%s is refused for %j %s", (name, input, said, why) => expect(check(name, input, said)).toMatch(why));

  it.each([
    ["keep_rule", {}, "Never put a book on sale in its first three months. Remember that."],
    ["keep_rule", {}, "From now on, tell me to reorder any book that drops under 10 copies"],
    ["refund_order", { order: "2" }, "Cancel Tomas's order and refund it"],
    ["refund_order", { order: "2" }, "Give Tomas $10 back, a corner was bent"],
    ["ask_inventory", { what: "fair" }, "Get Night Walks ready for the Montreal fair"],
    ["ask_inventory", { what: "stock", inventoryId: "inv-salt" }, "2 Salt Roads came in"],
    ["ask_inventory", { what: "stock", inventoryId: "inv-salt" }, "Two standard and one signed Salt Roads arrived"],
    ["ask_inventory", { what: "stock", inventoryId: "inv-night" }, "We have 9 Night Walks left"],
    ["plan_job", { job: "launch" }, "Launch Winter Rooms on March 1, with pre-orders"],
  ])("%s %j stays for: %s", (name, input, said) => expect(check(name, input, said)).toBe(""));

  it("never stands in the way of what the practice wants", () => {
    const tool = { "rule.add": () => ["keep_rule", {}], "order.refund": () => ["refund_order", {}], "inventory.request": (r) => ["ask_inventory", r] };
    for (const task of TASKS) {
      const said = [...(task.history || []).filter((h) => h.role === "user").map((h) => h.text), task.words].join("\n");
      for (const request of (task.right || []).flat(2)) if (tool[request.action]) expect([task.words, check(...tool[request.action](request), said)]).toEqual([task.words, ""]);
      if (task.job) expect([task.words, check("plan_job", { job: task.job.job }, said)]).toEqual([task.words, ""]);
    }
  });

  it("puts it right in the same answer, so the owner never sees the wrong card", async () => {
    const { reads, actions } = await shop();
    const use = (name, input) => ({ stop_reason: "tool_use", content: [{ type: "tool_use", id: name, name, input }] });
    const replies = [use("keep_rule", { rule: "SPRING only works on Fog Zine" }), use("change_code", { code: "SPRING", onlyBooks: ["fog"] }), { stop_reason: "end_turn", content: [{ type: "text", text: "Ready for your yes." }] }];
    const result = await answer({ words: "SPRING should only work on Fog Zine" }, { reads, propose: actions.propose, callModel: async () => replies.shift(), model: "m", now: () => NOW });
    expect(result.changes.map((c) => c.action)).toEqual(["discount.update"]);
  });

  it("catches a card spoken of that isn't there", () => {
    const seen = { changes: [], looked: true, mayChange: true };
    for (const said of ["The headline is ready to change to January list.", "The card will show you old and new."]) expect(secondLook(said, seen)).toMatch(/Nothing has been prepared/);
    expect(secondLook("Pay by card or PayPal at checkout.", seen)).toBe("");
  });
});
