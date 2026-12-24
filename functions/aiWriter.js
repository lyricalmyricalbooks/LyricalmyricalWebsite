// AI writing assistant: the Write with AI buttons in Books and Studio, on DeepSeek (functions/aiDeepseek.js), the same AI,
// monthly limit and meter as the Assistant. Admin-only, through createStripeCheckoutSession `action: "aiWrite"`.
// Every answer is a suggestion the owner reviews in the editor; nothing here writes the shop's data.
const { DEEPSEEK_MODEL, callDeepseek, capError, meterOf } = require("./aiDeepseek");
/** The function itself stops at 60 seconds, so an answer has to be in before that. */
const ANSWER_WITHIN_MS = 52 * 1000;
/** A second try after an unusable answer starts only while this much time is left. */
const SECOND_TRY_NEEDS_MS = 20 * 1000;
const VOICE_MAX = 1000;
const AI_OFF = "The website's AI is switched off. Switch it on in Overview, then Assistant.";

const clip = (v, max) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, " ").trim().slice(0, max) : "");
const oneLine = v => String(v || "").replace(/\s+/g, " ").trim();

/** Strips HTML and the description's light markup so the model sees plain words. */
function plainText(value, max = 6000, keepLinks = false) {
  return clip(String(value || "")
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, keepLinks ? "$&" : "$1")
    .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, "\"").replace(/&#39;|&apos;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n"), max);
}

/** Ends on a whole word within `max` characters (never mid-word, no dangling punctuation). */
function fitWords(text, max) {
  const clean = oneLine(text);
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max + 1);
  const space = cut.lastIndexOf(" ");
  return (space > max * 0.6 ? cut.slice(0, space) : clean.slice(0, max)).replace(/[\s,;:–—-]+$/, "");
}

/** Like fitWords, but ends where a sentence or phrase ends when there is such a place, so nothing reads as cut off. */
function fitPhrase(text, max) {
  const clean = oneLine(text);
  if (clean.length <= max) return clean;
  const ends = [...clean.slice(0, max + 1).matchAll(/[.!?](?=\s)|[,;:](?=\s)|\s[–—]/g)].filter(m => m.index >= max * 0.5);
  const sentence = ends.filter(m => /[.!?]/.test(m[0])).at(-1);
  if (sentence) return clean.slice(0, sentence.index + 1);
  return ends.length ? clean.slice(0, ends.at(-1).index).trim() : fitWords(clean, max);
}

const LINK_RE = /\[([^\]\n]+)\]\(([^()\s]+)\)/g;
/** The addresses a description links to ([words](address)); a rewrite has to keep them. */
const linksOf = text => [...new Set([...String(text || "").matchAll(LINK_RE)].map(m => m[2]))];

/** The book facts the model may use — nothing else, so it has nothing private to repeat. */
function bookFacts(input) {
  const b = input && typeof input === "object" ? input : {};
  const list = v => (Array.isArray(v) ? v.map(x => clip(String(x ?? ""), 80)).filter(Boolean).slice(0, 12) : []);
  const pages = Math.floor(Number(b.pageCount));
  return {
    title: clip(b.title, 200),
    author: clip(b.author, 300),
    format: clip(b.format, 80),
    editions: list(b.editions),
    categories: list(b.categories),
    tags: list(b.tags),
    publisher: clip(b.publisher, 120),
    publishDate: clip(b.publishDate, 40),
    pageCount: pages > 0 && pages < 100000 ? pages : 0,
    language: clip(b.language, 40),
    description: plainText(b.description, 6000),
    preorder: b.preorder === true,
    comingSoon: b.comingSoon === true,
  };
}

function factLines(f) {
  return [
    f.title && `Title: ${f.title}`,
    f.author && `Author / contributors: ${f.author}`,
    f.format && `Format: ${f.format}`,
    f.editions.length && `Editions: ${f.editions.join("; ")}`,
    f.pageCount && `Pages: ${f.pageCount}`,
    f.publisher && `Publisher: ${f.publisher}`,
    f.publishDate && `Publication date: ${f.publishDate}`,
    f.language && `Language: ${f.language}`,
    f.categories.length && `Shop categories: ${f.categories.join(", ")}`,
    f.tags.length && `Tags: ${f.tags.join(", ")}`,
    f.preorder && "Sold as a pre-order before publication.",
    f.comingSoon && "Shown as coming soon (not for sale yet).",
    f.description && `Current description:\n${f.description}`,
  ].filter(Boolean).join("\n");
}

const HONESTY = "Use only the facts given. Never invent awards, reviews, quotes, prices, page counts, dates, editions or claims about the author. If a fact is missing, leave it out. Write in the language of the current description, even when the title is in another language; when there is no description, write in English. No emoji, no hashtags, no markdown, no quotation marks around the whole answer.";

// ── Studio (3.0 phase 8): rewrite one field, draft one section ────────────────────────────────────────
const STUDIO_HONESTY = "Use only what the owner wrote or asked for. Never invent prices, dates, awards, reviews, quotes, testimonials, statistics, stock levels or claims about authors. Write in the same language as the original text (or the request). No emoji, no hashtags, no markdown.";
const REWRITE_HOW = {
  improve: "Make it clearer and more inviting while keeping its meaning and length.",
  shorter: "Make it noticeably shorter (about half), keeping the essential meaning.",
  longer: "Make it a little fuller (up to about half as long again) using only what it already says; add no new facts.",
  friendlier: "Make it warmer and friendlier.",
  formal: "Make it more polished and formal.",
  fix: "Only fix spelling, grammar and punctuation. Change nothing else.",
};
// [[keep-N]] / [[line-N]] stand for a picture, video or line layout Studio held out of the text (aiStudio.ts protectRichText).
const TOKEN_RE = /\{\{[^{}]{1,60}\}\}|\{[A-Za-z][A-Za-z0-9_.]{0,40}\}|\[\[(?:keep|line)-\d{1,3}\]\]/g;
/** The {placeholders}, {{book.title}}-style connected details and picture/layout markers a text uses: they must survive a rewrite. */
const tokensOf = text => [...new Set(String(text || "").match(TOKEN_RE) || [])];
const HTML_TAGS = new Set(["p", "br", "strong", "b", "em", "i", "u", "s", "a", "ul", "ol", "li", "h1", "h2", "h3", "h4", "blockquote"]);
// Same rule as the Studio rich-text editor (src/app/admin/studio/richText.ts safeRichHref).
const safeHref = h => !/[\u0000-\u0020\u007f"'<>]/.test(h) && (/^(https?:|mailto:|tel:)/i.test(h) || (/^(\/|#|\?|\.\.?\/)/.test(h) && !h.startsWith("//")) || !/[:\\]/.test(h));
/** Keeps only simple formatting tags (and http(s)/relative links); everything else becomes its text. */
function sanitizeHtml(html) {
  return String(html || "")
    .replace(/<(script|style|iframe|object|embed|template)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g, (tag, name, attrs) => {
      const n = name.toLowerCase();
      if (!HTML_TAGS.has(n)) return "";
      if (tag.startsWith("</")) return n === "br" ? "" : `</${n}>`;
      if (n !== "a") return `<${n}>`;
      const href = (/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs) || [])[1] ?? (/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs) || [])[2] ?? "";
      return safeHref(href) ? `<a href="${href.replace(/&(?!amp;)/g, "&amp;")}">` : "<a>";
    })
    .trim();
}
const REWRITE_MAX = { plain: 4000, html: 8000 };
const SIMPLE_TAGS = HTML_TAGS;
/** Rich text a rewrite would lose parts of (colours, unusual tags; Studio holds pictures and line layout out as
 *  [[keep-N]]/[[line-N]] markers before sending): refused instead of quietly dropped. */
function richTextProblem(html) {
  for (const m of String(html || "").matchAll(/<([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g)) {
    const tag = m[1].toLowerCase(), attrs = m[2].replace(/\s+(href|target|rel)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "").trim().replace(/\/$/, "").trim();
    if (!SIMPLE_TAGS.has(tag) || attrs) return "This text has coloured words or other formatting the AI can't keep, so it isn't rewritten here. Edit it by hand.";
  }
  return "";
}
const hrefsOf = html => [...String(html || "").matchAll(/\bhref\s*=\s*"([^"]*)"/gi)].map(m => m[1].replace(/&amp;/g, "&"));
function rewriteInput(input) {
  const i = input && typeof input === "object" ? input : {};
  const format = i.format === "html" ? "html" : "plain";
  const how = Object.prototype.hasOwnProperty.call(REWRITE_HOW, i.how) || i.how === "custom" ? i.how : "improve";
  return {
    format, how,
    text: clip(String(i.text || ""), REWRITE_MAX[format]),
    label: clip(i.label, 80), where: clip(i.where, 80), instruction: how === "custom" ? oneLine(clip(i.instruction, 200)) : "",
  };
}

/** Sections the AI may draft, with the words it writes for each (checked against the Studio registry by a test). */
const DRAFT_TYPES = {
  HeroSection: { label: "Hero banner", fields: { eyebrow: 60, title: 90, subtitle: 200, ctaText: 30 } },
  ImageWithTextSection: { label: "Image with text", fields: { eyebrow: 60, title: 90, body: 900, ctaText: 30 } },
  TextContentSection: { label: "Text block", fields: { eyebrow: 60, title: 90, subtitle: 160, content: 2500 }, html: ["content"] },
  FAQSection: { label: "Questions & answers", fields: { title: 90, subtitle: 200 }, items: { question: 160, answer: 700 } },
  NewsletterSection: { label: "Newsletter sign-up", fields: { title: 90, description: 300, buttonLabel: 30 } },
  FeatureGridSection: { label: "Feature grid", fields: { title: 90, subtitle: 200 }, items: { title: 70, description: 280 } },
};
const draftSpec = type => (Object.prototype.hasOwnProperty.call(DRAFT_TYPES, type) ? DRAFT_TYPES[type] : null);
function draftSchema(spec) {
  const str = { type: "string" };
  const props = Object.fromEntries(Object.keys(spec.fields).map(k => [k, str]));
  if (spec.items) props.items = { type: "array", items: { type: "object", properties: Object.fromEntries(Object.keys(spec.items).map(k => [k, str])), required: Object.keys(spec.items) } };
  return { type: "object", properties: props, required: [...Object.keys(spec.fields), ...(spec.items ? ["items"] : [])] };
}

const TASKS = {
  // Books › edit › Search (SEO): title used exactly as written, so it carries the shop name when it fits.
  bookSeo: {
    needs: f => Boolean(f.title),
    prompt: (f, ctx) => `Write the Google search listing for this book on ${ctx.siteName || "an independent publisher's online shop"}.
- metaTitle: at most 60 characters. Lead with the book title, then the author if it fits${ctx.siteName ? `, then " — ${ctx.siteName}" only if it still fits` : ""}.
- metaDescription: 130 to 155 characters, one or two complete sentences that make a reader want to click: what the book is and why it is worth reading. Mention the format if known.
- If an author or artist is given, name them in the metaTitle or the metaDescription (spelled exactly as given), so people searching for their name find this book.

${factLines(bookFacts(f))}`,
    schema: { type: "object", properties: { metaTitle: { type: "string" }, metaDescription: { type: "string" } }, required: ["metaTitle", "metaDescription"] },
    clean: out => ({ metaTitle: fitWords(out.metaTitle, 70), metaDescription: fitPhrase(out.metaDescription, 160) }),
    ok: out => Boolean(out.metaTitle && out.metaDescription),
  },
  // Books › edit › Details › Description: plain paragraphs (the editor's own light markup is added by hand).
  bookDescription: {
    needs: f => Boolean(f.title),
    prompt: (f) => {
      const links = linksOf(f.description);
      return `${f.description ? "Improve this book's product description for the shop page: keep every fact and the author's intent, make it clearer and more inviting, fix grammar." : "Write a product description for this book's shop page from the facts below."}
- 2 to 4 short paragraphs, 90 to 220 words in total, separated by a blank line.
- Plain text only: no headings, bullet points, bold or markdown.${links.length ? " The one exception is links: keep each of these, written as [words](address) with the address unchanged: " + links.join(" ") : " No links."}
- Warm, specific and literary, suited to an independent art and poetry publisher. No hype words like "must-read" or "unputdownable".

${factLines({ ...bookFacts(f), ...(links.length ? { description: plainText(f.description, 6000, true) } : {}) })}`;
    },
    schema: { type: "object", properties: { description: { type: "string" } }, required: ["description"] },
    clean: out => ({
      description: clip(String(out.description || "")
        .replace(/\r/g, "")
        .split(/\n\s*\n/)
        .map(p => oneLine(p.replace(/^\s*(#+|[-*•]|\d+\.)\s+/gm, "").replace(/\*\*|__|`/g, "")))
        .filter(Boolean)
        .join("\n\n"), 4000),
    }),
    ok: (out, ctx) => {
      if (!out.description) return false;
      const kept = linksOf(out.description);
      if (!linksOf(ctx.input?.description).every(l => kept.includes(l))) throw unusable("The AI dropped a link from the description, so nothing was changed. Try again.");
      return true;
    },
  },
  // Books › edit › Images › Describe with AI: one photo's alt text (what Google Images and screen readers read).
  // The server fetches the picture itself (photoImageUrl allows only the shop's own Storage bucket).
  photoAlt: {
    needs: f => Boolean(f.title),
    prompt: (f, ctx) => `Write the alt text for this photo of the book below, shown on its shop page${ctx.input?.photoNumber ? ` (photo ${Math.max(1, Math.floor(Number(ctx.input.photoNumber)) || 1)} of the book)` : ""}.
- alt: 60 to 125 characters, one plain sentence or phrase describing what the photo actually shows (the cover, a spread, a page, the book held or on a table) and what is visible in the pictures printed in it.
- Name the book title once. Name the author only if it fits naturally.
- Describe only what you can see; if you can't tell what something is, leave it out. Don't start with "Image of" or "Photo of".

${factLines(bookFacts(f))}`,
    schema: { type: "object", properties: { alt: { type: "string" } }, required: ["alt"] },
    clean: out => ({ alt: fitPhrase(String(out.alt || "").replace(/\*\*|__|`/g, "").replace(/^["“]|["”]$/g, ""), 160) }),
    ok: out => Boolean(out.alt),
  },
  // Studio › Pages: the storefront adds the shop name around a page's search title, so the title leaves it out.
  pageSeo: {
    needs: f => Boolean(clip(f?.title, 200) || plainText(f?.text, 100)),
    prompt: (f, ctx) => `Write the Google search listing for this page of ${ctx.siteName || "an independent publisher's online shop"}.
- seoTitle: at most ${Math.max(20, 60 - (ctx.titleSuffix || 0))} characters, describing the page. Do not include the shop name (it is added automatically).
- metaDescription: 130 to 155 characters, one or two complete sentences summarising what a visitor finds on the page.

Page title: ${clip(f.title, 200) || "(none)"}
Page text:
${plainText(f.text, 6000) || "(empty)"}`,
    schema: { type: "object", properties: { seoTitle: { type: "string" }, metaDescription: { type: "string" } }, required: ["seoTitle", "metaDescription"] },
    clean: (out, ctx) => ({ seoTitle: fitWords(out.seoTitle, Math.max(20, 70 - (ctx.titleSuffix || 0))), metaDescription: fitPhrase(out.metaDescription, 160) }),
    ok: out => Boolean(out.seoTitle && out.metaDescription),
  },
  // Studio › any text field or Text & labels entry: one rewrite of the owner's own words.
  rewrite: {
    needs: f => Boolean(rewriteInput(f).text.replace(/<[^>]*>/g, "").trim()),
    prompt: (f) => {
      const r = rewriteInput(f);
      const tokens = tokensOf(r.text);
      return `Rewrite this text from the online shop${r.where ? ` (${r.where}` : ""}${r.label ? `${r.where ? ", " : " ("}field "${r.label}"` : ""}${r.where || r.label ? ")" : ""}.
- ${r.how === "custom" ? `The owner asks: ${r.instruction || "improve it"}` : REWRITE_HOW[r.how]}
- ${STUDIO_HONESTY}
${tokens.length ? `- Keep these placeholders exactly as written, braces included: ${tokens.join(" ")}\n` : ""}${tokens.some(t => t.startsWith("[[")) ? "- Markers like [[keep-1]] stand for pictures, videos and dividers, and [[line-1]] for a line's layout: keep each exactly once, keep the [[keep-…]] markers in the same order, and keep each [[line-…]] at the very start of its paragraph, heading or list item.\n" : ""}${r.format === "html" ? "- The text is HTML. Answer in HTML using only <p>, <br>, <strong>, <em>, <u>, <s>, <a href>, <ul>, <ol>, <li>, <h1>, <h2>, <h3>, <h4>, <blockquote>. Keep every link and its href exactly." : "- Answer in plain text (keep line breaks if the original has them)."}
- Return the new text in the field "text".

Original:
${r.text}`;
    },
    schema: { type: "object", properties: { text: { type: "string" } }, required: ["text"] },
    clean: (out, ctx) => {
      const r = rewriteInput(ctx.input);
      const raw = String(out.text || "").replace(/\r/g, "");
      const text = r.format === "html" ? sanitizeHtml(raw).slice(0, 12000) : clip(raw.trim().replace(/^["“]([\s\S]*)["”]$/, "$1").replace(/\*\*|__|`/g, ""), 4000);
      return { text };
    },
    ok: (out, ctx) => {
      if (!out.text) return false;
      const r = rewriteInput(ctx.input);
      if (!tokensOf(r.text).every(t => out.text.includes(t))) throw Object.assign(new Error("The AI dropped a {placeholder} from the text, so nothing was changed. Try again."), { status: 502, friendly: true });
      if (r.format === "html" && !hrefsOf(r.text).every(h => hrefsOf(out.text).includes(h))) throw Object.assign(new Error("The AI changed a link in the text, so nothing was changed. Try again."), { status: 502, friendly: true });
      return true;
    },
  },
  // Studio › Add section › Draft with AI: the words for one new section, from the owner's short brief.
  sectionDraft: {
    needs: f => Boolean(draftSpec(f?.type) && clip(f?.brief, 500)),
    prompt: (f, ctx) => {
      const spec = draftSpec(f.type);
      const fields = Object.entries(spec.fields).map(([k, max]) => `${k} (at most ${max} characters${(spec.html || []).includes(k) ? ", simple HTML: <p>, <strong>, <em>, <ul>, <li>" : ""})`).join(", ");
      return `Draft the words for a "${spec.label}" section on ${ctx.siteName || "an independent publisher's online shop"}.
- Fields: ${fields}.${spec.items ? `\n- items: 3 to 6 entries, each with ${Object.entries(spec.items).map(([k, max]) => `${k} (at most ${max} characters)`).join(" and ")}.` : ""}
- ${STUDIO_HONESTY} Where the brief lacks a fact, write around it instead of guessing.
- Short, specific and warm, suited to an independent art and poetry publisher.

What the owner wants this section to say:
${clip(f.brief, 500)}`;
    },
    schemaFor: f => draftSchema(draftSpec(f?.type) || DRAFT_TYPES.HeroSection),
    schema: draftSchema(DRAFT_TYPES.HeroSection),
    clean: (out, ctx) => {
      const spec = draftSpec(ctx.input?.type);
      if (!spec) return {};
      const cleaned = {};
      for (const [k, max] of Object.entries(spec.fields)) {
        const v = String(out[k] ?? "");
        cleaned[k] = (spec.html || []).includes(k) ? sanitizeHtml(v).slice(0, max * 2) : fitWords(v.replace(/\*\*|__|`/g, ""), max);
      }
      if (spec.items) {
        cleaned.items = (Array.isArray(out.items) ? out.items : []).slice(0, 6).map(item => Object.fromEntries(Object.entries(spec.items).map(([k, max]) => [k, fitWords(String(item?.[k] ?? ""), max)])))
          .filter(item => Object.values(item).every(Boolean));
      }
      return cleaned;
    },
    ok: (out, ctx) => {
      const spec = draftSpec(ctx.input?.type);
      return Boolean(spec && out.title && (!spec.items || out.items.length > 0));
    },
  },
};

function systemText(voice, task) {
  const v = clip(voice, VOICE_MAX);
  return [
    "You write shop copy for Lyricalmyrical Books, an independent publisher. You return only the JSON asked for.",
    task === "rewrite" || task === "sectionDraft" ? STUDIO_HONESTY : HONESTY,
    v ? `The shop owner's house style (follow it unless it conflicts with the rules above):\n${v}` : "",
  ].filter(Boolean).join("\n\n");
}

/** Pure: the request for one task. The answer's fields are spelled out in words, as DeepSeek follows them best that way. */
function buildRequest(task, input, ctx = {}) {
  const spec = TASKS[task];
  const schema = spec.schemaFor ? spec.schemaFor(input || {}) : spec.schema;
  const text = spec.prompt(input || {}, ctx);
  return {
    model: DEEPSEEK_MODEL,
    // Thinking comes out of the same budget, so leave room for it on top of the answer.
    max_tokens: task === "rewrite" || task === "sectionDraft" ? 8192 : 4096,
    temperature: 0.7,
    json: true,
    system: `${systemText(ctx.voice, task)}\n\nAnswer with one JSON object only, with every field filled in, matching this JSON schema:\n${JSON.stringify(schema)}`,
    messages: [{ role: "user", content: ctx.image ? [{ type: "image", ...ctx.image }, { type: "text", text }] : text }],
  };
}

/** `again`: the same request may well come back right, so it is worth asking once more. */
const unusable = (message, extra = { again: true }) => Object.assign(new Error(message), { status: 502, friendly: true, ...extra });

/** Pure: the AI's answer → the task's cleaned fields, or a thrown, plain-English error. */
function parseResponse(task, answer, ctx = {}) {
  if (answer?.stop_reason === "refusal") throw unusable("The AI declined to write this one. Try again, or change the wording.", { status: 422 });
  if (answer?.stop_reason === "max_tokens") throw unusable("The text is too long for the AI to finish in one go. Try a shorter part.", {});
  const text = (answer?.content || []).filter(part => part.type === "text").map(part => part.text).join("").trim();
  if (!text) throw unusable("The AI sent back an empty answer. Try again.");
  const out = readJson(text);
  if (out === undefined) throw unusable("The AI's answer couldn't be read. Try again.");
  const spec = TASKS[task];
  const cleaned = spec.clean(out && typeof out === "object" ? out : {}, ctx);
  if (!spec.ok(cleaned, ctx)) throw unusable("The AI's answer was incomplete. Try again.");
  return cleaned;
}

/** The JSON object in an answer: the whole text, else what sits between the first { and the last } (some models add a line). */
function readJson(text) {
  const bare = text.replace(/^```(?:json)?\s*|\s*```$/g, "");
  try { return JSON.parse(bare); } catch { /* try the braces */ }
  const start = bare.indexOf("{");
  const end = bare.lastIndexOf("}");
  if (start < 0 || end <= start) return undefined;
  try { return JSON.parse(bare.slice(start, end + 1)); } catch { return undefined; }
}

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const IMAGE_MAX_BYTES = 7 * 1024 * 1024;
/** Only a picture in the shop's own Storage bucket may be fetched (never an address the browser chose freely). */
function photoImageUrl(value, bucket) {
  let url;
  try { url = new URL(String(value || "")); } catch { return ""; }
  if (url.protocol !== "https:" || url.username || url.password || url.port || !bucket) return "";
  const b = encodeURIComponent(bucket);
  const ok = (url.hostname === "firebasestorage.googleapis.com" && url.pathname.startsWith(`/v0/b/${b}/o/`))
    || (url.hostname === "storage.googleapis.com" && url.pathname.startsWith(`/${b}/`));
  return ok ? url.href : "";
}
/** Downloads the picture for the photoAlt task with a size cap and a timeout. */
async function fetchPhoto(url, fetchImpl) {
  const ctrl = typeof AbortController === "function" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 15000) : null;
  try {
    const res = await fetchImpl(url, { redirect: "error", ...(ctrl ? { signal: ctrl.signal } : {}) });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const mimeType = String(res.headers?.get?.("content-type") || "").split(";")[0].trim().toLowerCase();
    if (!IMAGE_TYPES.has(mimeType)) throw new Error("not an image");
    if (Number(res.headers?.get?.("content-length")) > IMAGE_MAX_BYTES) throw new Error("too big");
    const bytes = Buffer.from(await res.arrayBuffer());
    if (!bytes.length || bytes.length > IMAGE_MAX_BYTES) throw new Error("too big");
    return { mimeType, data: bytes.toString("base64") };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** One draft. An answer that can't be used is asked for once more while there is time. */
async function write(task, input, ctx, { ask, deadline, now }) {
  const body = buildRequest(task, input, ctx);
  try {
    return parseResponse(task, await ask(body), ctx);
  } catch (err) {
    if (!err?.again || now() + SECOND_TRY_NEEDS_MS > deadline) throw err;
    return parseResponse(task, await ask(body), ctx);
  }
}

/**
 * The admin `aiWrite` action: `task` is one of TASKS and `input` its facts. Deps keep it testable:
 * readSettings → { voice, capDollars, off } (off = the owner's switch for all the website's AI), allow → rate limit, usage → deepseekUsageStore (shared with the Assistant).
 * `needsSettings` in an answer = the way on is in Settings › General › AI writing assistant.
 */
async function handleAiWrite(body, { readSettings, allow, usage, callAi = callDeepseek, fetchImpl = fetch, siteName = "", bucket = "", now = Date.now }) {
  const deadline = now() + ANSWER_WITHIN_MS;
  const task = body?.task;
  if (!Object.prototype.hasOwnProperty.call(TASKS, task)) return { status: 400, body: { error: "Unknown AI task." } };
  const input = body?.input && typeof body.input === "object" && !Array.isArray(body.input) ? body.input : {};
  if (task === "sectionDraft" && !draftSpec(input.type)) return { status: 400, body: { error: "That section can't be drafted with AI." } };
  if (task === "rewrite") {
    const format = input.format === "html" ? "html" : "plain";
    const text = String(input.text || "");
    if (text.length > REWRITE_MAX[format]) return { status: 400, body: { error: `This text is too long to rewrite in one go (over ${REWRITE_MAX[format]} characters). Split it, or rewrite a part at a time.` } };
    const problem = format === "html" ? richTextProblem(text) : "";
    if (problem) return { status: 400, body: { error: problem } };
  }
  const raw = task === "pageSeo" || task === "rewrite" || task === "sectionDraft";
  if (!TASKS[task].needs(raw ? input : bookFacts(input))) {
    const why = { pageSeo: "Write the page title or some text first.", rewrite: "There's no text to rewrite yet.", sectionDraft: "Say what the section should be about first." };
    return { status: 400, body: { error: why[task] || "Give the book a title first." } };
  }
  const photoUrl = task === "photoAlt" ? photoImageUrl(input.imageUrl, bucket) : "";
  if (task === "photoAlt" && !photoUrl) return { status: 400, body: { error: "Only photos uploaded to the shop can be described. Upload this photo again and retry." } };
  const settings = await readSettings();
  if (settings.off) return { status: 409, body: { error: AI_OFF } };
  if (!(await allow())) return { status: 429, body: { error: "That's a lot of AI requests in a short time. Wait a few minutes and try again." } };
  const ask = async request => {
    if (meterOf(await usage.read(), settings.capDollars, now()).rest) throw capError();
    return callAi({ body: request, onCost: usage.record, deadline, now });
  };
  let image = null;
  if (photoUrl) {
    try {
      image = await fetchPhoto(photoUrl, fetchImpl);
    } catch {
      return { status: 502, body: { error: "Couldn't open this photo to describe it. Try again, or upload it again." } };
    }
  }
  const ctx = {
    voice: settings.voice, siteName: clip(body?.siteName, 80) || siteName, input, ...(image ? { image } : {}),
    titleSuffix: Math.max(0, Math.min(40, Math.floor(Number(body?.titleSuffix)) || 0)),
  };
  try {
    return { status: 200, body: { ok: true, result: await write(task, input, ctx, { ask, deadline, now }) } };
  } catch (err) {
    if (!err?.friendly) throw err;
    return { status: err.status, body: { error: err.message, ...(err.rest ? { needsSettings: true } : {}) } };
  }
}

module.exports = { AI_OFF, write, TASKS, photoImageUrl, DRAFT_TYPES, REWRITE_HOW, REWRITE_MAX, HTML_TAGS, tokensOf, sanitizeHtml, richTextProblem, bookFacts, buildRequest, parseResponse, handleAiWrite, fitWords, fitPhrase, plainText };
