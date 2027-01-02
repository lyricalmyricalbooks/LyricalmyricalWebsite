// Another layout for a part that is already on the page (from Colophon's designer, 31 December 2026). Its words, photos, links and lists
// move into the new layout. What the new one has no place for waits on the section (`kept`), so going back brings all of it back,
// with the settings that layout had. Colours, spacing and motion belong to the part, so they stay whatever it looks like. Pure.
import { getBlockFields, getBlocksKey, getSectionFields, getSectionMeta, sectionFieldShows } from "../ThemeEditorExtensions";
import { resolveSharedBlocks, type Section, type SharedBlock } from "./studioModel";
import { designSettings, partDesigns, partType, type PartDesign } from "./partDesigns";
import type { ShopPhoto } from "./readySection";

type Names = Record<string, string>;
/** `values`: words and photos with no place in this layout. `looks`: the settings each other layout had when it was left. */
type Kept = { values?: Record<string, any>; looks?: Record<string, Record<string, any>> };
type KeepingSection = Section & { kept?: Kept };

const same = (...keys: string[]): Names => Object.fromEntries(keys.map(k => [k, k]));
const PHOTO = { photo: "imageUrl", photoAlt: "imageAlt", phonePhoto: "imageUrl__phone" };
const BUTTONS = same("ctaText", "ctaUrl"), SECOND = { secondText: "secondText", secondUrl: "secondUrl" }, SECOND_CTA = { secondText: "secondaryCtaText", secondUrl: "secondaryCtaUrl" };
const PAIR = { photo2: "secondImageUrl", photo2Alt: "secondImageAlt" };

/** Parts that hold the same things: what each thing is called in each of them. `item` is one row of the part's list. */
type Family = Record<string, { words: Names; item?: Names }>;
const FAMILIES: Family[] = [
  { // Words, with or without a photo
    PhotoOpeningSection: { words: { ...same("eyebrow", "title", "body"), ...BUTTONS, ...SECOND, ...PHOTO, ...PAIR } },
    BigIntroSection: { words: { ...same("eyebrow", "title", "body"), ...BUTTONS, ...SECOND } },
    ImageWithTextSection: { words: { ...same("eyebrow", "title", "body"), ...BUTTONS, ...PHOTO } },
    ColourBandSection: { words: { ...same("eyebrow", "title", "body", "quote", "quoteBy"), ...BUTTONS, ...SECOND, ...PHOTO } },
    ImageBannerSection: { words: { ...same("eyebrow", "title", "body"), ...BUTTONS, ...SECOND_CTA, ...PHOTO, phonePhoto: "mobileImageUrl" } },
    HeroSection: { words: { ...same("eyebrow", "title"), body: "subtitle", ...BUTTONS, ...SECOND_CTA, photo: "imageUrl", phonePhoto: "imageUrl__phone", small: "metaText" } },
    TextContentSection: { words: { ...same("eyebrow", "title", "subtitle"), body: "content" } },
  },
  { PraiseQuotesSection: { words: same("eyebrow", "title"), item: { ...same("quote"), by: "source", from: "publication", link: "linkUrl" } },
    TestimonialsSection: { words: same("title", "subtitle"), item: { ...same("quote"), by: "author", from: "role" } } },
  { FAQSection: { words: same("title", "subtitle"), item: { heading: "question", text: "answer" } },
    CollapsibleSection: { words: same("title", "subtitle"), item: { heading: "heading", text: "content" } } },
  { GallerySection: { words: same("title", "subtitle"), item: { photo: "imageUrl", photoAlt: "alt", link: "linkUrl" } },
    ImageCollageSection: { words: same("title"), item: { photo: "imageUrl", photoAlt: "alt", link: "linkUrl", caption: "caption" } } },
  { RichTextSection: { words: same("html") }, StorySection: { words: same("eyebrow", "title", "subtitle", "html", "quote", "notes") } },
  { FeatureGridSection: { words: same("title", "subtitle"), item: { heading: "title", text: "description", icon: "icon" } },
    MulticolumnSection: { words: same("title", "subtitle"), item: { heading: "title", text: "body", photo: "imageUrl", linkText: "linkText", link: "linkUrl", links: "links" } } },
];
/** Designs that change which books show, not how the part looks. */
const NOT_A_LAYOUT = new Set(["ProductShowcaseGridSection~newest", "ProductShowcaseGridSection~two", "LookbookSection~photos"]);
/** The most photos a layout draws. */
const SHOWS_AT_MOST: Record<string, number> = { ImageCollageSection: 6 };
/** In the owner's words, for what a layout has no place for. */
const SAID: Record<string, string> = {
  eyebrow: "small line", title: "heading", notes: "notes", subtitle: "line under the heading", body: "text", ctaText: "button", secondText: "second button", photo: "photo", photo2: "second photo", phonePhoto: "phone photo", quote: "quote", quoteBy: "name under the quote", small: "small line at the bottom",
};
const SAID_ITEM: Record<string, string> = { from: "publications", caption: "captions", icon: "icons", photo: "photos", linkText: "links", links: "links", link: "links" };

const familyOf = (type: string): Family | undefined => FAMILIES.find(f => type in f);
const filled = (v: unknown) => Array.isArray(v) ? v.length > 0 : typeof v === "string" ? v.trim() !== "" : v != null;

/** Every layout this part can have, its own kinds included, in one steady order; [] when there is nothing to choose between. */
export function partLayouts(registry: { type: string; label: string; description: string }[], section: Pick<Section, "type" | "settings">): PartDesign[] {
  const type = section.type, quote = section.settings.quote || (section as KeepingSection).kept?.values?.quote;
  const types = Object.keys(familyOf(type) || { [type]: 1 });
  const list = partDesigns(registry).filter(d => types.includes(d.type) && !NOT_A_LAYOUT.has(d.id)
    // Two colours is the one with a line someone said; without one it is Colour and a photo again.
    && (d.id !== "ColourBandSection~two" || quote || section.settings.layout === "two"));
  return list.length > 1 ? list.sort((a, b) => types.indexOf(a.type) - types.indexOf(b.type)) : [];
}

const defaultsOf = (type: string): Record<string, any> => getSectionMeta(type)?.defaults || {};
/** The settings that tell one type's layouts apart. */
const layoutKeys = (type: string, list: PartDesign[]) => [...new Set(list.filter(d => d.type === type).flatMap(d => Object.keys(d.settings)))];

/** The one setting that decides a type's layout; the ready designs' other settings only fine-tune it. */
const LAYOUT_KEYS = ["layout", "look"];
/** Its choices are in the pictures, so the part's own list of settings leaves it out. */
export const isLayoutKey = (key: string) => LAYOUT_KEYS.includes(key);

/** The layout a part has now: the ready one that fits best, or its type's plain one. */
export function layoutNow(section: Section, list: PartDesign[]): string {
  const start = defaultsOf(section.type), now = (key: string) => section.settings[key] || start[key], keys = layoutKeys(section.type, list), main = LAYOUT_KEYS.find(k => keys.includes(k));
  const fit = (d: PartDesign) => { const has = { ...start, ...d.settings }; return main && has[main] !== now(main) ? -1 : keys.filter(k => has[k] === now(k)).length; };
  return list.filter(d => d.type === section.type).map(d => ({ id: d.id, fit: fit(d) })).filter(d => d.fit >= 0).sort((a, b) => b.fit - a.fit)[0]?.id || section.type;
}

/** `imageUrl__focalX` belongs to `imageUrl`: whose setting a key is, and the rest of its name. The longest name wins. */
function owner(names: Names, key: string): [name: string, rest: string] | null {
  const hit = Object.entries(names).filter(([, k]) => key === k || key.startsWith(`${k}__`)).sort((a, b) => b[1].length - a[1].length)[0];
  return hit ? [hit[0], key.slice(hit[1].length)] : null;
}

type Fields = { key: string; kind: string }[];
const isHtml = (fields: Fields, key: string) => ["html", "richtext"].includes(fields.find(f => f.key === key)?.kind || "");
const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const asHtml = (text: string) => text.trim() ? text.trim().split(/\n{2,}/).map(p => `<p>${escape(p).replace(/\n/g, "<br>")}</p>`).join("") : "";
function asText(html: string): string {
  const spaced = html.replace(/<br\s*\/?>\n?/gi, "\n").replace(/<li\b[^>]*>/gi, "• ").replace(/<\/(p|div|h[1-6]|blockquote|ul|ol)>\s*(?=\S)/gi, "\n\n").replace(/<\/li>\s*(?=<li)/gi, "\n");
  return (new DOMParser().parseFromString(spaced, "text/html").body.textContent || "").replace(/\n{3,}/g, "\n\n").trim();
}

/** Under this name wait the bold and links of words that a layout shows as plain text. */
const RICH = "~formatted";
/** And under this one the word styles of words the layout has no place for. */
const STYLES = "~styles";

/** Moves one record's words and photos under their names in another layout. `waiting` is what was already put aside for it. */
function moveWords(record: Record<string, any>, waiting: Record<string, any>, from: Names, to: Names, fromFields: Fields, toFields: Fields) {
  const { [RICH]: rich = {}, [STYLES]: unworn = {}, ...put } = waiting, words: Record<string, any> = put, rest: Record<string, any> = {}, styles: Record<string, any> = Object.fromEntries(Object.entries(unworn).filter(([name]) => !(name in from))), own: Record<string, any> = {};
  // What the old layout has a place for is said there now, blank included; only the rest still waits.
  for (const key of Object.keys(words)) if (key.split("__")[0] in from) delete words[key];
  for (const [key, value] of Object.entries(record)) {
    if (key === "wordStyles") { for (const [k, v] of Object.entries(value || {})) { const name = owner(from, k)?.[0]; if (name) styles[name] = v; else own[k] = v; } continue; }
    const mine = owner(from, key);
    if (mine) words[mine[0] + mine[1]] = value; else rest[key] = value;
  }
  const out: Record<string, any> = { ...rest }, kept: Record<string, any> = {}, formatted: Record<string, { html: string; text: string }> = { ...rich };
  for (const [key, value] of Object.entries(words)) {
    const [name, ...tail] = key.split("__"), target = to[name], extra = tail.length ? `__${tail.join("__")}` : "";
    if (!target) { if (value !== undefined && value !== "") kept[key] = value; continue; }
    out[target + extra] = value;
    if (extra || typeof value !== "string" || !from[name]) continue;
    const was = isHtml(fromFields, from[name]), is = isHtml(toFields, target);
    if (was && !is) formatted[name] = { html: value, text: out[target] = asText(value) };
    // Words that were not touched as plain text get their own bold and links back.
    if (!was && is) { out[target] = formatted[name]?.text === value ? formatted[name].html : asHtml(value); delete formatted[name]; }
  }
  if (Object.keys(formatted).length) kept[RICH] = formatted;
  const wait = Object.entries(styles).filter(([name]) => !to[name]), worn = { ...own, ...Object.fromEntries(Object.entries(styles).filter(([name]) => to[name]).map(([name, v]) => [to[name], v])) };
  if (wait.length) kept[STYLES] = Object.fromEntries(wait);
  if (Object.keys(worn).length) out.wordStyles = worn;
  return { out, kept };
}

/** A layout made around a photo never arrives as an empty box: like a new part, it starts with the shop's own. */
function withPhotos(type: string, settings: Record<string, any>, photos: ShopPhoto[] = []) {
  const words = familyOf(type)?.[type].words || {}, out = { ...settings };
  [["photo", "photoAlt"], ["photo2", "photo2Alt"]].forEach(([name, alt], i) => {
    const key = words[name], photo = photos[i % (photos.length || 1)];
    if (!key || !photo || filled(out[key]) || !sectionFieldShows(type, key, out)) return;
    out[key] = photo.url;
    if (words[alt]) out[words[alt]] = photo.alt;
  });
  return out;
}

/** The part in another layout. The same part comes back when it already has it. */
export function withLayout(section: Section, id: string, list: PartDesign[], options: { shared?: SharedBlock[]; /** The shop's own, for a layout made around a photo this part never had. */ photos?: ShopPhoto[] } = {}): Section {
  const now = layoutNow(section, list), type = partType(id), family = familyOf(section.type);
  if (id === now || !list.some(d => d.id === id)) return section;
  const { kept: was = {}, ...own } = section as KeepingSection, looks: Record<string, Record<string, any>> = { ...was.looks }, s = section.settings;
  const leave = (keys: string[]) => { looks[now] = Object.fromEntries(keys.filter(k => s[k] !== undefined).map(k => [k, s[k]])); };
  if (type === section.type) {
    const keys = layoutKeys(type, list), back = looks[id], start = { ...defaultsOf(type), ...designSettings(id) };
    leave(keys); delete looks[id];
    return { ...own, settings: withPhotos(type, { ...s, ...Object.fromEntries(keys.map(k => [k, back && k in back ? back[k] : start[k]])) }, options.photos), kept: { ...was, looks } } as Section;
  }
  const from = family![section.type], to = family![type], fromFields = getSectionFields(section.type) as Fields, toFields = getSectionFields(type) as Fields;
  const listKey = getBlocksKey(section.type), look = fromFields.map(f => f.key).filter(k => !owner(from.words, k));
  leave(look);
  const { [listKey]: rows, ...rest } = Object.fromEntries(Object.entries(s).filter(([k]) => !look.includes(k)));
  const { out, kept } = moveWords(rest, was.values || {}, from.words, to.words, fromFields, toFields);
  const blank = Object.fromEntries(Object.values(to.words).filter(k => toFields.some(f => f.key === k)).map(k => [k, ""]));
  const lookStart = Object.fromEntries(Object.entries({ ...defaultsOf(type), ...designSettings(id) }).filter(([k]) => k !== getBlocksKey(type) && !owner(to.words, k)));
  const settings: Record<string, any> = { ...blank, ...lookStart, ...(looks[id] || {}), ...out };
  // A colour of its own is the part's, not the layout's.
  if (s.accentColor && toFields.some(f => f.key === "accentColor")) settings.accentColor = s.accentColor;
  if (to.item) settings[getBlocksKey(type)] = (Array.isArray(rows) ? resolveSharedBlocks(rows, options.shared) : []).map((row: any) => {
    // A linked block belongs to one kind of part, so it comes along as an ordinary copy.
    const { sharedBlockId: _link, kept: aside, ...record } = row;
    const moved = moveWords(record, aside || {}, from.item!, to.item!, getBlockFields(section.type) as Fields, getBlockFields(type) as Fields);
    return { ...moved.out, ...(Object.keys(moved.kept).length && { kept: moved.kept }) };
  });
  delete looks[id];
  return { ...own, type, settings: withPhotos(type, settings, options.photos), kept: { ...(Object.keys(kept).length && { values: kept }), looks } } as Section;
}

/** What shows on the page now, by what it is. */
function shown(section: Section): { words: Set<string>; items: Set<string>; rows: number } {
  const names = familyOf(section.type)?.[section.type], s = section.settings, rows: any[] = (s[getBlocksKey(section.type)] || []).filter((b: any) => !b?.hidden);
  const base = (k: string) => k.split("__")[0];
  return {
    words: new Set(Object.entries(names?.words || {}).filter(([, k]) => filled(s[k]) && sectionFieldShows(section.type, base(k), s)).map(([name]) => name)),
    items: new Set(Object.entries(names?.item || {}).filter(([, k]) => rows.some(b => filled(b?.[k]))).map(([name]) => name)),
    rows: Math.min(rows.length, SHOWS_AT_MOST[section.type] ?? Infinity),
  };
}
/** What was on the page and has no place in the new layout, in the owner's words; "" when all of it came along. */
export function leftWaiting(before: Section, after: Section): string {
  const a = shown(before), b = shown(after);
  const names = [...[...a.words].filter(n => !b.words.has(n)).map(n => SAID[n]), ...[...a.items].filter(n => !b.items.has(n)).map(n => SAID_ITEM[n]), a.rows > b.rows ? `last ${a.rows - b.rows === 1 ? "photo" : `${a.rows - b.rows} photos`}` : ""].filter(Boolean);
  const said = [...new Set(names)];
  return said.length > 1 ? `${said.slice(0, -1).join(", ")} and ${said[said.length - 1]}` : said[0] || "";
}
