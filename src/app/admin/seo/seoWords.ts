// Promote › SEO › Did your changes help?: which words Google reads for each page, and the day they changed. Pure; kept
// small because every book and page save uses it (seoChangesStore.ts keeps the record).
import { bookMetadata, leadSentences, searchText } from "../../lib/bookSeo";
import { categoryNames, normalizeCategories } from "../../features/site/categoryMembership.mjs";
import { collectionIntro, collectionSearchListing } from "../../features/site/collectionIntro";
import { collectionSlug } from "../../features/site/collectionPath";
import { isLiveBook } from "../../features/site/liveBook";
import { pageDescription } from "../../features/site/pageBody";
import { getCopy } from "../../features/site/storeCopy";
import { addDays } from "../../lib/shopDay";

/** A page's Google words now. `was`: before this save, for a page the record doesn't know yet. Keys as in searchClimb.ts. */
export type WordsMark = { key: string; name: string; words: string; was?: string };
export type WordsChange = { key: string; name: string; /** Toronto day. */ day: string };
export type WordsRecord = { seen: Record<string, string>; changes: WordsChange[] };

/** Days counted on each side of a change. */
export const SPAN = 28;
const KEPT = 80, LONGEST = 400;
const join = (title: unknown, description: unknown) => `${title || ""}\n${description || ""}`.slice(0, LONGEST);

const wordsOfBook = (book: any) => { const m = bookMetadata(book); return join(m.title, m.description); };
export function bookMark(book: any, before?: any): WordsMark | null {
  if (!book?.id || !isLiveBook(book) || book.seoNoindex === true || book.productType === "giftCard") return null;
  return { key: `book:${book.id}`, name: String(book.title || "Untitled"), words: wordsOfBook(book), ...(before && isLiveBook(before) ? { was: wordsOfBook(before) } : {}) };
}
export function pageMark(page: any, before?: any): WordsMark | null {
  const words = (p: any) => join(searchText(p.seoTitle) || searchText(p.title), searchText(p.metaDescription) || pageDescription(String(p.body || "")));
  if (!page?.slug || page.status !== "published" || page.seoNoindex === true) return null;
  return { key: `page:${page.slug}`, name: String(page.title || page.slug), words: words(page), ...(before?.status === "published" ? { was: words(before) } : {}) };
}
/** The home page and the collections, whose words live in Studio and Settings. */
export function shopMarks(settings: any): WordsMark[] {
  const design = settings?.design || {}, categories = normalizeCategories(Array.isArray(design.categories) ? design.categories : []);
  return [
    { key: "/", name: "Home page", words: join(getCopy(design, "siteDefaultTitle"), String(settings?.info?.description || "").trim() || getCopy(design, "siteDefaultDescription")) },
    ...categories.filter((c: any) => c?.name).map((c: any): WordsMark => {
      const slug = collectionSlug(categoryNames(c)[0] || c.name), listing = collectionSearchListing(c);
      return { key: `collection:${slug}`, name: String(c.name), words: join(listing.title || c.name, listing.description || c.description || leadSentences(collectionIntro(design, slug, c))) };
    }),
  ];
}

/** The record with today's words in it; the same object when nothing is new. A page seen for the first time only starts
 *  being watched. New words within four weeks replace the earlier change, which can't be measured any more. */
export function recordWords(record: WordsRecord, marks: WordsMark[], day: string): WordsRecord {
  const seen = { ...record.seen };
  let changes = record.changes, moved = false;
  for (const m of marks) {
    const was = seen[m.key] ?? m.was;
    if (seen[m.key] === m.words) continue;
    seen[m.key] = m.words; moved = true;
    if (was === undefined || was === m.words) continue;
    changes = [{ key: m.key, name: m.name, day }, ...changes.filter(c => c.key !== m.key || addDays(c.day, SPAN) < day)];
  }
  return moved ? { seen, changes: changes.slice(0, KEPT) } : record;
}

export function cleanRecord(raw: any): WordsRecord {
  const seen = Object.fromEntries(Object.entries(raw?.seen || {}).filter((e): e is [string, string] => typeof e[1] === "string"));
  const changes = (Array.isArray(raw?.changes) ? raw.changes : []).filter((c: any) => c?.key && c?.name && /^\d{4}-\d{2}-\d{2}$/.test(c.day)).map((c: any) => ({ key: String(c.key), name: String(c.name), day: c.day }));
  return { seen, changes };
}
