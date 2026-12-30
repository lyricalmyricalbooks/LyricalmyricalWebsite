import { describe, expect, it } from "vitest";
import { DESIGN_FORMAT, designFormatOf, upgradeDesign } from "./designFormat";
import { normalizeDesign } from "../../admin/studio/studioModel";
import { diffDesigns } from "../../admin/studio/designDiff";
import { compactDesign } from "./designModel";

describe("the version number on saved designs", () => {
  it("numbers an older design and changes nothing else in it", () => {
    const old = { accentColor: "#123456", heroPage: { sections: [{ id: "a", type: "HeroSection", settings: {} }] } };
    const before = JSON.stringify(old);
    expect(designFormatOf(old)).toBe(0);
    expect(upgradeDesign(old)).toEqual({ ...old, designFormat: DESIGN_FORMAT });
    expect(JSON.stringify(old)).toBe(before);
  });
  it("gives back the very same object when the design is already in today's shape", () => {
    const now = upgradeDesign({ accentColor: "#123456" });
    expect(upgradeDesign(now)).toBe(now);
  });
  it("leaves a design from a newer version alone", () => {
    const newer = { designFormat: DESIGN_FORMAT + 3, accentColor: "#123456" };
    expect(upgradeDesign(newer)).toBe(newer);
    expect(normalizeDesign(newer).designFormat).toBe(DESIGN_FORMAT + 3);
  });
  it("ignores a number that isn't one", () => {
    for (const designFormat of ["1", -1, 0.5, null, NaN]) expect(designFormatOf({ designFormat })).toBe(0);
  });
  it("Studio numbers every design it holds, and the starting design can't number an old one by accident", () => {
    expect(normalizeDesign({}).designFormat).toBe(DESIGN_FORMAT);
    expect(normalizeDesign({ accentColor: "#123456" }, { designFormat: 99 }).designFormat).toBe(DESIGN_FORMAT);
  });
  it("is never listed as a change, and a page can't carry its own", () => {
    expect(diffDesigns({ accentColor: "#123456" }, { accentColor: "#123456", designFormat: 1 }, { templates: [] } as any)).toEqual([]);
    expect(compactDesign({ designFormat: 1, storefront: { designFormat: 1, sections: [] } }).design.storefront).toEqual({ sections: [] });
  });
});
