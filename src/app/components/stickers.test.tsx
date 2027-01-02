import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
import { describe, expect, it } from "vitest";
import { CLEAR, MAX_STICKERS, newSticker, placeSticker, Stickers, stickersOf } from "./stickers";
import { designUses, hasStickers } from "./touchKeys";

const star = { id: "s1", look: "star", words: "Last few", x: 92, y: 14 };
const draw = (settings: any, type = "ImageWithTextSection", edit = false) => renderToStaticMarkup(h(Stickers, { id: "a", type, settings, on: {}, edit } as any));

describe("stickers", () => {
  it("draw nothing until one is added, or while it has no words", () => {
    expect(draw({})).toBe("");
    expect(draw({ stickers: [{ ...star, words: "  " }] })).toBe("");
    // The designer still shows an empty one, so it can be found again.
    expect(draw({ stickers: [{ ...star, words: "" }] }, undefined, true)).toContain('data-sticker-id="s1"');
  });
  it("put the owner's words on the page as text", () => expect(draw({ stickers: [{ ...star, words: "<b>50% off</b>" }] })).toContain("&lt;b&gt;50% off&lt;/b&gt;"));
  it("read whatever was saved: places stay on the part, strange ones are left out", () => {
    const list = stickersOf("HeroSection", { stickers: [{ ...star, x: 400, y: -3, tilt: 900, color: "red;}x{" }, null, { id: "b", look: "blob" }, { look: "star" }] });
    expect(list).toEqual([{ id: "s1", look: "star", words: "Last few", x: 100, y: 0, tilt: 30 }]);
    expect(stickersOf("HeroSection", { stickers: "x" })).toEqual([]);
    expect(stickersOf("HeroSection", { stickers: Array.from({ length: 20 }, (_, i) => ({ ...star, id: `s${i}` })) })).toHaveLength(MAX_STICKERS);
    expect(stickersOf("PromoStripSection", { stickers: [star] })).toEqual([]);
  });
  it("move on phones apart from computers", () => {
    const [moved] = placeSticker([star], "s1", 10.04, 50, true)!;
    expect(moved).toMatchObject({ x: 92, y: 14, phoneX: 10, phoneY: 50 });
    expect(placeSticker([moved], "s1", 20, 30, false)![0]).toMatchObject({ x: 20, y: 30, phoneX: 10 });
    expect(placeSticker([star], "gone", 1, 1, false)).toBeNull();
    expect(placeSticker(undefined, "s1", 1, 1, false)).toBeNull();
  });
  it("never land on each other when several are added", () => {
    const list: any[] = [];
    for (let i = 0; i < MAX_STICKERS; i++) list.push(newSticker("label", list, `s${i}`));
    list.splice(1, 1); list.push(newSticker("label", list, "again"));
    expect(new Set(list.map(k => `${k.x} ${k.y}`)).size).toBe(MAX_STICKERS);
  });
  it("stay inside a part whose edge is cut, and are seen before the page is drawn", () => {
    expect(draw({ stickers: [star], edgeShape: "torn" })).toContain("data-inside");
    // A turned one reaches past its own box, so it keeps clear of the cut too.
    expect(draw({ stickers: [star], edgeShape: "torn" })).toContain(`top:calc(${CLEAR.em}em + ${CLEAR.px}px + `);
    expect(draw({ stickers: [star] })).not.toContain("data-inside");
    const design = (settings: any) => ({ "page:about": { sections: [{ id: "a", type: "HeroSection", settings }] } });
    expect(designUses(design({ stickers: [star] }), hasStickers)).toBe(true);
    expect(designUses(design({ stickers: [] }), hasStickers)).toBe(false);
  });
});
