import { describe, expect, it } from "vitest";
import { readySection, shopPhotos } from "./readySection";
import { getSectionMeta } from "../ThemeEditorExtensions";

const photos = [{ url: "https://shop.example/a.jpg", alt: "Night Pages" }, { url: "https://shop.example/b.jpg", alt: "Paper Weather" }];

describe("a section as it arrives", () => {
  it("puts the shop's own photos in empty picture spots and says what they show", () => {
    const gallery: any = readySection("GallerySection", photos).settings;
    expect(gallery.items.every((i: any) => /shop\.example/.test(i.imageUrl))).toBe(true);
    const montage: any = readySection("PhotomontageSection", photos).settings;
    expect(photos.map(p => p.alt)).toContain(montage.items[0].alt);
    expect(new Set(montage.items.slice(0, 2).map((i: any) => i.imageUrl)).size).toBe(2);
    expect((readySection("ImageWithTextSection", photos).settings as any).imageUrl).toMatch(/shop\.example/);
    expect((readySection("ImageCollageSection", photos).settings as any).items).toHaveLength(3);
  });
  it("leaves words, logos and column text alone", () => {
    const row: any = readySection("RowSection", photos).settings;
    expect(row.items.filter((i: any) => i.kind !== "image").every((i: any) => !i.imageUrl)).toBe(true);
    for (const type of ["LogoListSection", "FAQSection"]) expect(readySection(type, photos).settings).toEqual(getSectionMeta(type)!.defaults);
  });
  it("is the plain section when the shop has no photos, and never changes the defaults", () => {
    readySection("GallerySection", photos);
    expect(readySection("GallerySection").settings).toEqual(getSectionMeta("GallerySection")!.defaults);
  });
  it("takes one photo of each published book", () => {
    expect(shopPhotos([{ title: "A", photos: [{ url: "https://x/1.jpg" }, { url: "https://x/2.jpg" }] }, { title: "B", status: "draft", photos: [{ url: "https://x/3.jpg" }] }, { title: "C" }]))
      .toEqual([{ url: "https://x/1.jpg", alt: "A" }]);
  });
});
