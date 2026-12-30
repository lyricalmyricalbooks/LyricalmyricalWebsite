import { describe, expect, it } from "vitest";
import { addFontFiles, closestWeight, factsFromName, readFontFacts, removeOwnFont, weightName, withOwnFonts } from "./fontFile";

const face = (weight: string, extra = {}) => ({ family: "Brandon", weight, italic: false, url: `https://f.example/${weight}.woff2`, file: `Brandon-${weight}.woff2`, ...extra });
const NAME = "Brandon (yours)";

describe("reading a font file", () => {
  it("takes the name, weight and slant from the file's name", () => {
    expect(factsFromName("BrandonGrotesque-BoldItalic.woff2")).toEqual({ family: "Brandon Grotesque", weight: "700", italic: true });
    expect(factsFromName("soehne_extra-light.woff")).toMatchObject({ weight: "200", italic: false });
    expect(factsFromName("Recoleta-SemiBold.otf")).toMatchObject({ family: "Recoleta", weight: "600" });
    expect(factsFromName("Fraunces-VariableFont_wght.ttf")).toMatchObject({ family: "Fraunces", weight: "100 900" });
    expect(factsFromName("my-type.woff2")).toEqual({ family: "my type", weight: "400", italic: false });
  });
  it("believes the file itself over its name", async () => {
    // The smallest TTF that says something: OS/2 (weight 500, italic) and a name table with the family.
    const family = "Real Name", name = new DataView(new ArrayBuffer(6 + 12 + family.length * 2));
    name.setUint16(2, 1); name.setUint16(4, 18); [3, 1, 0x409, 1, family.length * 2, 0].forEach((v, i) => name.setUint16(6 + i * 2, v));
    [...family].forEach((c, i) => name.setUint16(18 + i * 2, c.charCodeAt(0)));
    const os2 = new DataView(new ArrayBuffer(78)); os2.setUint16(4, 500); os2.setUint16(62, 1);
    const head = 12 + 32, file = new Uint8Array(head + 78 + name.byteLength), v = new DataView(file.buffer);
    v.setUint32(0, 0x00010000); v.setUint16(4, 2);
    [["OS/2", head, 78], ["name", head + 78, name.byteLength]].forEach(([t, at, size], i) => { [...(t as string)].forEach((c, k) => v.setUint8(12 + i * 16 + k, c.charCodeAt(0))); v.setUint32(12 + i * 16 + 8, at as number); v.setUint32(12 + i * 16 + 12, size as number); });
    file.set(new Uint8Array(os2.buffer), head); file.set(new Uint8Array(name.buffer), head + 78);
    expect(await readFontFacts(file.buffer, "download-3.ttf")).toEqual({ family: "Real Name", weight: "500", italic: true });
  });
});

describe("a design's own fonts", () => {
  it("files of one family are one font, and the same weight is replaced", () => {
    let d = addFontFiles({}, [face("700"), face("400")]);
    d = addFontFiles(d, [face("400", { url: "https://f.example/new.woff2" }), face("400", { italic: true })]);
    expect(d.ownFonts).toHaveLength(1);
    expect(d.ownFonts[0].files.map((f: any) => [f.weight, !!f.italic, f.url.includes("new")])).toEqual([["400", false, true], ["400", true, false], ["700", false, false]]);
    expect(closestWeight(d.ownFonts[0], 800)).toBe(700);
    expect(closestWeight({ name: NAME, files: [{ url: "u", weight: "100 900" }] }, 800)).toBe(800);
  });
  it("is offered by every font setting, and by no other", () => {
    const fonts = [{ name: NAME, files: [] }], options = [{ value: "", label: "Same as heading font" }, { value: "Inter", label: "Inter" }];
    expect(withOwnFonts("cardTitleFont", options, fonts).map(o => o.value)).toEqual(["", NAME, "Inter"]);
    expect(withOwnFonts("headingFontOverride", options, fonts)).toHaveLength(3);
    expect(withOwnFonts("buttonStyle", options, fonts)).toBe(options);
  });
  it("removing it gives everything that used it the website's own letters back", () => {
    const d = { ...addFontFiles({}, [face("400")]), headingFont: NAME, bodyFont: "Inter", themeBase: { look: { headingFont: "Anton" } },
      heroPage: { sections: [{ id: "a", type: "HeroSection", settings: { titleFont: NAME, title: "Hi" } }] } };
    const next = removeOwnFont(d, NAME);
    expect(next.ownFonts).toBeUndefined();
    expect(next.headingFont).toBe("Anton");
    expect(next.heroPage.sections[0].settings).toEqual({ title: "Hi" });
    expect(JSON.stringify(next)).not.toContain("yours");
  });
  it("says a weight in words", () => { expect([weightName("700", true), weightName("400", true), weightName("100 900")]).toEqual(["Bold italic", "Italic", "Every weight"]); });
});
