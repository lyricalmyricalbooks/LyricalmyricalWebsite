import { describe, expect, it } from "vitest";
import { STYLE_GROUPS } from "../../admin/studio/styleSchema";
import { themeDefaults, withThemeDefaults } from "./themeDefaults";

const noir = { themeLibraryPreset: "lyricalmyrical-riso-noir" };

describe("what a look switches on by itself", () => {
  it("leaves every other design exactly as it was", () => {
    const plain = { themeLibraryPreset: "riso-press" };
    expect(withThemeDefaults(plain)).toBe(plain);
    expect(withThemeDefaults(undefined)).toBeUndefined();
  });
  it("never beats a saved choice, off and empty included", () => {
    const d: any = withThemeDefaults({ ...noir, mobileNavStyle: "tabs", pdpEditionBoxes: false, phoneMenuHighlight: "" });
    expect([d.mobileNavStyle, d.pdpEditionBoxes, d.phoneMenuHighlight, d.pdpSolidAdd]).toEqual(["tabs", false, "", true]);
  });
  it("only sets things the owner can change in Design", () => {
    const keys = new Set(STYLE_GROUPS.flatMap(g => g.fields.map(f => f.key)));
    expect(Object.keys(themeDefaults(noir)).filter(k => !keys.has(k))).toEqual([]);
  });
});
