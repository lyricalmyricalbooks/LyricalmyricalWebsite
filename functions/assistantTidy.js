// Tidying the book pages (docs/agent-notes/assistant.md › Tidying your book pages): which books on the website are missing
// their words, and a draft for each, written by the same writer as the book editor's Write with AI (aiWriter.js). A draft
// only waits for the owner's yes; they can change its words first (assistantActions.js reword).
const { write, plainText } = require("./aiWriter");

const AT_ONCE = 6;
const FEW = 30; // words
const REST = 90 * 86400000; // a book whose draft got a No is left alone this long
const SITE = "Lyricalmyrical Books";

const text = (value, max) => String(value ?? "").trim().slice(0, max);
const names = (list) => (Array.isArray(list) ? list : []).map((v) => text(typeof v === "string" ? v : v?.name ?? v?.title, 80)).filter(Boolean);
const wordsIn = (value) => plainText(value).split(/\s+/).filter(Boolean).length;

/** What this book's page lacks: "description", "short" (only a line or two), "searchTitle", "searchDescription". */
function lacks(book) {
  const n = wordsIn(book.description);
  return [n === 0 ? "description" : n < FEW ? "short" : "", text(book.metaTitle, 9) ? "" : "searchTitle", text(book.metaDescription, 9) ? "" : "searchDescription"].filter(Boolean);
}
/** The facts the writer gets, as the book editor sends them (src/app/admin/aiWriter.ts bookAiInput). */
const factsOf = (book) => ({
  title: book.title, author: book.authorName || book.subtitle, format: book.edition || book.format, editions: names(book.variants), categories: names(book.categories), tags: names(book.tags), publisher: book.publisher,
  publishDate: book.publishDate, pageCount: book.pageCount, language: book.language, description: book.description, preorder: book.preorder === true, comingSoon: book.comingSoon === true,
});
/** A description is only written from something: words there already, or at least two facts beside the title. */
const canDescribe = (book) => wordsIn(book.description) > 0 || [book.authorName || book.subtitle, book.edition || book.format, book.pageCount, names(book.categories).length, names(book.tags).length].filter(Boolean).length >= 2;

/**
 * Books on show whose pages lack words, worst first. `books` = [[id, book]], `left` = ids that already have a draft
 * waiting or got a No. A book the owner named is always looked at.
 */
function toTidy(books, { only = [], left = new Set() } = {}) {
  const named = only.map((v) => v.toLowerCase());
  const asked = ([id, b]) => named.includes(id.toLowerCase()) || named.includes(text(b.title, 200).toLowerCase());
  return books
    .filter(([id, b]) => b.productType !== "giftCard" && (named.length ? asked([id, b]) : b.status === "published" && !left.has(id)))
    .map(([id, book]) => ({ id, book, title: text(book.title, 200), lacks: lacks(book) }))
    .filter((r) => r.title && r.lacks.length)
    .map((r) => ({ ...r, mute: /description|short/.test(r.lacks[0]) && !canDescribe(r.book) }))
    .sort((a, b) => Number(a.mute) - Number(b.mute) || Number(/^(?:description|short)$/.test(b.lacks[0])) - Number(/^(?:description|short)$/.test(a.lacks[0])) || a.title.localeCompare(b.title));
}
const SAID = { description: "no description", short: "a very short description", searchTitle: "no search title", searchDescription: "no search description" };
const lackWords = (list) => { const said = list.map((l) => SAID[l]).join(", ").replace("no search title, no search description", "nothing written for Google"); return `${said[0].toUpperCase()}${said.slice(1)}`; };

/** The words one book lacks. deps: { ask(request) → the AI's answer, voice, deadline, now }. */
async function draftFor({ book, lacks: missing }, { ask, voice, deadline, now }) {
  const ctx = (input) => ({ voice, siteName: SITE, input });
  const run = (task, input) => write(task, input, ctx(input), { ask, deadline, now });
  const set = {};
  const facts = factsOf(book);
  if (/description|short/.test(missing[0])) set.description = facts.description = (await run("bookDescription", facts)).description;
  if (missing.some((m) => m.startsWith("search"))) {
    const seo = await run("bookSeo", facts);
    if (missing.includes("searchTitle")) set.metaTitle = seo.metaTitle;
    if (missing.includes("searchDescription")) set.metaDescription = seo.metaDescription;
  }
  return set;
}

module.exports = { toTidy, lacks, lackWords, draftFor, AT_ONCE, REST };
