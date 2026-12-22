import { createRequire } from "module";
import { describe, expect, it, vi } from "vitest";

const require = createRequire(import.meta.url);
const { claudeModelFor, claudeCap, costMicros, claudeRestReason, claudeError, callClaude, replacementModel, priceFor, resetClaudeReplacements } = require("./aiClaude");

const CLAUDE_KEY = "sk-ant-api03-" + "a".repeat(80);
const NOW = Date.parse("2026-11-26T22:00:00Z");
const seo = { metaTitle: "Salt by Ana", metaDescription: "A book of poems about the sea, printed by hand in Toronto." };

const json = (status, data) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
const message = (obj, { model = "claude-haiku-5-5", stop = "end_turn", usage = { input_tokens: 1000, output_tokens: 200 } } = {}) =>
  json(200, { id: "msg_1", type: "message", role: "assistant", model, content: [{ type: "text", text: JSON.stringify(obj) }], stop_reason: stop, usage });
const apiError = (status, type, msg) => json(status, { type: "error", error: { type, message: msg } });

describe("Claude, for the inventory app", () => {
  it("maps the owner's choices to current models and limits", () => {
    expect(claudeModelFor("best")).toBe("claude-sonnet-5-5");
    expect(claudeModelFor("quick")).toBe("claude-haiku-5-5");
    expect(claudeModelFor(undefined)).toBe("claude-haiku-5-5");
    expect(claudeCap(undefined)).toBe(5);
    expect(claudeCap(20)).toBe(20);
    expect(claudeCap(0)).toBe(0);
    expect(claudeCap(7)).toBe(5);
  });

  it("prices answers in millionths of a dollar, rounding up", () => {
    expect(costMicros("claude-haiku-5-5", { input_tokens: 1000, output_tokens: 200 })).toBe(200);
    expect(costMicros("claude-sonnet-5-5", { input_tokens: 1000, output_tokens: 200 })).toBe(4000);
    expect(costMicros("claude-haiku-5-5", { input_tokens: 1, output_tokens: 0 })).toBe(1);
  });

  it("rests when paused or over the monthly limit", () => {
    expect(claudeRestReason({}, 5, NOW)).toBe("");
    expect(claudeRestReason({ paused: { reason: "credits" } }, 5, NOW)).toBe("credits");
    expect(claudeRestReason({ paused: { reason: "limit" } }, 5, NOW)).toBe("limit");
    expect(claudeRestReason({ months: { "2026-11": { costMicros: 5e6 } } }, 5, NOW)).toBe("cap");
    expect(claudeRestReason({ months: { "2026-10": { costMicros: 9e6 } } }, 5, NOW)).toBe("");
    expect(claudeRestReason({ months: { "2026-11": { costMicros: 9e9 } } }, 0, NOW)).toBe("");
  });

  it("turns Anthropic's refusals into plain words and pauses on no credits", () => {
    expect(claudeError(400, "invalid_request_error", "Your credit balance is too low to access the Anthropic API.").pause).toBe("credits");
    expect(claudeError(402, "billing_error", "").pause).toBe("credits");
    expect(claudeError(400, "invalid_request_error", "You have reached your specified workspace API usage limits.").pause).toBe("limit");
    expect(claudeError(401, "authentication_error", "").message).toMatch(/isn't valid/);
    expect(claudeError(529, "overloaded_error", "").message).toMatch(/busy/);
    expect(claudeError(401, "authentication_error", "").pause).toBeUndefined();
  });

  it("picks the newest model of the same family when a name is retired", () => {
    const listed = [{ id: "claude-opus-6" }, { id: "claude-sonnet-6" }, { id: "claude-haiku-6" }, { id: "claude-haiku-5-5" }];
    expect(replacementModel("claude-haiku-5-5", listed)).toBe("claude-haiku-6");
    expect(replacementModel("claude-sonnet-5-5", listed)).toBe("claude-sonnet-6");
    expect(replacementModel("claude-haiku-5-5", [{ id: "claude-haiku-5-5" }, { id: "claude-sonnet-6" }])).toBe("");
    expect(replacementModel("mystery", listed)).toBe("");
    // A newer model is charged at its family's known price, never at nothing.
    expect(priceFor("claude-haiku-6")).toEqual(priceFor("claude-haiku-5-5"));
    expect(priceFor("claude-unknown")).toEqual(priceFor("claude-sonnet-5-5"));
  });

  it("keeps writing when Anthropic retires the chosen model, and remembers the replacement", async () => {
    resetClaudeReplacements();
    const asked = [];
    const fetchImpl = vi.fn(async (url, init) => {
      if (String(url).includes("/v1/models")) return json(200, { data: [{ id: "claude-haiku-6", type: "model" }, { id: "claude-sonnet-6", type: "model" }], has_more: false, first_id: "claude-haiku-6", last_id: "claude-sonnet-6" });
      const model = JSON.parse(init.body).model;
      asked.push(model);
      return model === "claude-haiku-5-5" ? apiError(404, "not_found_error", "model: claude-haiku-5-5") : message(seo, { model });
    });
    const body = { model: "claude-haiku-5-5", max_tokens: 100, messages: [{ role: "user", content: "hi" }] };
    const first = await callClaude({ apiKey: CLAUDE_KEY, body, fetchImpl });
    expect(first.model).toBe("claude-haiku-6");
    await callClaude({ apiKey: CLAUDE_KEY, body, fetchImpl });
    expect(asked).toEqual(["claude-haiku-5-5", "claude-haiku-6", "claude-haiku-6"]);
    resetClaudeReplacements();
  });

  it("still explains a missing model when no replacement exists", async () => {
    resetClaudeReplacements();
    const fetchImpl = vi.fn(async url => (String(url).includes("/v1/models")
      ? json(200, { data: [], has_more: false, first_id: null, last_id: null })
      : apiError(404, "not_found_error", "model: claude-haiku-5-5")));
    await expect(callClaude({ apiKey: CLAUDE_KEY, body: { model: "claude-haiku-5-5", max_tokens: 10, messages: [] }, fetchImpl }))
      .rejects.toThrow(/doesn't offer claude-haiku-5-5/);
  });
});
