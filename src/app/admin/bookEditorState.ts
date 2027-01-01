// Book editor state rules that are easy to get wrong. Pure; BookEditor.tsx uses them.
import { sameValue } from "./bookStockMerge";
import { catalogPublishIssues } from "./catalogPublishReview";
import { validIsbn } from "./catalogImport";
import { metricWeightValue } from "../features/site/metricWeight";
import { isLiveBook } from "../features/site/liveBook";
import { resolveProductRoutes } from "../features/site/productRoutes";
import { isHiddenPhoto, shownPhotos } from "../features/site/shownPhotos.mjs";
import { addOnProblems, bundleProblems, giftCardProblems, isBoxSet, isGiftCardProduct, productForSave, saleWindowProblem } from "./productExtras";

const DERIVED_CURRENCY = ["usdPrice", "eurPrice", "usdCostPrice", "eurCostPrice", "usdSalePrice", "eurSalePrice"];

/**
 * What the "Unsaved changes" check compares. Opening a book recalculates reference-only values
 * (USD/EUR figures from the CAD price while overrides are off, the stock total of editions, the default
 * shipping profile for a book without one); those are not edits, so they are left out.
 */
export function comparableForm(form: any, opts: { defaultProfileId?: string; initialProfileId?: string } = {}): any {
  if (!form) return form;
  const out: any = { ...form };
  if (!form.manualCurrencyOverrides) {
    for (const k of DERIVED_CURRENCY) delete out[k];
    if (Array.isArray(form.variants)) out.variants = form.variants.map((v: any) => { const { usdPrice, eurPrice, ...rest } = v || {}; return rest; });
  }
  if (Array.isArray(form.variants) && form.variants.length) delete out.stockLevel;
  if (!opts.initialProfileId && (!form.shippingProfileId || form.shippingProfileId === opts.defaultProfileId)) delete out.shippingProfileId;
  return out;
}

export function editorDirty(form: any, initial: any, opts: { defaultProfileId?: string; extraDirty?: boolean } = {}): boolean {
  if (opts.extraDirty) return true;
  if (!initial) return false;
  const o = { defaultProfileId: opts.defaultProfileId, initialProfileId: initial.shippingProfileId };
  return !sameValue(comparableForm(form, o), comparableForm(initial, o));
}

/**
 * Whether saving should show the publish review: when the book becomes published, or when a published book
 * has a blocking problem or a warning it did not have when the editor opened. Routine edits of a published
 * book save directly.
 */
export function needsPublishReview(form: any, loaded: any): boolean {
  if (form?.status !== "published") return false;
  if (!loaded || loaded.status !== "published") return true;
  const now = catalogPublishIssues(form);
  if (now.some(i => i.blocking)) return true;
  const before = new Set(catalogPublishIssues(loaded).map(i => i.key));
  return now.some(i => !before.has(i.key));
}

/** A warning (never blocking) for an ISBN whose length or check digit is wrong; "" when fine or blank. */
export function isbnWarning(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  const digits = raw.toUpperCase().replace(/[^0-9X]/g, "");
  if (![10, 13].includes(digits.length)) return "ISBNs are 10 or 13 characters long.";
  return validIsbn(digits) ? "" : "The check digit doesn't match — check for a typo. (It still saves.)";
}

/** Slug clash with another book in the loaded catalog (the URL would fall back to /books/<id>). */
export function slugClash(slug: string, id: string | undefined, catalog: any[]): string {
  const s = String(slug || "").trim().toLowerCase();
  if (!s) return "";
  const other = catalog.find(b => b.id !== id && String(b.slug || "").trim().toLowerCase() === s);
  return other ? `“${other.title || "Another book"}” already uses this web address.` : "";
}

/** The web address a title produces (lower case, letters and digits joined by dashes). */
export const slugifyTitle = (s: string) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/**
 * A published book's web address is frozen: shoppers, search engines and emailed links already use it. Only an
 * explicit "Change web address" action unlocks it; saving the new address then adds a URL redirect from the old one.
 */
export function slugLocked(stored: { status?: unknown; slug?: unknown } | null | undefined, unlocked = false): boolean {
  return !!stored && stored.status === "published" && !!String(stored.slug ?? "").trim() && !unlocked;
}

/** Whether typing a new title should also rewrite the web address (new or never-published books that follow the title). */
export function slugFollowsTitle(prev: { slug?: unknown; title?: unknown }, locked: boolean): boolean {
  if (locked) return false;
  const slug = String(prev?.slug ?? "");
  return !slug || slug === slugifyTitle(String(prev?.title ?? ""));
}

// ── Weight ───────────────────────────────────────────────────────

// Metric only. An older "1 lb" / "8 oz" value is shown as whole grams and saved that way (withMetricWeights).
export const WEIGHT_UNITS = ["g", "kg"] as const;
export type WeightUnit = typeof WEIGHT_UNITS[number];

/** "450 g" → { amount: "450", unit: "g" }; "1 lb" → { amount: "454", unit: "g" }; anything parseWeightGrams can't read is reported as `unreadable`. */
export function splitWeight(raw: unknown, fallbackUnit: WeightUnit = "g"): { amount: string; unit: WeightUnit; unreadable?: string } {
  const text = String(raw ?? "").trim();
  if (!text) return { amount: "", unit: fallbackUnit };
  const m = text.toLowerCase().match(/^([\d.]+)\s*(kg|g|lbs?|oz)?$/);
  if (!m || !Number.isFinite(parseFloat(m[1]))) return { amount: "", unit: fallbackUnit, unreadable: text };
  if (m[2] === "oz" || m[2]?.startsWith("lb")) return { amount: String(Math.round(parseFloat(m[1]) * (m[2] === "oz" ? 28.3495 : 453.592))), unit: "g" };
  return { amount: m[1], unit: (m[2] || "g") as WeightUnit };
}

/** The stored format the shipping engines read (shippingEngine.parseWeightGrams): "450 g", "0.5 kg", "" when blank. */
export function joinWeight(amount: string, unit: WeightUnit): string {
  const n = String(amount ?? "").trim();
  if (!n || !Number.isFinite(Number(n)) || Number(n) < 0) return "";
  return `${n} ${unit}`;
}

/** The book (and its editions) with any older lb/oz weight saved as whole grams; same object when nothing changes. */
export function withMetricWeights<T extends { weight?: unknown; variants?: unknown }>(book: T): T {
  const imperial = (w: unknown) => typeof w === "string" && /(lb|oz)/i.test(w) && metricWeightValue(w) !== w.trim();
  let out: any = book;
  if (imperial(book.weight)) out = { ...out, weight: metricWeightValue(book.weight) };
  if (Array.isArray(book.variants) && book.variants.some((v: any) => imperial(v?.weight))) {
    out = { ...out, variants: book.variants.map((v: any) => (imperial(v?.weight) ? { ...v, weight: metricWeightValue(v.weight) } : v)) };
  }
  return out;
}

// ── Fill from ISBN ───────────────────────────────────────────────

export interface IsbnFacts { title?: string; contributors?: string; pageCount?: number; publisher?: string; publishDate?: string; coverUrl?: string }

const isoDate = (raw: unknown): string => {
  const s = String(raw ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  // "May 3, 2001": a full day only (a year or month alone isn't a publication date to copy).
  if (!/[a-z]/i.test(s) || !/\b\d{1,2}\b/.test(s) || !/\d{4}/.test(s)) return "";
  const d = new Date(s);
  if (!Number.isFinite(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Open Library `api/books?jscmd=data` response. */
export function parseOpenLibrary(json: any, isbn: string): IsbnFacts | null {
  const rec = json?.[`ISBN:${isbn}`];
  if (!rec) return null;
  return {
    title: rec.title || undefined,
    contributors: (rec.authors || []).map((a: any) => a?.name).filter(Boolean).join(", ") || undefined,
    pageCount: Number(rec.number_of_pages) > 0 ? Number(rec.number_of_pages) : undefined,
    publisher: rec.publishers?.[0]?.name || undefined,
    publishDate: isoDate(rec.publish_date) || undefined,
    coverUrl: rec.cover?.large || rec.cover?.medium || undefined,
  };
}

/** Google Books `volumes?q=isbn:` response. */
export function parseGoogleBooks(json: any): IsbnFacts | null {
  const info = json?.items?.[0]?.volumeInfo;
  if (!info) return null;
  return {
    title: [info.title, info.subtitle].filter(Boolean).join(": ") || undefined,
    contributors: (info.authors || []).join(", ") || undefined,
    pageCount: Number(info.pageCount) > 0 ? Number(info.pageCount) : undefined,
    publisher: info.publisher || undefined,
    publishDate: isoDate(info.publishedDate) || undefined,
    coverUrl: (info.imageLinks?.thumbnail || "").replace(/^http:/, "https:") || undefined,
  };
}

/** Only the empty fields get the looked-up facts; says which were filled. The cover is a suggestion, never applied. */
export function fillEmpty(form: any, facts: IsbnFacts): { patch: Record<string, any>; filled: string[] } {
  const patch: Record<string, any> = {};
  const filled: string[] = [];
  const blank = (v: any) => v === undefined || v === null || String(v).trim() === "" || v === 0;
  const put = (key: string, label: string, value: any) => { if (value !== undefined && value !== "" && blank(form?.[key])) { patch[key] = value; filled.push(label); } };
  put("title", "title", facts.title);
  put("subtitle", "contributors", facts.contributors);
  put("pageCount", "page count", facts.pageCount);
  put("publisher", "publisher", facts.publisher);
  put("publishDate", "publication date", facts.publishDate);
  return { patch, filled };
}

export async function lookupIsbn(isbn: string, fetcher: typeof fetch = fetch): Promise<IsbnFacts | null> {
  const clean = String(isbn).toUpperCase().replace(/[^0-9X]/g, "");
  if (!clean) return null;
  try {
    const r = await fetcher(`https://openlibrary.org/api/books?bibkeys=ISBN:${clean}&format=json&jscmd=data`);
    if (r.ok) { const found = parseOpenLibrary(await r.json(), clean); if (found) return found; }
  } catch { /* fall back */ }
  try {
    const r = await fetcher(`https://www.googleapis.com/books/v1/volumes?q=isbn:${clean}`);
    if (r.ok) return parseGoogleBooks(await r.json());
  } catch { /* none */ }
  return null;
}

/**
 * Where a book lives on the shop: `/books/<slug>` exactly as the storefront resolves it (stored slug, else one made from
 * the title, else the book id on a clash: `resolveProductRoutes`) among the live books, with this copy swapped in.
 * "" when this copy isn't live.
 */
export function liveBookPath(catalog: any[], book: any, nowISO = new Date().toISOString()): string {
  if (!book || !isLiveBook(book, nowISO)) return "";
  const others = (Array.isArray(catalog) ? catalog : []).filter((b: any) => b && b.id !== book.id && isLiveBook(b, nowISO));
  const route = resolveProductRoutes([...others, book]).at(-1);
  return route?.slug ? `/books/${route.slug}` : "";
}

/** The redirect a save needs when a live book's shop address changed (Shopify's "Create a URL redirect"), else null. */
export function bookAddressMove(catalog: any[], before: any, after: any, nowISO = new Date().toISOString()): { from: string; to: string } | null {
  const from = liveBookPath(catalog, before, nowISO), to = liveBookPath(catalog, after, nowISO);
  return from && to && from !== to ? { from, to } : null;
}

/** Books › edit › Details › Publication date, as typed: "2024", "2024-5", "2024/05/14", "2024.05.14" → "2024",
 *  "2024-05", "2024-05-14". Blank stays blank. `ok: false` for anything else, or a day that doesn't exist, so the
 *  editor can say so instead of silently saving nothing (a browser date box drops a half-typed date). */
export function publishDateInput(raw: unknown): { ok: boolean; value: string } {
  const text = String(raw ?? "").trim();
  if (!text) return { ok: true, value: "" };
  const m = text.match(/^(\d{4})(?:[-/.](\d{1,2})(?:[-/.](\d{1,2}))?)?$/);
  if (!m) return { ok: false, value: text };
  const [, y, mo, d] = m;
  const year = Number(y);
  if (year < 1400 || year > 2200) return { ok: false, value: text };
  if (!mo) return { ok: true, value: y };
  const month = Number(mo);
  if (month < 1 || month > 12) return { ok: false, value: text };
  const mm = String(month).padStart(2, "0");
  if (!d) return { ok: true, value: `${y}-${mm}` };
  const day = Number(d);
  if (day < 1 || day > new Date(Date.UTC(year, month, 0)).getUTCDate()) return { ok: false, value: text };
  return { ok: true, value: `${y}-${mm}-${String(day).padStart(2, "0")}` };
}

// ── What every book editor starts from, checks and saves (the editor on a computer and the phone app) ────────

export type BookTab = "details" | "media" | "pricing" | "inventory" | "editions" | "addons" | "boxset" | "organize" | "more" | "seo";
/** A problem names the tab that fixes it, so a summary can jump there. */
export type BookProblem = { text: string; tab: BookTab; field?: string };
export const BOOK_FORMATS = ["Paperback", "Hardcover", "Special Edition", "Box Set", "Zine", "E-book (PDF)", "E-book (EPUB)", "Audiobook"];
export const isDigitalFormat = (format: unknown) => ["E-book (PDF)", "E-book (EPUB)", "Audiobook"].includes(String(format));

/** A book nobody has filled in yet. */
export const blankBook = (): any => ({
  title: "", subtitle: "", description: "", artistBio: "", isbn: "", barcode: "", sku: "",
  retailPrice: 0, usdPrice: 0, eurPrice: 0, costPrice: 0, usdCostPrice: 0, eurCostPrice: 0, stockLevel: 0,
  format: "Paperback", dimensions: "", weight: "", language: "English", status: "draft", shippingProfileId: "", authorId: "",
  isFeatured: false, photos: [], slug: "", isOnSale: false, salePrice: 0, usdSalePrice: 0, eurSalePrice: 0, manualCurrencyOverrides: false,
  categories: [], tags: [], variants: [], scheduleDate: "", publisher: "", publishDate: "", pageCount: 0, edition: "",
  chargeTax: true, trackInventory: true, allowBackorder: false, preorder: false, metaTitle: "", metaDescription: "",
  saleStartsAt: "", saleEndsAt: "", addOns: [], bundleItems: [],
});

/** A saved book as an editor's form: what it never had gets its default. Copied through JSON, so nothing of Firebase's own stays on it. */
export function bookForm(book: any): any {
  const list = (v: unknown) => (Array.isArray(v) ? v : []);
  return JSON.parse(JSON.stringify({
    ...blankBook(), ...book, photos: list(book.photos), variants: list(book.variants), categories: list(book.categories),
    tags: list(book.tags), addOns: list(book.addOns), bundleItems: list(book.bundleItems),
  }));
}

const rate = (rates: any, code: "USD" | "EUR") => rates?.[code] || (code === "USD" ? 0.73 : 0.67);
/** The USD and EUR figures kept beside each CAD one for reference, worked out at today's rate. The same form when none of them moved. */
export function referencePrices(form: any, rates: any): any {
  const next: any = { ...form };
  for (const [cad, usd, eur] of [["retailPrice", "usdPrice", "eurPrice"], ["costPrice", "usdCostPrice", "eurCostPrice"], ["salePrice", "usdSalePrice", "eurSalePrice"]]) {
    next[usd] = Number(((form[cad] || 0) * rate(rates, "USD")).toFixed(2));
    next[eur] = Number(((form[cad] || 0) * rate(rates, "EUR")).toFixed(2));
  }
  return DERIVED_CURRENCY.some((k) => next[k] !== form[k]) ? next : form;
}
/** The same for each edition. */
export const editionReferencePrices = (variants: any[], rates: any): any[] => variants.map((v) => ({
  ...v, usdPrice: Number((v.price * rate(rates, "USD")).toFixed(2)), eurPrice: Number((v.price * rate(rates, "EUR")).toFixed(2)),
}));

/** Everything that stops this form from being saved, listed together. */
export function bookProblems(form: any, { bookId, catalog }: { bookId?: string; catalog: any[] }): BookProblem[] {
  const found: BookProblem[] = [];
  const add = (tab: BookTab, ...texts: string[]) => texts.forEach((text) => found.push({ text, tab }));
  if (form.seoImage?.trim()) {
    try {
      if (new URL(form.seoImage.trim()).protocol !== "https:") add("seo", "Sharing image must use an HTTPS URL.");
    } catch { add("seo", "Sharing image must be a valid HTTPS URL."); }
  }
  if (!form.title.trim()) found.push({ text: "Book title is required.", tab: "details", field: "title" });
  const published = publishDateInput(form.publishDate);
  if (!published.ok) found.push({ text: "Publication date: use a year (2024) or a full date (2024-05-14).", tab: "details", field: "publishDate" });
  else if (form.preorder && published.value && published.value.length !== 10) found.push({ text: "Pre-orders need the full release day as the Publication date (2024-05-14).", tab: "details", field: "publishDate" });
  if (form.retailPrice < 0) add("pricing", "Retail price cannot be negative.");
  // An edition saved with a blank price would sell for $0.
  (form.variants || []).forEach((v: any, i: number) => {
    const p = v?.price;
    if (p === "" || p == null || !Number.isFinite(Number(p)) || Number(p) < 0) add("editions", `Edition ${v?.name || i + 1} needs a price (0 or more).`);
  });
  const giftCard = isGiftCardProduct(form);
  const boxSet = !giftCard && isBoxSet(form);
  if (form.isOnSale && !giftCard) { const sale = saleWindowProblem(form); if (sale) add("pricing", sale); }
  if (giftCard) add("editions", ...giftCardProblems(form));
  else if (boxSet) add("boxset", ...bundleProblems({ ...form, id: bookId }, (id) => catalog.find((b: any) => b.id === id)));
  else add("boxset", ...addOnProblems(form.addOns || []));
  if (form.manualCurrencyOverrides) {
    if (form.usdPrice < 0 || form.eurPrice < 0) add("pricing", "Override prices cannot be negative.");
    if (form.costPrice < 0 || form.usdCostPrice < 0 || form.eurCostPrice < 0) add("pricing", "Cost prices cannot be negative.");
    if (form.isOnSale && (form.usdSalePrice < 0 || form.eurSalePrice < 0)) add("pricing", "Sale prices cannot be negative.");
  }
  return found;
}

/** What a book still lacks before it is ready for the shop. */
export function bookChecklist(form: any): Array<{ label: string; ok: boolean; tab: BookTab; field?: string }> {
  return [
    { label: "Title", ok: !!form.title?.trim(), tab: "details", field: "title" },
    { label: "Description", ok: (form.description || "").trim().length >= 40, tab: "details", field: "description" },
    { label: "Cover image", ok: shownPhotos(form.photos || []).length > 0, tab: "media" },
    { label: "Price above $0", ok: (Number(form.retailPrice) || 0) > 0 || (form.variants || []).some((v: any) => (Number(v.price) || 0) > 0), tab: "pricing" },
    { label: "ISBN or SKU", ok: !!(form.isbn || form.sku), tab: "details", field: "isbn" },
    { label: "Category", ok: (form.categories || []).length > 0, tab: "organize" },
    { label: "Search description", ok: !!form.metaDescription, tab: "seo" },
  ];
}

/** The form as it is written: the date tidied, gift cards and box sets made whole (productExtras), metric weights. */
export const bookToSave = (form: any): any => withMetricWeights(productForSave({ ...form, publishDate: publishDateInput(form.publishDate).value }));

// ── Photos ───────────────────────────────────────────────────────

export const MAX_BOOK_PHOTOS = 50;
const withId = () => Math.random().toString(36).substr(2, 9);
/** A picture or video just added. `name`: the file's own name stands in until someone describes it. */
export const addedPhoto = (stored: any, name = "") => ({ ...stored, id: withId(), altText: name.replace(/\.[^.]+$/, "") });
/** The photo shown on the website again (no `hidden` key left behind). */
export const showPhoto = ({ hidden: _hidden, ...photo }: any) => photo;
/** The cover is the first photo, and the shop shows it. */
export const makeCover = (photos: any[], id: string) => { const p = photos.find((x) => x.id === id); return p ? [showPhoto(p), ...photos.filter((x) => x.id !== id)] : photos; };
export const turnPhoto = (photos: any[], id: string) => photos.map((p) => (p.id !== id ? p : isHiddenPhoto(p) ? showPhoto(p) : { ...p, hidden: true }));

// ── Editions ─────────────────────────────────────────────────────

export const newEdition = (form: any, rates: any): any => ({
  name: "", ...editionReferencePrices([{ price: form.retailPrice || 0 }], rates)[0], stock: 0, stockLevel: 0, photoUrl: "",
  sku: `${form.sku || "SKU"}-${(form.variants || []).length + 1}`, weight: form.weight || "", id: crypto.randomUUID(),
});
export const giftAmount = (n: number, rates: any): any => ({
  id: crypto.randomUUID(), name: `CA$${n}`, ...editionReferencePrices([{ price: n }], rates)[0], stock: 0, stockLevel: 0, photoUrl: "", sku: "", weight: "", digital: true,
});
/** The copy starts with no stock and no download file: stock and files belong to the original edition. */
export const copyEdition = (v: any): any => ({ ...v, id: crypto.randomUUID(), name: v.name ? `${v.name} (copy)` : "", sku: v.sku ? `${v.sku}-2` : "", stock: 0, stockLevel: 0, digitalFileName: "", digitalFilePath: "" });
