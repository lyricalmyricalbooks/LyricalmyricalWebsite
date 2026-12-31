// A section as it arrives on the page (30 December 2026): its own starting words, with the shop's own book photos in the empty picture
// spots. The picture on its Add card, the try-out on the page and the section that is added are the same one.
import { getBlockFields, getBlocksKey, getSectionFields, getSectionMeta } from "../ThemeEditorExtensions";
import { designSettings, partType } from "./partDesigns";
import { makeSection, type Section } from "./studioModel";

export type ShopPhoto = { url: string; alt: string };
/** Other people's logos and faces are never a book's photo. */
const NO_PHOTOS = new Set(["LogoListSection", "TeamSection"]);

/** One photo of each published book, in the shop's own order. */
export function shopPhotos(books: any[], max = 12): ShopPhoto[] {
  const out: ShopPhoto[] = [];
  for (const book of books || []) {
    const photo = (book?.photos || []).find((p: any) => typeof p?.url === "string" && p.url && !p.url.startsWith("blob:"));
    if (book?.status && book.status !== "published" || !photo || out.some(p => p.url === photo.url)) continue;
    out.push({ url: photo.url, alt: photo.altText || book.title || "" });
    if (out.length === max) break;
  }
  return out;
}

/** `design`: a kind of section ("TeamSection"), or one of its ready designs ("TeamSection~round", partDesigns.ts). */
export function readySection(design: string, photos: ShopPhoto[] = []): Section {
  const type = partType(design);
  const section = makeSection(type, { ...getSectionMeta(type)?.defaults, ...designSettings(design) });
  if (!photos.length || NO_PHOTOS.has(type)) return section;
  // Always the same photos for the same section, and not the same first one for all of them.
  let next = [...type].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7) % photos.length;
  const fill = (record: any, altKey?: string) => {
    const photo = photos[next++ % photos.length];
    return { ...record, imageUrl: photo.url, ...(altKey ? { [altKey]: photo.alt } : {}) };
  };
  const altKey = (fields: { key: string }[]) => ["alt", "imageAlt"].find(k => fields.some(f => f.key === k));
  const settings: any = section.settings, fields = getSectionFields(type), blockFields = getBlockFields(type), key = getBlocksKey(type);
  if (fields.some(f => f.key === "imageUrl") && !settings.imageUrl) section.settings = fill(settings, altKey(fields));
  if (blockFields.some(f => f.key === "imageUrl") && Array.isArray(settings[key])) {
    const items = settings[key].length || type !== "ImageCollageSection" ? settings[key] : [{}, {}, {}];
    const takes = (item: any) => !item.imageUrl && (item.kind || item.type || "image") === "image";
    section.settings = { ...section.settings, [key]: items.map((item: any) => takes(item) ? fill(item, altKey(blockFields)) : item) };
  }
  if (fields.some(f => f.key === "secondImageUrl") && !settings.secondImageUrl) {
    const second = fill({});
    section.settings = { ...section.settings, secondImageUrl: second.imageUrl };
  }
  return section;
}
