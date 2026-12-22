// DeepSeek in Google's Model Garden: the website's one AI, for the Assistant and the Write with AI buttons (owner's
// choice, 22 December 2026: the same AI as the inventory app). It is asked inside the website's own Google project,
// signed in as the Functions' own service account, so there is no key to keep, and it is paid for on that project's
// Google bill. The month's limit below is therefore the
// shop's own brake. The model is a Google preview.
// docs/agent-notes/assistant.md › DeepSeek.
//
// Requests and answers use the Assistant's message parts (text, image, tool_use, tool_result); this file
// is the only one that knows the OpenAI chat shape the model speaks.
const DEEPSEEK_MODEL = "deepseek-ai/deepseek-v4.1-flash-maas";
const PROJECT = "lyricalmyrical-web-v2";
const URL = `https://aiplatform.googleapis.com/v1/projects/${PROJECT}/locations/global/endpoints/openapi/chat/completions`;
const TOKEN_URL = "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token?scopes=https://www.googleapis.com/auth/cloud-platform";
/** US dollars per million tokens (Google, December 2026). */
const PRICE = { input: 0.30, cached: 0.03, output: 1.20 };
/** The month's limit in whole US dollars. There is no "no limit": this one is billed, not prepaid. */
const MAX_CAP = 100;
const DEFAULT_CAP = 5;
const TIMEOUT_MS = 60000;
const RETRY_WAITS_MS = [1500, 5000];

const isCap = (value) => Number.isInteger(value) && value >= 1 && value <= MAX_CAP;
const capOf = (value) => (isCap(value) ? value : DEFAULT_CAP);
const monthKey = (ms = Date.now()) => new Date(ms).toISOString().slice(0, 7);

/** Pure: what one answer cost, in millionths of a dollar, rounded up. Thinking is charged as output, and only the total is sure to include it. */
function costMicros(usage) {
  const n = (value) => Number(value) || 0;
  const input = n(usage?.prompt_tokens);
  const cached = Math.min(input, n(usage?.prompt_tokens_details?.cached_tokens));
  const output = Math.max(n(usage?.completion_tokens), n(usage?.total_tokens) - input);
  return Math.ceil((input - cached) * PRICE.input + cached * PRICE.cached + output * PRICE.output);
}

/** Pure: this month's figures from adminSecrets/deepseekUsage. */
function meterOf(used, cap, ms = Date.now()) {
  const month = used?.months?.[monthKey(ms)] || {};
  const capDollars = capOf(cap), spentMicros = Number(month.costMicros) || 0;
  return { capDollars, spentMicros, requests: Number(month.requests) || 0, rest: spentMicros >= capDollars * 1e6 ? "cap" : "" };
}

const problem = (message, status, extra = {}) => Object.assign(new Error(message), { status, friendly: true, ...extra });
const capError = () => problem("The AI has used this month's limit, so it's paused until next month. Raise the limit in Settings › General › AI writing assistant to keep going.", 402, { rest: "cap" });

/** The part's own words, or the words of a list of text parts. */
const wordsOf = (content) => (typeof content === "string" ? content : (content || []).filter((part) => part.type === "text").map((part) => part.text).join("\n"));

/** What the person says: plain words, or a list of words and photos when there is a photo. */
const spoken = (content) => (Array.isArray(content) && content.some((part) => part.type === "image")
  ? content.map((part) => (part.type === "image" ? { type: "image_url", image_url: { url: `data:${part.mimeType};base64,${part.data}` } } : { type: "text", text: part.text }))
  : wordsOf(content) || null);

/** Pure: a request as the model takes it. `json` asks for one JSON object; its fields are described in the words (a forced schema made it leave things out). `think` lets it reason first: without it, it answers from the top of its head and skips the look-ups. */
function toChat({ model, max_tokens, system, messages, tools, tool_choice, temperature = 0, json = false, think = false }) {
  const out = [{ role: "system", content: system }];
  for (const { role, content, reasoning } of messages) {
    const results = Array.isArray(content) ? content.filter((part) => part.type === "tool_result") : [];
    if (results.length) { for (const part of results) out.push({ role: "tool", tool_call_id: part.tool_use_id, content: part.content }); continue; }
    const calls = Array.isArray(content) ? content.filter((part) => part.type === "tool_use") : [];
    out.push({
      role, content: spoken(content), ...(reasoning ? { reasoning_content: reasoning } : {}),
      ...(calls.length ? { tool_calls: calls.map(({ id, name, input, malformed }) => ({ id, type: "function", function: { name, arguments: malformed ? "{}" : JSON.stringify(input) } })) } : {}),
    });
  }
  return {
    model, max_tokens, temperature, messages: out,
    ...(think ? { chat_template_kwargs: { thinking: true, enable_thinking: true } } : {}),
    ...(json ? { response_format: { type: "json_object" } } : {}),
    ...(tools?.length ? {
      tools: tools.map(({ name, description, input_schema }) => ({ type: "function", function: { name, description, parameters: input_schema } })),
      tool_choice: tool_choice?.type === "none" ? "none" : "auto",
    } : {}),
  };
}

function toolUse(call, index) {
  const part = { type: "tool_use", id: String(call.id || `call_${index}`), name: String(call.function?.name || "") };
  const raw = call.function?.arguments;
  try {
    const input = raw && typeof raw === "object" ? raw : JSON.parse(raw || "{}");
    if (input && typeof input === "object" && !Array.isArray(input)) return { ...part, input };
  } catch { /* told to the model below */ }
  return { ...part, input: {}, malformed: true };
}

/** Pure: the model's answer in the Assistant's message parts. An answer cut short never runs its tools. */
function fromChat(data) {
  const choice = data?.choices?.[0];
  const text = String(choice?.message?.content || "").trim();
  const cut = choice?.finish_reason === "length";
  const calls = cut ? [] : (choice?.message?.tool_calls || []).map(toolUse);
  const reasoning = String(choice?.message?.reasoning_content || choice?.message?.reasoning || "");
  return {
    ...(reasoning ? { reasoning } : {}),
    stop_reason: cut ? "max_tokens" : calls.length ? "tool_use" : choice?.finish_reason === "content_filter" ? "refusal" : "end_turn",
    content: [...(text ? [{ type: "text", text }] : []), ...calls],
  };
}

/** Pure: Google's refusal in plain words. The raw one is only logged. */
function googleError(status, message) {
  if (/has not been used in project|is disabled|SERVICE_DISABLED/i.test(message)) return problem("Google's AI service isn't turned on for the website yet, so it can't answer.", 503, { needsSetup: true });
  if (status === 401 || status === 403) return problem("Google didn't let the website use DeepSeek, so it can't answer.", 503, { needsSetup: true });
  if (status === 404) return problem("Google isn't offering this version of DeepSeek right now.", 503);
  if (status === 429) return problem("DeepSeek is busy right now. Wait a minute and try again.", 429);
  if (status >= 500) return problem("DeepSeek is having trouble right now. Try again in a minute.", 502);
  return problem("DeepSeek didn't accept that request. Try again, or change the wording.", 502);
}

async function googleToken(fetchImpl) {
  const res = await fetchImpl(TOKEN_URL, { headers: { "Metadata-Flavor": "Google" }, signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`no access token (${res.status})`);
  return (await res.json()).access_token;
}

/**
 * One request. A busy or failing answer is tried twice more; `onCost(micros)` is called for the answer that is charged.
 * `deadline` (ms) is when the caller must have its answer: no try outlasts it.
 */
async function callDeepseek({ body, onCost = async () => {}, deadline = Infinity, now = Date.now, fetchImpl = fetch, token = () => googleToken(fetchImpl), wait = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  let asked = body;
  const authorization = `Bearer ${await token()}`;
  const mayRetry = (attempt) => attempt < RETRY_WAITS_MS.length && now() + RETRY_WAITS_MS[attempt] + 5000 < deadline;
  for (let attempt = 0; ; attempt += 1) {
    let res, data;
    try {
      res = await fetchImpl(URL, { method: "POST", headers: { authorization, "content-type": "application/json" }, body: JSON.stringify(toChat(asked)), signal: AbortSignal.timeout(Math.max(1000, Math.min(TIMEOUT_MS, deadline - now()))) });
      data = await res.json().catch(() => null);
    } catch (err) {
      if (err?.name === "TimeoutError" || err?.name === "AbortError") throw problem("DeepSeek took too long to answer. Try again.", 504);
      if (!mayRetry(attempt)) throw problem("Couldn't reach DeepSeek. Try again in a minute.", 502);
      await wait(RETRY_WAITS_MS[attempt]);
      continue;
    }
    if (res.ok && data?.choices?.length) {
      await onCost(costMicros(data.usage));
      return fromChat(data);
    }
    if ((res.ok || res.status === 429 || res.status >= 500) && mayRetry(attempt)) { await wait(RETRY_WAITS_MS[attempt]); continue; }
    // Google doesn't document the thinking switch for this model: if it stops being accepted, the question still gets asked.
    if (res.status === 400 && asked.think) { asked = { ...asked, think: false }; continue; }
    const message = String((Array.isArray(data) ? data[0] : data)?.error?.message || "");
    console.warn(`deepseek: Google answered ${res.status}: ${message.slice(0, 300)}`);
    throw googleError(res.ok ? 502 : res.status, message);
  }
}

/** The month's meter in admin-only adminSecrets/deepseekUsage (`ref`). */
function deepseekUsageStore(ref, FieldValue) {
  return {
    read: async () => { const snap = await ref.get(); return snap.exists ? snap.data() || {} : {}; },
    record: (micros) => ref.set({ months: { [monthKey()]: { costMicros: FieldValue.increment(micros), requests: FieldValue.increment(1) } }, updatedAt: FieldValue.serverTimestamp() }, { merge: true }),
  };
}

module.exports = { DEEPSEEK_MODEL, isCap, costMicros, meterOf, capError, toChat, fromChat, callDeepseek, deepseekUsageStore };
