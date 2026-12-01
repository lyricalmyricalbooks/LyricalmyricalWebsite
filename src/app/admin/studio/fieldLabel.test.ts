import { describe, expect, it } from "vitest";
import { partFieldLabel, splitFieldLabel } from "./fieldLabel";
import { STYLE_GROUPS } from "./styleSchema";

describe("splitFieldLabel", () => {
  it("moves a trailing note into a hint", () => {
    expect(splitFieldLabel("Wordmark size (0 = automatic)")).toEqual({ title: "Wordmark size", hint: "0 = automatic" });
    expect(splitFieldLabel("Success (in stock, added)")).toEqual({ title: "Success", hint: "In stock, added" });
  });
  it("keeps nested brackets inside the hint", () => {
    expect(splitFieldLabel("Corner (cards (boxed) only)")).toEqual({ title: "Corner", hint: "Cards (boxed) only" });
  });
  it("leaves plain labels, mid-label brackets and tiny units alone", () => {
    expect(splitFieldLabel("Background")).toEqual({ title: "Background", hint: "" });
    expect(splitFieldLabel("Size (px)")).toEqual({ title: "Size (px)", hint: "" });
    expect(splitFieldLabel("A (b) c")).toEqual({ title: "A (b) c", hint: "" });
  });
  it("never leaves an empty title for any Studio setting", () => {
    for (const g of STYLE_GROUPS) for (const f of g.fields) expect(splitFieldLabel(f.label).title.length).toBeGreaterThan(0);
  });
});

describe("partFieldLabel", () => {
  it("drops the part's name", () => {
    expect(partFieldLabel("Newsletter button · Background")).toBe("Background");
  });
  it("still drops the part's name before a screen-size setting", () => {
    expect(partFieldLabel("Footer brand · Tablet Background")).toBe("Tablet Background");
  });
  it("keeps the subject when the last piece is a screen size", () => {
    expect(partFieldLabel("Card title size · desktop (0 = automatic)")).toBe("Card title size · desktop (0 = automatic)");
    expect(partFieldLabel("Title size · phone (0 = automatic, smaller than desktop)")).toContain("Title size");
  });
});
