import { createRequire } from "module";
import { describe, expect, it, vi } from "vitest";

const { photoImageUrl, buildRequest, parseResponse, handleAiWrite, fitWords, fitPhrase, plainText, bookFacts } = createRequire(import.meta.url)("./aiWriter");
const { DEEPSEEK_MODEL, toChat } = createRequire(import.meta.url)("./aiDeepseek");

const words = text => ({ stop_reason: "end_turn", content: [{ type: "text", text }] });
const said = obj => words(JSON.stringify(obj));
const NOW = Date.parse("2026-12-22T12:00:00Z");
const deps = (over = {}) => ({
  readSettings: async () => ({ voice: "", capDollars: 5 }), allow: async () => true, now: () => NOW,
  usage: { read: async () => ({}), record: vi.fn() }, callAi: vi.fn(), fetchImpl: vi.fn(), ...over,
});
const seo = { metaTitle: "Salt by Ana", metaDescription: "A risograph-printed book of sea poems." };
const ask = over => handleAiWrite({ task: "bookSeo", input: { title: "Salt", author: "Ana" }, siteName: "Lyricalmyrical" }, deps(over));

describe("AI writing assistant", () => {
  it("asks DeepSeek for JSON, with the fields, honesty rules and house style in words", () => {
    const body = buildRequest("bookSeo", { title: "Salt" }, { voice: "Short sentences. British spelling." });
    expect(body).toMatchObject({ model: DEEPSEEK_MODEL, json: true, temperature: 0.7 });
    expect(body.system).toMatch(/Never invent/);
    expect(body.system).toContain("British spelling");
    expect(body.system).toContain('"metaDescription":{"type":"string"}');
    expect(body.messages[0].content).toContain("Title: Salt");
    expect(toChat(body)).toMatchObject({ response_format: { type: "json_object" }, messages: [{ role: "system" }, { role: "user", content: body.messages[0].content }] });
  });

  it("writes nothing while the owner has the website's AI switched off", async () => {
    const callAi = vi.fn();
    const { status, body } = await ask({ readSettings: async () => ({ off: true }), callAi });
    expect(status).toBe(409);
    expect(body.error).toMatch(/switched off/);
    expect(callAi).not.toHaveBeenCalled();
  });

  it("sends only catalog facts, with HTML and links stripped", () => {
    const facts = bookFacts({ title: "Salt", description: "<p>A <b>bold</b> [link](https://x.y) book.</p>", costPrice: 4, shelfLocation: "B2" });
    expect(facts.description).toBe("A bold link book.");
    expect(JSON.stringify(facts)).not.toMatch(/costPrice|shelfLocation|B2/);
    expect(plainText("a<script>bad()</script>b")).toBe("a b");
  });

  it("cleans and fits the answer", () => {
    const out = parseResponse("bookSeo", said({ metaTitle: "Salt by Ana", metaDescription: "word ".repeat(60) }));
    expect(out.metaTitle).toBe("Salt by Ana");
    expect(out.metaDescription.length).toBeLessThanOrEqual(160);
    expect(out.metaDescription.endsWith(" ")).toBe(false);
    expect(fitWords("one two three", 8)).toBe("one two");
    expect(parseResponse("bookDescription", said({ description: "## Heading\n**Bold** start\nline two\n\n- a point" })).description).toBe("Heading Bold start line two\n\na point");
    expect(parseResponse("bookSeo", words("Here you go:\n```json\n" + JSON.stringify(seo) + "\n```"))).toEqual(seo);
  });

  it("keeps the links of a description it improves, or changes nothing", async () => {
    const input = { title: "Altrove", description: "Press: [Rolling Stone](https://rs.it/a_b/1)\n\nA diary." };
    const prompt = buildRequest("bookDescription", input).messages[0].content;
    expect(prompt).toContain("[Rolling Stone](https://rs.it/a_b/1)");
    const good = "A diary.\n\nPress: [Rolling Stone](https://rs.it/a_b/1)";
    const callAi = vi.fn().mockResolvedValueOnce(said({ description: "A diary. Press: Rolling Stone." })).mockResolvedValueOnce(said({ description: good }));
    expect((await handleAiWrite({ task: "bookDescription", input }, deps({ callAi }))).body.result.description).toBe(good);
    const never = vi.fn().mockResolvedValue(said({ description: "A diary." }));
    expect((await handleAiWrite({ task: "bookDescription", input }, deps({ callAi: never }))).body.error).toMatch(/dropped a link/);
    expect(buildRequest("bookDescription", { title: "Salt" }).messages[0].content).toContain("No links.");
  });

  it("writes in the description's language, and never ends a cut mid-phrase", () => {
    expect(buildRequest("bookSeo", { title: "Un Fantastico Altrove", description: "A diary." }).system).toMatch(/language of the current description/);
    const alt = "Un Fantastico Altrove opened to a spread: a page of Italian text beside the section Presenze/Presences, showing a black cat with three white kittens on a blanket";
    expect(fitPhrase(alt, 140)).toBe("Un Fantastico Altrove opened to a spread: a page of Italian text beside the section Presenze/Presences");
    expect(fitPhrase("One full sentence here. And then more", 30)).toBe("One full sentence here.");
    expect(fitPhrase("no stops at all here", 12)).toBe("no stops at");
  });

  it("explains an answer it can't use", () => {
    expect(() => parseResponse("pageSeo", { stop_reason: "refusal", content: [] })).toThrow(/declined/);
    expect(() => parseResponse("pageSeo", words("not json"))).toThrow(/couldn't be read/);
    expect(() => parseResponse("pageSeo", words(""))).toThrow(/empty answer/);
    expect(() => parseResponse("pageSeo", said({ seoTitle: "About" }))).toThrow(/incomplete/);
  });

  it("returns a suggestion and counts what it cost", async () => {
    const callAi = vi.fn().mockResolvedValue(said(seo)), usage = { read: async () => ({}), record: vi.fn() };
    expect(await ask({ callAi, usage })).toEqual({ status: 200, body: { ok: true, result: seo } });
    expect(callAi.mock.calls[0][0].onCost).toBe(usage.record);
    expect(callAi.mock.calls[0][0].deadline - NOW).toBeLessThan(60_000);
  });

  it("asks once more when an answer can't be used, but not when there is no time left or it was declined", async () => {
    const twice = vi.fn().mockResolvedValueOnce(words("oops")).mockResolvedValueOnce(said(seo));
    expect((await ask({ callAi: twice })).status).toBe(200);
    expect(twice).toHaveBeenCalledTimes(2);
    let clock = NOW;
    const slow = vi.fn(async () => { clock += 40_000; return words("oops"); });
    expect((await ask({ callAi: slow, now: () => clock })).body.error).toMatch(/couldn't be read/);
    expect(slow).toHaveBeenCalledTimes(1);
    const declined = vi.fn().mockResolvedValue({ stop_reason: "refusal", content: [] });
    expect((await ask({ callAi: declined })).status).toBe(422);
    expect(declined).toHaveBeenCalledTimes(1);
  });

  it("stops at the month's limit it shares with the Assistant, and says where to raise it", async () => {
    const callAi = vi.fn();
    const out = await ask({ callAi, usage: { read: async () => ({ months: { "2026-12": { costMicros: 5e6 } } }), record: vi.fn() } });
    expect(out).toMatchObject({ status: 402, body: { needsSettings: true, error: expect.stringMatching(/this month's limit.*AI writing assistant/) } });
    expect(callAi).not.toHaveBeenCalled();
  });

  it("passes on a busy answer in plain words, and hides anything unexpected", async () => {
    expect(await ask({ callAi: async () => { throw Object.assign(new Error("DeepSeek is busy right now."), { status: 429, friendly: true }); } })).toEqual({ status: 429, body: { error: "DeepSeek is busy right now." } });
    await expect(ask({ callAi: async () => { throw new Error("secret detail"); } })).rejects.toThrow();
  });

  it("is rate limited and refuses unknown tasks", async () => {
    expect((await ask({ allow: async () => false })).status).toBe(429);
    expect((await handleAiWrite({ task: "constructor" }, deps())).status).toBe(400);
    expect((await handleAiWrite({ task: "bookSeo", input: {} }, deps())).body.error).toMatch(/title first/);
  });

  it("describes a book photo from the shop's own Storage bucket only", async () => {
    const BUCKET = "shop.firebasestorage.app";
    const own = "https://firebasestorage.googleapis.com/v0/b/shop.firebasestorage.app/o/products%2F1-01-960w.webp?alt=media&token=t";
    expect(photoImageUrl(own, BUCKET)).toBe(own);
    expect(photoImageUrl("https://storage.googleapis.com/shop.firebasestorage.app/products/a.jpg", BUCKET)).toMatch(/^https:/);
    expect(photoImageUrl("https://firebasestorage.googleapis.com/v0/b/other.appspot.com/o/a.jpg", BUCKET)).toBe("");
    expect(photoImageUrl("https://evil.example/v0/b/shop.firebasestorage.app/o/a.jpg", BUCKET)).toBe("");
    expect(photoImageUrl("http://firebasestorage.googleapis.com/v0/b/shop.firebasestorage.app/o/a.jpg", BUCKET)).toBe("");
    expect(photoImageUrl("https://firebasestorage.googleapis.com:8443/v0/b/shop.firebasestorage.app/o/a.jpg", BUCKET)).toBe("");

    const refused = await handleAiWrite({ task: "photoAlt", input: { title: "Salt", imageUrl: "https://evil.example/a.jpg" } }, deps({ bucket: BUCKET }));
    expect(refused.status).toBe(400);

    const image = { ok: true, status: 200, headers: { get: h => (h === "content-type" ? "image/webp" : "4") }, arrayBuffer: async () => new Uint8Array([1, 2, 3, 4]).buffer };
    const fetchImpl = vi.fn().mockResolvedValueOnce(image);
    const callAi = vi.fn().mockResolvedValue(said({ alt: "Salt by Ana, open on a spread of grey sea photographs" }));
    const out = await handleAiWrite({ task: "photoAlt", input: { title: "Salt", author: "Ana", imageUrl: own, photoNumber: 2 } }, deps({ fetchImpl, callAi, bucket: BUCKET }));
    expect(out.body.result.alt).toBe("Salt by Ana, open on a spread of grey sea photographs");
    expect(fetchImpl.mock.calls[0][0]).toBe(own);
    const [picture, words] = callAi.mock.calls[0][0].body.messages[0].content;
    expect(picture).toEqual({ type: "image", mimeType: "image/webp", data: Buffer.from([1, 2, 3, 4]).toString("base64") });
    expect(words.text).toMatch(/photo 2 of the book/);

    const notImage = { ...image, headers: { get: () => "text/html" } };
    const bad = await handleAiWrite({ task: "photoAlt", input: { title: "Salt", imageUrl: own } }, deps({ fetchImpl: vi.fn().mockResolvedValue(notImage), bucket: BUCKET }));
    expect(bad.status).toBe(502);
  });
});
