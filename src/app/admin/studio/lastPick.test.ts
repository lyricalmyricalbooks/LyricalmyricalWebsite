// What is picked last always shows: the other choice for the same thing steps aside (lastPick.ts).
import { describe, expect, it } from "vitest";
import { lastPickShows } from "./lastPick";

describe("what you pick last shows", () => {
  const start = { transparentHeader: true, headerOnPhoto: "light", elementSchemes: { header: "scheme-accent", footer: "scheme-dark" } };
  it("a header colour takes over from the header's scheme, and leaves everything else alone", () => {
    const after = lastPickShows({ ...start, headerBg: "#fff" }, "headerBg", "#fff");
    expect(after.elementSchemes).toMatchObject({ footer: "scheme-dark" });
    expect(after.elementSchemes.header).toBeUndefined();
    expect([after.transparentHeader, after.headerOnPhoto]).toEqual([true, "light"]);
  });
  it("a colour set for the whole header ends the see-through header it would be hidden behind", () => {
    const after = lastPickShows(start, "elementSchemes.header", "scheme-accent");
    expect([after.transparentHeader, after.headerOnPhoto]).toEqual([false, ""]);
  });
  it("one small colour never takes a whole colour set away", () => {
    for (const key of ["footerDividerColor", "footerHeadingColor", "productPriceColor", "cartDrawerBorder"]) expect(lastPickShows(start, key, "#123456"), key).toBe(start);
  });
});
