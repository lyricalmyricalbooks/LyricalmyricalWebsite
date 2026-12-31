// SEO › Climb higher on Google (30 December 2026): the searches where the shop comes 5th to
// 20th, the page Google shows for each, and what that page still lacks. Only things Google says it reads: the words in
// the title and description, the words on the page, and links between pages. A step ticks itself once it is there. Pure.
import { artistDescription, bookCreators, bookMetadata, defaultBookTitle, leadSentences, searchText } from "../../lib/bookSeo";
import { sectionInWindow } from "../../lib/sectionWindow";
import { formatPageTitle } from "../../lib/seo";
import { studioHash } from "../../lib/studioLocation";
import { artistDirectory } from "../../features/site/artistPages.mjs";
import { categoryNames, normalizeCategories } from "../../features/site/categoryMembership.mjs";
import { collectionIntro, collectionSearchListing } from "../../features/site/collectionIntro";
import { collectionSlug } from "../../features/site/collectionPath";
import { descriptionParts, descriptionPlainText } from "../../features/site/descriptionLinks";
import { footerItems, namedFooterItems, namedGroups } from "../../features/site/footerNavigation";
import { isLiveBook } from "../../features/site/liveBook";
import { pageBodyText, pageDescription } from "../../features/site/pageBody";
import { findProduct, resolveProductRoutes } from "../../features/site/productRoutes";
import { resolveSharedBlocks } from "../../features/site/sharedBlocks";
import { getCopy } from "../../features/site/storeCopy";
import { bookTemplateSurface, categoryTemplateSurface, isAltSurface } from "../../features/site/templateAlternates";
import { resolveHref, type MenuItem } from "../../features/site/storeMenu";
import { hashForRoute } from "../adminRoute";
import type { Ga4Range, SearchConsoleAnswer } from "../googleAnalytics";

type Report = NonNullable<SearchConsoleAnswer["report"]>;
export type ClimbShop = { books: any[]; pages: any[]; design: any; /** Settings › General › Publisher description: the home page's description on Google when it has words. */ about?: string };
export type ClimbStep = { id: "words" | "page" | "link"; text: string; done: boolean };
/** Where the button goes: the book editor on one of its tabs, or a place in Studio or Settings. */
export type ClimbOpen = { bookId: string; tab: "seo" | "details" | "media" } | { hash: string };
export type Climb = {
  words: string; seen: number; place: number;
  /** Places moved up since the days before (below zero: down); 0 when it stayed or Google had nothing to compare. */
  moved: number;
  page: { key: string; kind: "home" | "book" | "page" | "collection" | "artist"; name: string; book?: any };
  steps: ClimbStep[]; done: boolean; open: ClimbOpen;
};

const DAYS = 90;
/** Google finishes counting a day two to three days later, so both halves stop there and hold only full days. */
const LAG = 3;
export function climbRange(now = Date.now()): Ga4Range {
  const at = (back: number) => new Date(now - back * 86_400_000).toISOString().slice(0, 10);
  return { startDate: at(LAG + DAYS - 1), endDate: at(LAG), prevStartDate: at(LAG + DAYS * 2 - 1), prevEndDate: at(LAG + DAYS) };
}

// ── Words ────────────────────────────────────────────────────────────────────────────────────────────────────────
const SMALL = new Set("a an and at by for from in is near of on or the to with de del della di du el il la le les".split(" "));
const plain = (word: string) => word.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const wordsOf = (text: string) => text.replace(/['’]s\b/gi, "").match(/[\p{L}\p{M}\p{N}]+/gu) || [];
const same = (a: string, b: string) => a === b || `${a}s` === b || a === `${b}s`;

/** The words of a search the text doesn't say yet, neighbours kept together: "tree planting", "photobook". A plural
 *  counts, and so do two words written as one ("photo book" / "photobook"). */
export function missingWords(asked: string, text: string): string[] {
  const own = wordsOf(asked), wanted = own.map(plain), said = wordsOf(text).map(plain);
  const pairs = said.slice(1).map((w, i) => said[i] + w);
  const has = (w: string) => said.some(s => same(s, w)) || pairs.some(p => same(p, w));
  const joined = (i: number) => i >= 0 && i + 1 < wanted.length && said.some(s => same(s, wanted[i] + wanted[i + 1]));
  const allSmall = wanted.every(w => SMALL.has(w));
  const gone = wanted.map((w, i) => (SMALL.has(w) && !allSmall ? null : !has(w) && !joined(i) && !joined(i - 1)));
  const runs: string[] = [];
  for (let i = 0; i < own.length; i++) {
    if (!gone[i]) continue;
    let end = i;
    for (let j = i + 1; j < own.length && gone[j] !== false; j++) if (gone[j]) end = j;
    runs.push(own.slice(i, end + 1).join(" "));
    i = end;
  }
  return runs;
}

/** "near me" is where the person is, never something a page should say. */
const askedFor = (search: string) => search.replace(/\b(near me|nearby)\b/gi, " ").replace(/\s+/g, " ").trim();

/** A search for the shop itself: it holds the name's most telling word, or nothing but words of the name. */
function isShopName(asked: string, name: string): boolean {
  const telling = [...wordsOf(name)].sort((a, b) => b.length - a.length)[0];
  return !!telling && (missingWords(telling, asked).length === 0 || missingWords(asked, name).length === 0);
}

const listWords = new Intl.ListFormat("en", { type: "conjunction" });
const quoted = (runs: string[]) => listWords.format(runs.map(r => `“${r}”`));

// ── Pages ────────────────────────────────────────────────────────────────────────────────────────────────────────
export type Found = {
  page: Climb["page"]; /** What Google reads: the title, and the description. */ title: string; description: string; /** What the owner calls the box they are typed in, when it has a name of its own. */ googleIn?: string;
  /** The words on the page, and what the owner calls that text; missing when only the Google words can be changed. */
  body?: { text: string; where: string }; /** Another page of the shop links here; missing when it always is. */ linked?: boolean;
  open: (next: ClimbStep["id"] | undefined) => ClimbOpen;
};
/** An artist's Google description is 160 letters, their books first. Past this many, the bio hardly fits, so its place on
 *  the page is what counts (Google picks its own lines from there). */
const INTRO_ROOM = 100;
const live = (x: any) => !!x && (!x.status || x.status === "published");
/** A link inside saved page or Studio content: an address right after a quote, a bracket or an equals sign. */
const LINK = /(?<=["'(=])(?:https?:\/\/[^\s"'<>/\\]+)?\/(?:books|page)\/[^\s"'<>?#&\\)]+/g;
const bare = (host: string) => host.toLowerCase().replace(/^www\./, "");
const decoded = (at: string) => { try { return decodeURIComponent(at); } catch { return at; } };

/** Reads saved Studio content the way the shop shows it: a section switched off or outside its dates counts for nothing, and a shared block
 *  counts in the places it is used. For JSON.stringify. */
function showing(design: any) {
  const shared = Array.isArray(design?.sharedBlocks) ? design.sharedBlocks : [];
  /** The blocks with their shared content in place, no longer marked as shared, so nothing is filled in twice. */
  const filled = (blocks: any[]) => JSON.parse(JSON.stringify(resolveSharedBlocks(blocks, shared), (key, v) => (key === "sharedBlockId" ? undefined : v)));
  return (_: string, v: any) => (v?.visible === false || (v?.settings && !sectionInWindow(v)) ? undefined : Array.isArray(v) && v.some(b => b?.sharedBlockId) ? filled(v) : v);
}

/** Settings that hold words a shopper reads. The others are colours, sizes, ids and addresses. */
const READS = /title|heading|text|label|body|content|copy|caption|quote|question|answer|description|eyebrow|tagline|intro|bio/i;
/** What a page shows (as PageView draws it): the sections that are on, and its own text unless Studio hides it. */
function pageShown(design: any, page: any): { sections: any[]; body: string } {
  const own = design?.[`page:${page.slug}`], saved: any[] = (own?.sections?.length ? own : design?.page)?.sections || [];
  const sections = JSON.parse(JSON.stringify(saved, showing(design))).filter(Boolean) as any[], isBody = (s: any) => s?.type === "PageContentSection";
  const body = own?.hidePageBody || saved.some(isBody) ? sections.some(s => isBody(s) && s.settings?.showBody !== false) : true;
  return { sections, body: body ? String(page.body || "") : "" };
}
function pageWordsShown(design: any, page: any): string {
  const { sections, body } = pageShown(design, page), said: string[] = [String(page.title || ""), body];
  const walk = (v: any, key: string) => {
    if (typeof v === "string") { if (READS.test(key) && !/^(#|\/|https?:)/.test(v)) said.push(v); }
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, Array.isArray(v) ? key : k);
  };
  for (const s of sections) walk(s.settings, "");
  return said.map(pageBodyText).join(" ");
}

/** Every book and page something else in the shop leads to: descriptions, pages, the menus and the shop's sections. */
function linkedAddresses({ books, pages, design }: ClimbShop, host: string): (address: string[], self: string) => boolean {
  const from = new Map<string, Set<string>>();
  const add = (to: string, by: string) => from.set(to, (from.get(to) || new Set<string>()).add(by));
  /** Only links into this shop: another website's address can end in the same words. */
  const to = (href: string, by: string) => {
    try {
      const url = new URL(href, `https://${host}`);
      if (bare(url.host) === bare(host)) add(decoded(url.pathname.replace(/\/+$/, "")), by);
    } catch { /* not an address */ }
  };
  const shown = showing(design);
  const read = (saved: unknown, by: string) => { for (const href of JSON.stringify(saved, shown).match(LINK) || []) to(href, by); };
  // Links someone wrote. The cards of other books under a book come by themselves, so they are not counted.
  for (const b of books.filter(b => isLiveBook(b))) for (const part of descriptionParts(`${b.description || ""}\n${b.artistBio || ""}`)) if (part.href) to(part.href, b.id);
  for (const p of pages.filter(live)) { read(pageShown(design, p), p.id); if (p.showInNav) add(`/page/${p.slug}`, "menu"); }
  const menu = (items: MenuItem[] | undefined) => { for (const i of Array.isArray(items) ? items : []) if (i && !i.hidden) { to(resolveHref(i), "menu"); menu(i.children); } };
  menu(design?.menus?.header); menu(namedGroups(design) ? namedFooterItems({ design }, pages) : footerItems({ design }, pages));
  // The pages' own sections were read with their page, so a page's link to itself never counts. A policy has no saved page.
  // An extra book or collection layout counts once something uses it.
  const used = new Set([...books.filter(b => isLiveBook(b)).map(b => bookTemplateSurface(design, b)), ...normalizeCategories(Array.isArray(design?.categories) ? design.categories : []).map((c: any) => categoryTemplateSurface(design, c))]);
  const rest = Object.fromEntries(Object.entries(design || {}).filter(([key]) => key !== "page" && (!isAltSurface(key) || used.has(key)) && !/^page:(?!policy-)/.test(key)));
  read({ ...rest, menus: undefined, sectionPresets: undefined, sharedBlocks: undefined }, "design");
  return (address, self) => address.some(at => [...(from.get(at) || [])].some(by => by !== self));
}

/** One reader for a whole report, so the shop's text is gone through once. */
export function pageFinder(shop: ClimbShop, host: string): (url: string) => Found | null {
  const { design } = shop, about = (shop.about || "").trim(), books = resolveProductRoutes(shop.books.filter(b => isLiveBook(b))) as any[];
  const linked = linkedAddresses(shop, host), artists = artistDirectory(books), categories = normalizeCategories(Array.isArray(design?.categories) ? design.categories : []);
  const name = getCopy(design, "siteName");
  return (url): Found | null => {
    let parts: string[];
    try { parts = new URL(url).pathname.split("/").filter(Boolean).map(decoded); } catch { return null; }
    const [kind, slug] = parts;
    if (!kind) {
      return {
        page: { key: "/", kind: "home", name: "Home page" }, title: getCopy(design, "siteDefaultTitle"), description: about || getCopy(design, "siteDefaultDescription"),
        // The same order as MainSite: Studio's default description only counts while the publisher description is empty.
        googleIn: about ? "the publisher description" : undefined,
        open: () => ({ hash: about ? hashForRoute({ tab: "settings", settingsTab: "general", subTab: "gs-details" }) : studioHash({ templateId: "heroPage", leftTab: "text", words: "site" }) }),
      };
    }
    if (!slug) return null;
    if (kind === "books") {
      const book = findProduct(books, slug) as any;
      if (!book || book.seoNoindex === true) return null;
      const meta = bookMetadata(book);
      const title = meta.exactTitle ? meta.title : formatPageTitle(design, defaultBookTitle(book, (t, author) => getCopy(design, "seoBookTitleByline", { title: t, author })));
      return {
        page: { key: `book:${book.id}`, kind: "book", name: String(book.title || slug), book },
        title, description: meta.description || getCopy(design, "seoBookDescription", { title: book.title }),
        body: { text: `${book.title || ""} ${book.subtitle || ""} ${bookCreators(book).join(" ")} ${descriptionPlainText(String(book.description || ""))}`, where: "in the book’s description" },
        linked: linked([`/books/${book.slug}`, `/books/${book.id}`], book.id),
        open: next => ({ bookId: String(book.id), tab: next === "page" ? "details" : "seo" }),
      };
    }
    if (kind === "page") {
      const page = shop.pages.find(p => live(p) && p.slug === slug);
      if (!page || page.seoNoindex === true) return null;
      return {
        page: { key: `page:${slug}`, kind: "page", name: String(page.title || slug) },
        title: formatPageTitle(design, searchText(page.seoTitle) || searchText(page.title)), description: searchText(page.metaDescription) || pageDescription(String(page.body || "")),
        body: { text: pageWordsShown(design, page), where: "on the page" },
        linked: linked([`/page/${slug}`], page.id),
        open: () => ({ hash: studioHash({ templateId: `page:${slug}`, leftTab: "pages" }) }),
      };
    }
    if (kind === "collections") {
      const category = categories.find((c: any) => categoryNames(c).some(n => collectionSlug(n) === slug.toLowerCase()));
      if (!category) return null;
      const called = String(category.name || slug), listing = collectionSearchListing(category), intro = collectionIntro(design, slug, category);
      return {
        page: { key: `collection:${slug}`, kind: "collection", name: called },
        title: formatPageTitle(design, listing.title || getCopy(design, "seoCollectionTitle", { category: called })),
        description: listing.description || category.description || leadSentences(intro) || getCopy(design, "seoCollectionDescription", { category: called }),
        body: { text: `${called} ${intro}`, where: "in the collection’s description" },
        open: () => ({ hash: studioHash({ templateId: "collectionPage", collectionSlug: collectionSlug(called), leftTab: "menus" }) }),
      };
    }
    if (kind === "artists") {
      const artist = artists.get(slug.toLowerCase());
      if (!artist) return null;
      // An artist's page is written by their books: its Google words are the names of the books, then the bio.
      const intro = getCopy(design, "artistPageIntro", { name: artist.name, shop: name, titles: artist.books.map((b: any) => b.title).join(", ") }), bio = searchText(descriptionPlainText(artist.bio));
      const book = artist.books.find((b: any) => String(b.artistBio || "").trim() === artist.bio && artist.bio) || artist.books[0];
      return {
        page: { key: `artist:${artist.slug}`, kind: "artist", name: artist.name, book },
        title: formatPageTitle(design, getCopy(design, "seoArtistTitle", { name: artist.name })), description: intro.length > INTRO_ROOM ? `${intro} ${bio}` : artistDescription(intro, bio),
        body: { text: `${intro} ${bio}`, where: "in the artist’s bio" },
        open: () => ({ bookId: String(book.id), tab: "details" }),
      };
    }
    return null;
  };
}

function stepsFor(asked: string, found: Found): ClimbStep[] {
  const steps: ClimbStep[] = [], google = missingWords(asked, `${found.title} ${found.description}`), { body, page } = found;
  // An artist's Google words come from the bio, so there is one place to write them, near its start.
  if (page.kind === "artist") steps.push({ id: "words", done: !google.length, text: google.length ? `Say ${quoted(google)} early in the artist’s bio` : "The artist’s page says it" });
  else steps.push({ id: "words", done: !google.length, text: google.length ? `Add ${quoted(google)} to ${found.googleIn || "its Google title or description"}` : "Its Google title or description says it" });
  if (body && page.kind !== "artist") {
    const missing = missingWords(asked, body.text);
    steps.push({ id: "page", done: !missing.length, text: !missing.length ? `Said ${body.where}` : google.length && quoted(missing) === quoted(google) ? `Say it ${body.where} too` : `Say ${quoted(missing)} ${body.where}` });
  }
  // Collections and artists are always linked from their own lists.
  if (found.linked !== undefined) steps.push({ id: "link", done: found.linked, text: found.linked ? "Another book or page links to it" : "Link to it in the text of another book or page" });
  return steps;
}

const hostOf = (url: string) => { try { return new URL(url).host; } catch { return ""; } };

/** Fewer than this in 90 days says nothing about a search yet. */
const MIN_SEEN = 10;

/** The searches worth climbing for, most seen first: work left before finished ones, and each page once before a second
 *  search for the same page. */
export function climbs(report: Report | undefined, shop: ClimbShop, max = 12): Climb[] {
  if (!report?.pageWords?.length) return [];
  const find = pageFinder(shop, hostOf(report.pageWords[0].page)), name = getCopy(shop.design, "siteName");
  const before = new Map((report.queriesBefore || []).map(q => [q.key, q.position]));
  const pagesFor = new Map<string, NonNullable<Report["pageWords"]>>();
  for (const row of report.pageWords) pagesFor.set(row.words, [...(pagesFor.get(row.words) || []), row]);
  const list = report.queries
    .map(q => ({ ...q, place: Math.round(q.position) }))
    .filter(q => q.impressions >= MIN_SEEN && q.place >= 5 && q.place <= 20)
    .sort((a, b) => b.impressions - a.impressions)
    .flatMap((q): Climb[] => {
      const asked = askedFor(q.key);
      if (!wordsOf(asked).length || isShopName(asked, name)) return [];
      let found: Found | null = null;
      for (const row of [...(pagesFor.get(q.key) || [])].sort((a, b) => b.impressions - a.impressions)) if ((found = find(row.page))) break;
      if (!found) return [];
      const steps = stepsFor(asked, found), was = before.get(q.key);
      return [{ words: q.key, seen: q.impressions, place: q.place, moved: was ? Math.round(was) - q.place : 0, page: found.page, steps, done: steps.every(s => s.done), open: found.open(steps.find(s => !s.done)?.id) }];
    });
  const seen = new Set<string>(), first = list.filter(c => !seen.has(c.page.key) && !!seen.add(c.page.key));
  return [...first, ...list.filter(c => !first.includes(c))].sort((a, b) => Number(a.done) - Number(b.done)).slice(0, max);
}
