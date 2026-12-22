import { afterEach, describe, expect, it, vi } from "vitest";
import { DEEPSEEK_MODEL, callDeepseek, costMicros, fromChat, meterOf, toChat } from "./aiDeepseek.js";

const TOOL = { name: "waiting", description: "What waits.", input_schema: { type: "object", properties: {}, required: [] } };
const BODY = { model: DEEPSEEK_MODEL, max_tokens: 100, system: "Rules", messages: [{ role: "user", content: "Hi" }] };
const reply = (message, over = {}) => ({ choices: [{ message, finish_reason: "stop", ...over }], usage: { prompt_tokens: 1000, completion_tokens: 50, total_tokens: 1200 } });
const call = (args, id = "c1") => ({ id, type: "function", function: { name: "waiting", arguments: args } });
const json = (data, status = 200) => new Response(JSON.stringify(data), { status });

describe("asking DeepSeek", () => {
  afterEach(() => vi.restoreAllMocks());

  it("turns the conversation and its tools into the shape the model speaks", () => {
    const chat = toChat({ ...BODY, tools: [TOOL], messages: [...BODY.messages,
      { role: "assistant", content: [{ type: "text", text: "Looking." }, { type: "tool_use", id: "a", name: "waiting", input: { from: 1 } }, { type: "tool_use", id: "b", name: "waiting", input: {}, malformed: true }] },
      { role: "user", content: [{ type: "tool_result", tool_use_id: "a", content: "3" }, { type: "tool_result", tool_use_id: "b", content: "4" }] }] });
    expect(chat.messages).toEqual([
      { role: "system", content: "Rules" }, { role: "user", content: "Hi" },
      { role: "assistant", content: "Looking.", tool_calls: [{ id: "a", type: "function", function: { name: "waiting", arguments: '{"from":1}' } }, { id: "b", type: "function", function: { name: "waiting", arguments: "{}" } }] },
      { role: "tool", tool_call_id: "a", content: "3" }, { role: "tool", tool_call_id: "b", content: "4" },
    ]);
    expect(chat).toMatchObject({ temperature: 0, tool_choice: "auto", tools: [{ type: "function", function: { name: "waiting", parameters: TOOL.input_schema } }] });
    expect(chat.response_format).toBeUndefined();
    expect(toChat({ ...BODY, tools: [TOOL], tool_choice: { type: "none" } }).tool_choice).toBe("none");
    expect(toChat(BODY).tools).toBeUndefined();
  });

  it("reads words and tool calls, and never runs broken or cut-off ones", () => {
    expect(fromChat(reply({ content: " Hello. " }))).toEqual({ stop_reason: "end_turn", content: [{ type: "text", text: "Hello." }] });
    expect(fromChat(reply({ content: null, tool_calls: [call('{"from":"2026-12-01"}')] }))).toEqual({ stop_reason: "tool_use", content: [{ type: "tool_use", id: "c1", name: "waiting", input: { from: "2026-12-01" } }] });
    for (const broken of ['{"from":', "[1]", "null"]) expect(fromChat(reply({ tool_calls: [call(broken)] })).content[0]).toMatchObject({ input: {}, malformed: true });
    expect(fromChat(reply({ content: "Half", tool_calls: [call("{}")] }, { finish_reason: "length" }))).toEqual({ stop_reason: "max_tokens", content: [{ type: "text", text: "Half" }] });
  });

  it("counts thinking as output and repeated words at their lower price, never under", () => {
    expect(costMicros({ prompt_tokens: 1000, completion_tokens: 50, total_tokens: 1200 })).toBe(540);
    expect(costMicros({ prompt_tokens: 1000, completion_tokens: 0, total_tokens: 1000, prompt_tokens_details: { cached_tokens: 900 } })).toBe(57);
    expect(costMicros(undefined)).toBe(0);
    expect(meterOf({ months: { "2026-12": { costMicros: 5e6 } } }, undefined, Date.parse("2026-12-22"))).toMatchObject({ capDollars: 5, rest: "cap" });
    expect(meterOf({ months: { "2026-11": { costMicros: 5e6 } } }, 0, Date.parse("2026-12-22"))).toMatchObject({ capDollars: 5, spentMicros: 0, rest: "" });
  });

  it("signs in as the website itself, tries a busy answer again and charges only for the one that came", async () => {
    const onCost = vi.fn(), wait = vi.fn();
    const fetchImpl = vi.fn().mockResolvedValueOnce(json({ access_token: "t" })).mockResolvedValueOnce(json({ error: { message: "busy" } }, 429)).mockResolvedValueOnce(json(reply({ content: "Hi." })));
    expect((await callDeepseek({ body: BODY, onCost, fetchImpl, wait })).content[0].text).toBe("Hi.");
    expect(fetchImpl.mock.calls[2][0]).toContain("/projects/lyricalmyrical-web-v2/locations/global/endpoints/openapi/chat/completions");
    expect(fetchImpl.mock.calls[2][1].headers.authorization).toBe("Bearer t");
    expect(onCost.mock.calls).toEqual([[540]]);
    expect(wait).toHaveBeenCalledTimes(1);
  });

  it("says what went wrong in plain words, without Google's own", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const ask = (status, message) => callDeepseek({ body: BODY, token: async () => "t", wait: async () => {}, fetchImpl: async () => json([{ error: { message } }], status) });
    await expect(ask(403, "Agent Platform API has not been used in project 1 before or it is disabled.")).rejects.toMatchObject({ message: expect.stringContaining("isn't turned on"), needsSetup: true, friendly: true });
    await expect(ask(403, "Permission denied")).rejects.toThrow(/didn't let the website/);
    await expect(ask(429, "secret detail")).rejects.toMatchObject({ status: 429, message: expect.not.stringContaining("secret") });
    await expect(callDeepseek({ body: BODY, token: async () => "t", fetchImpl: async () => { throw Object.assign(new Error("x"), { name: "TimeoutError" }); } })).rejects.toThrow(/too long/);
  });
});
