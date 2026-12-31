import { describe, expect, it } from "vitest";
import type { DiffItem } from "./designDiff";
import { changeChips, whereChanged } from "./publishWords";

const part = (area: string, label: string, change: DiffItem["change"] = "changed") => ({ id: area + label, area, label, change, restore: { kind: "section" } }) as unknown as DiffItem;
const setting = (path: string, area: string, label: string) => ({ id: path, area, label, change: "changed", restore: { kind: "path", path } }) as unknown as DiffItem;

describe("what Publish says will change", () => {
  it("is a few plain words", () => {
    expect(changeChips([setting("copy.siteName", "Text & labels · Site", "Site name"), part("Home", "Newsletter “Join our list”", "added"), part("About", "Text")]))
      .toEqual(["Your shop name", "Newsletter added", "About: Text changed"]);
  });
  it("counts what doesn't fit, and a page with many changes is one line", () => {
    const pages = ["A", "B", "C", "D", "E", "F", "G", "H"].map(p => part(p, "Text"));
    const chips = changeChips(pages);
    expect(chips).toHaveLength(6);
    expect(chips[5]).toBe("and 3 more");
    expect(changeChips(["1", "2", "3", "4"].map(n => part("Home", `Text ${n}`)))).toEqual(["Home: 4 parts changed"]);
  });
  it("calls a part swapped for another of its kind one change", () => {
    expect(changeChips([part("Above the footer", "Newsletter “Join us”", "removed"), part("Above the footer", "Newsletter “Stay close”", "added")])).toEqual(["Above the footer: Newsletter changed"]);
    expect(changeChips([part("Home", "Newsletter", "removed"), part("Home", "Text", "added")])).toEqual(["Newsletter removed", "Text added"]);
  });
  it("names an own page, a page's own look and a shared thing as the owner knows them", () => {
    expect(changeChips([part("Page “about-us”", "Text")])).toEqual(["About us page: Text changed"]);
    expect(changeChips([setting("cartPage.x", "Cart", "Background (this page only)")])).toEqual(["Cart: its own look"]);
    expect(changeChips([setting("footerBg", "Footer", "Background"), setting("footerText", "Footer", "Text colour")])).toEqual(["Footer changed"]);
  });
  it("says where", () => {
    expect(whereChanged([part("Home", "Text")])).toBe("The Home page changed.");
    expect(whereChanged([part("Home", "Text"), setting("accent", "Theme settings · Colors", "Accent color")])).toBe("The Home page changed, and every page gets the new look.");
    expect(whereChanged([])).toBe("Change something on the page first.");
  });
});
