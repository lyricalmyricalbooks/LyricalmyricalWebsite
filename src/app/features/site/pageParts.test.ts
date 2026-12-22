import { describe, expect, it } from "vitest";
import { composeParts, insertPoint, isPart, pageParts, PART_TYPE, withoutDefaultParts, withParts } from "./pageParts";

const sec = (id: string) => ({ id, type: "RichTextSection", visible: true, settings: {} });
const part = (p: string, surface = "storefront") => ({ id: `part-${surface}-${p}`, type: PART_TYPE, visible: true, settings: { part: p } });
const ids = (list: { id: string }[]) => list.map(s => s.id);

describe("built-in page parts", () => {
  it("draws an untouched page as before: shop sections above the grid, extras after the every-page sections", () => {
    const { head, tail } = composeParts("storefront", [sec("a")]);
    expect(ids(head)).toEqual(["a", "part-storefront-catalog"]);
    expect(ids(tail)).toEqual(["part-storefront-recent", "part-storefront-newsletter"]);
  });
  it("keeps an untouched book page's parts above its sections", () => {
    const { head, tail } = composeParts("productPage~special", [sec("a")]);
    expect(ids(head)).toEqual(["book", "related", "reviews", "recent"].map(p => `part-productPage~special-${p}`).concat("a"));
    expect(tail).toEqual([]);
  });
  it("follows the owner's order once a part is stored, keeping parts the list does not name", () => {
    const { head, tail } = composeParts("storefront", [part("catalog"), sec("a")]);
    expect(ids(head)).toEqual(["part-storefront-catalog", "a"]);
    expect(ids(tail)).toEqual(["part-storefront-recent", "part-storefront-newsletter"]);
  });
  it("drops a stored part the page does not have, and leaves pages without parts alone", () => {
    expect(ids(composeParts("cartPage", [part("nope"), sec("a")]).head)).toEqual(["a", "part-cartPage-checkout"]);
    expect(composeParts("page:about", [sec("a")])).toEqual({ head: [sec("a")], tail: [] });
    expect(pageParts("heroPage")).toEqual([]);
  });
  it("saves parts only when they have been moved", () => {
    const shown = withParts("storefront", [sec("a")]);
    expect(ids(withoutDefaultParts("storefront", shown))).toEqual(["a"]);
    const moved = [shown[1], shown[0], ...shown.slice(2)];
    expect(ids(withoutDefaultParts("storefront", moved))).toEqual(ids(moved));
    expect(withoutDefaultParts("storefront", moved).filter(isPart)).toHaveLength(3);
  });
  it("saves nothing extra when a section is added at its usual place", () => {
    const list = [sec("a"), sec("b"), part("catalog"), part("recent"), part("newsletter")];
    expect(ids(withoutDefaultParts("storefront", list))).toEqual(["a", "b"]);
  });
  it("never draws a part twice, and gives each page its own ids", () => {
    expect(ids(composeParts("cartPage", [part("checkout", "cartPage"), { ...part("checkout", "cartPage"), id: "copy" }]).head)).toEqual(["part-cartPage-checkout"]);
    const all = [...withParts("storefront", []), ...withParts("collectionPage", [])];
    expect(new Set(ids(all)).size).toBe(all.length);
  });
  it("adds sections above the grid or checkout form until the page is arranged, then at the bottom", () => {
    expect(insertPoint("storefront", withParts("storefront", [sec("a")]))).toBe(1);
    expect(insertPoint("cartPage", withParts("cartPage", []))).toBe(0);
    expect(insertPoint("productPage", withParts("productPage", []))).toBe(4);
    const moved = [part("newsletter"), part("catalog"), part("recent")];
    expect(insertPoint("storefront", moved)).toBe(3);
  });
});
