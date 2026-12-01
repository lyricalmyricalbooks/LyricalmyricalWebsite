import { describe, expect, it } from "vitest";
import { partChangedCount, pasteLookWrites, readPartLook } from "./partLook";

const values = { newsletterButtonBackground: "#e8402a", newsletterButtonPaddingTop: 12, newsletterButtonVisible: false, newsletterButtonMobileBackground: "#000" };

describe("part look", () => {
  it("copies what the part draws at one screen size, never visibility", () => {
    expect(readPartLook(values, "newsletterButton", "desktop")).toEqual({ Background: "#e8402a", PaddingTop: 12 });
    // Phone has its own background and inherits the desktop padding.
    expect(readPartLook(values, "newsletterButton", "mobile")).toEqual({ Background: "#000", PaddingTop: 12 });
    expect(readPartLook(values, "newsletterButton", "tablet")).toEqual({ Background: "#e8402a", PaddingTop: 12 });
  });
  it("pastes onto the target and clears what the copy left empty", () => {
    const writes = pasteLookWrites({ Background: "#e8402a" }, "footerLinks", "desktop");
    expect(writes).toContainEqual({ path: "regions.footerLinksBackground", value: "#e8402a" });
    expect(writes).toContainEqual({ path: "regions.footerLinksPaddingTop", value: undefined });
    expect(writes.some(w => w.path.endsWith("Visible"))).toBe(false);
  });
  it("writes only settings the target has, at the screen size's own keys", () => {
    const writes = pasteLookWrites({ Background: "#fff", Columns: 3 }, "footerLinks", "tablet", ["Background", "PaddingTop"]);
    expect(writes).toContainEqual({ path: "regions.footerLinksTabletBackground", value: "#fff" });
    expect(writes.some(w => w.path.endsWith("Columns"))).toBe(false);
    expect(writes.some(w => w.path.endsWith("TabletPadding"))).toBe(true);
  });
  it("counts the part's own settings", () => {
    expect(partChangedCount(values, "newsletterButton", "desktop")).toBe(3);
    expect(partChangedCount({}, "x", "desktop")).toBe(0);
  });
});
