// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { arrived } from "./pageCamera";
import { newProblems, pagesToCheck } from "./publishCheck";

const f = (id: string, title = "t"): any => ({ id, title, detail: "", category: "contrast", severity: "issue", count: 1, owner: null });
const home = { id: "heroPage", label: "home page" }, shop = { id: "storefront", label: "shop page" };

describe("what changes make worse, before publishing", () => {
  it("says only what the live website doesn't already have", () => {
    expect(newProblems([{ page: home, on: "computer", draft: [f("contrast:a"), f("heavy:x")], live: [f("contrast:a"), f("heavy:x")] }])).toEqual([]);
    const [one] = newProblems([{ page: home, on: "computer", draft: [f("contrast:a"), f("contrast:b", "Hard to read: “Winter sale”")], live: [f("contrast:a")] }]);
    expect(one.text).toBe("“Winter sale” is hard to read on your home page.");
  });
  it("says a thing once, and names the phone when it is only there", () => {
    const both = newProblems([{ page: home, on: "computer", draft: [f("contrast:b", "Hard to read: “Sale”")], live: [] }, { page: home, on: "phone", draft: [f("contrast:b", "Hard to read: “Sale”"), f("wide:")], live: [] },
      { page: shop, on: "phone", draft: [f("contrast:b", "Hard to read: “Sale”")], live: [] }]);
    expect(both.map(p => p.text)).toEqual(["“Sale” is hard to read on your home page.", "Your home page on a phone is wider than the screen, so shoppers have to scroll sideways."]);
  });
  it("looks at the changed pages first, and the three main ones after a change to the whole look", () => {
    const all = ["accountPage", "productPage", "aboutPage", "heroPage", "storefront"].map(id => ({ id }));
    expect(pagesToCheck(all, t => t.id === "aboutPage", false).map(t => t.id)).toEqual(["aboutPage"]);
    expect(pagesToCheck(all, t => t.id === "aboutPage", true).map(t => t.id)).toEqual(["aboutPage", "heroPage", "storefront", "productPage"]);
    expect(pagesToCheck(all, () => true, true, 2).map(t => t.id)).toEqual(["heroPage", "storefront"]);
  });
  it("looks at parts still waiting to fade in, and leaves them as they were", () => {
    document.body.innerHTML = '<div id="a" style="opacity: 0; transform: translateY(20px)">x</div><div id="b" style="opacity: 0.5">y</div>';
    const a = document.getElementById("a")!, b = document.getElementById("b")!;
    expect(arrived(document, () => [a.style.opacity, a.style.transform, b.style.opacity])).toEqual(["1", "none", "0.5"]);
    expect([a.style.opacity, a.style.transform]).toEqual(["0", "translateY(20px)"]);
  });
});
