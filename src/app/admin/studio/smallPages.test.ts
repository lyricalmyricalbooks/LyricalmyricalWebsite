// What each choice in Studio › Artist page, All artists and Bookshops page writes, and that every word is behind one piece.
import { describe, expect, it } from "vitest";
import { choose, chosen, findPagePiece, pageColumns, pageLook, pagePieceHidden, pagePieces, pageViewOf, pageWords, setPageColumns, SMALL_PAGES, togglePagePiece } from "./smallPages";
import { COPY_SCHEMA } from "../../features/site/storeCopySchema";
import { REGION_GROUPS } from "../../features/site/storefrontRegions";
import { PREVIEW_STEPS } from "../../features/site/trade/tradePreview";
import { STATIC_SURFACES } from "../../features/site/designModel";
import { STYLE_GROUPS } from "./styleSchema";

const PAGES = Object.entries(SMALL_PAGES), regionIds = REGION_GROUPS.flatMap(g => g.regions);

it("every word of these pages is in exactly one place", () => {
  for (const copy of new Set(PAGES.map(([, p]) => p.copy))) for (const f of COPY_SCHEMA.filter(g => g.group === copy).flatMap(g => g.fields)) {
    const pages = PAGES.filter(([, p]) => p.copy === copy && (!p.only || p.only.test(f.key)));
    // Collections and custom pages have words in the same groups: those stay in Text & labels.
    if (!pages.length) { expect(PAGES.some(([, p]) => p.copy === copy && p.only), f.key).toBe(true); continue; }
    const places = pages.map(([id, p]) => {
      const layouts = p.layout.options.map(o => o.id);
      // Two pieces that are never on screen together may share words (the list of artists, drawn two ways).
      return { id, most: Math.max(...layouts.map(l => [p.words, ...pagePieces(p, { [p.layout.key]: l }).flatMap(x => x.words || [])].filter(re => re.test(f.key)).length)) };
    });
    expect(places.some(x => x.most === 1), f.key).toBe(true);
    expect(places.every(x => x.most <= 1), `${f.key} twice on ${places.find(x => x.most > 1)?.id}`).toBe(true);
  }
});

it("every place, screen and choice named here exists", () => {
  const settings = STYLE_GROUPS.flatMap(g => g.fields);
  for (const [surface, page] of PAGES) {
    expect(STATIC_SURFACES as readonly string[]).toContain(surface);
    for (const c of [page.layout, ...page.pieces.flatMap(x => x.choice || [])]) {
      const field: any = settings.find(f => f.key === c.key);
      const offered = field?.options.map((o: any) => o.value);
      if ("own" in c && c.own) for (const o of c.options) expect(offered, `${surface} ${o.id}`).toContain(o.id);
      else expect(offered, c.key).toEqual(c.options.map(o => o.id));
    }
    for (const x of page.pieces) {
      for (const r of x.regions || []) expect(regionIds.map(i => i.id), `${surface} ${x.id}`).toContain(r.id);
      // An eye is offered exactly where the page can do without the piece.
      if (x.regions) expect(!!x.fixed, `${surface} ${x.id}`).toBe(!!regionIds.find(i => i.id === x.regions![0].id)!.required);
      if (x.step) expect(surface === "tradePage" ? PREVIEW_STEPS.map(s => s[0] as string) : ["signin", "account", "empty", "books"]).toContain(x.step);
      expect(x.words ? pageWords(page, x.words).length : 1, `${surface} ${x.id} words`).toBeGreaterThan(0);
    }
  }
});

describe("what a choice writes", () => {
  it("a layout is the one shown after it is picked, and the first one leaves nothing behind", () => {
    for (const [surface, page] of PAGES) {
      for (const o of page.layout.options) expect(chosen(pageLook(choose({}, page.layout, o.id, surface), surface), page.layout)).toBe(o.id);
      const back = choose(choose({ keep: 1 }, page.layout, page.layout.options[1].id, surface), page.layout, "", surface);
      expect(pageLook(back, surface)[page.layout.key] ?? "").toBe("");
      expect(back[page.layout.key] ?? "").toBe("");
    }
  });
  it("an eye on one artist page leaves the other one alone", () => {
    const path = findPagePiece(SMALL_PAGES.artistPage, "path")!, d = togglePagePiece({}, "artistPage", path);
    expect([pagePieceHidden(pageLook(d, "artistPage"), path), pagePieceHidden(pageLook(d, "artistsPage"), path)]).toEqual([true, false]);
    expect(pagePieceHidden(pageLook(togglePagePiece(d, "artistPage", path), "artistPage"), path)).toBe(false);
    const name = findPagePiece(SMALL_PAGES.artistPage, "name")!;
    expect(togglePagePiece(d, "artistPage", name)).toBe(d);
  });
  it("more books in a row on a computer keep two on phones", () => {
    const page = SMALL_PAGES.artistPage, d = setPageColumns({}, "artistPage", "computer", 6);
    expect(pageColumns(page, pageLook({}, "artistPage"))).toEqual({ computer: 4, phone: 2 });
    expect(pageColumns(page, pageLook(d, "artistPage"))).toEqual({ computer: 6, phone: 2 });
    expect(pageColumns(page, pageLook(setPageColumns(setPageColumns({}, "artistPage", "phone", 1), "artistPage", "computer", 3), "artistPage"))).toEqual({ computer: 3, phone: 1 });
    expect(pageColumns(SMALL_PAGES.artistsPage, { artistsPageLayout: "names" })).toBeNull();
  });
});

it("a click on the page opens the piece it landed in", () => {
  const at = (surface: string, label: string, region?: string, look: any = {}) => pageViewOf({ label, region }, SMALL_PAGES[surface], look);
  expect(at("artistPage", "Artist page")).toBe("main");
  expect(at("artistPage", "Artist bio", "artistBio")).toBe("about");
  expect(at("artistPage", "Card title & price")).toBe("books");
  expect(at("artistsPage", "List of artists", "artistList", { artistsPageLayout: "rows" })).toBe("list");
  expect(at("tradePage", "Your order box", "tradeSummary")).toBe("order");
  expect(at("artistPage", "Newsletter")).toBeNull();
  expect(pageViewOf({ label: "Covers", region: "artistPhoto", pageView: "own" }, SMALL_PAGES.artistPage, {})).toBeNull();
});
