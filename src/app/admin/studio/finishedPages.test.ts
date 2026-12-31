// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { getBlockFields, getBlocksKey, getSectionFields, getSectionMeta } from "../ThemeEditorExtensions";
import { FINISHED_PAGES, finishedPage, finishedPagesFor, samplesLeft } from "./finishedPages";
import { sectionStyleFields } from "./sectionStyleSchema";

const photos = Array.from({ length: 6 }, (_, i) => ({ url: `https://x.example/${i}.jpg`, alt: `Book ${i}` }));

describe("finished pages", () => {
  it("are drafts with a web address no other page has", () => {
    for (const f of FINISHED_PAGES) {
      const { page } = finishedPage(f, photos, [{ slug: f.slug }]);
      expect(page).toMatchObject({ title: f.title, slug: `${f.slug}-2`, status: "draft" });
    }
  });
  it("use only parts and settings the designer has", () => {
    for (const f of FINISHED_PAGES) for (const { type, settings } of finishedPage(f, photos, []).parts) {
      expect(getSectionMeta(type), type).toBeTruthy();
      const own = new Set([...getSectionFields(type).map(x => x.key), ...sectionStyleFields().map(x => x.key), getBlocksKey(type)]);
      for (const [, more] of f.parts.filter(([id]) => id.split("~")[0] === type)) for (const key of Object.keys(more || {})) expect(own.has(key), `${f.id} ${type}.${key}`).toBe(true);
      const block = new Set(getBlockFields(type).map(x => x.key));
      for (const item of settings[getBlocksKey(type)] || []) for (const key of Object.keys(item)) if (key !== "id") expect(block.has(key), `${f.id} ${type} row ${key}`).toBe(true);
    }
  });
  it("never show one photo twice on a page, and draw without photos", () => {
    for (const f of FINISHED_PAGES) {
      const used = finishedPage(f, photos, []).parts.flatMap(p => [p.settings.imageUrl, p.settings.layoutImage].filter(Boolean));
      expect(new Set(used).size).toBe(used.length);
      expect(finishedPage(f, [], []).parts).toHaveLength(f.parts.length);
    }
  });
  it("offer first the pages the website does not have", () => {
    const offer = finishedPagesFor([{ slug: "about" }, { slug: "stockists" }]);
    expect(offer.filter(f => f.have).map(f => f.id)).toEqual(["about", "stockists"]);
    expect(offer.at(-1)!.have && offer.at(-2)!.have).toBe(true);
  });
  it("count the sample words still on the page", () => {
    for (const f of FINISHED_PAGES) { const { page, parts } = finishedPage(f, photos, []); expect(samplesLeft(page, parts), f.id).toBeGreaterThan(2); }
    expect(samplesLeft({ body: "<p>We print in Toronto.</p>" }, [])).toBe(0);
  });
});
