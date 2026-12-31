import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { bookOnWebsite, forBook, keptIn, ORDER_ON_WEBSITE, OUTSIDE_STUDIO, readPlace, shownOnWebsite, WEBSITE_LINKS } from "./websiteLinks";
import { NAV } from "./riso/nav";
import { keysOf } from "./studio/topicSpec";
import { STYLE_TOPICS } from "./studio/styleTopics";
import { parseStudioLocation, studioHash, type SettingAddress } from "../lib/studioLocation";

const pages = new Set(NAV.flatMap((n) => [n.id, ...(n.children || []).map((c) => `settings/${c.id}`)]).map((p) => readPlace(p)!.page));
const source = readdirSync(join(__dirname), { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".tsx")).map((f) => readFileSync(join(__dirname, f), "utf8")).join("\n");
const exists = (at: SettingAddress) => {
  const [group, topic, key] = at.split("/"), spec = STYLE_TOPICS[group]?.find((t) => t.id === topic);
  expect(spec, at).toBeTruthy();
  if (key) expect(keysOf(spec!), at).toContain(key);
};

describe("the admin and Studio, both ways", () => {
  it("names only admin pages and cards that exist", () => {
    for (const { place } of [...WEBSITE_LINKS, ...OUTSIDE_STUDIO]) {
      const at = readPlace(place);
      expect(at && pages.has(at.page), place).toBe(true);
      if (at?.anchor) expect(source.includes(`"${at.anchor}"`), place).toBe(true);
    }
  });
  it("names only settings that exist, each as a link Studio opens", () => {
    for (const s of WEBSITE_LINKS.flatMap((c) => c.shown)) {
      if ("at" in s) { exists(s.at); expect(parseStudioLocation(studioHash({ setting: s.at }))).toEqual({ setting: s.at, leftTab: "style" }); }
      else expect(parseStudioLocation(studioHash(s.to)), s.label).toEqual(s.to);
    }
  });
  it("sends one page of settings to one place", () => {
    const loud = WEBSITE_LINKS.flatMap((c) => c.shown.flatMap((s) => ("at" in s && !s.quiet ? [s.at] : [])));
    expect(new Set(loud).size).toBe(loud.length);
  });
  it("points only where most of the settings on a page belong", () => {
    expect(keptIn(["productPage/delivery", "productPage/delivery"])?.place).toBe("settings/shipping");
    expect(keptIn(["productPage/delivery", "productPage/layout"])).toBeNull();
    expect(keptIn([undefined, "productPage/delivery"])).toBeNull();
    expect(keptIn([])).toBeNull();
  });
  it("lists where a page shows, each line once and only on the part that holds it", () => {
    expect(shownOnWebsite(readPlace("settings/shipping")!.page).map((s) => s.to.setting)).toContain("cartDrawer/freeShip");
    for (const p of pages) { const labels = shownOnWebsite(p).map((l) => l.label); expect(new Set(labels).size, p).toBe(labels.length); }
    const general = readPlace("settings/general")!.page;
    expect(shownOnWebsite(general).map((l) => l.label)).toEqual(["Coming-soon page"]);
    expect(shownOnWebsite(general, readPlace("settings/general/details")!.subTab).map((l) => l.label)).toContain("Policy links in the footer");
    expect(shownOnWebsite(general, readPlace("settings/general/tools")!.subTab)).toEqual([]);
  });
  it("leads one book to its own page and to what it shows there", () => {
    const every = bookOnWebsite({ slug: "salt-road", status: "published", variants: [{}, {}], description: "Soft", isOnSale: true }, [{ name: "Zines", slug: "zines" }], true);
    expect(every).toHaveLength(8);
    for (const { label, to } of every) {
      if (to.setting) exists(to.setting);
      expect(parseStudioLocation(studioHash(to)), label).toMatchObject(to);
    }
    expect(bookOnWebsite({ slug: "salt-road", status: "published" }).map((l) => l.label)).toEqual(["This book’s page", "How its photos show", "How its price shows"]);
    expect(bookOnWebsite({ slug: "salt-road", status: "draft" })).toEqual([]);
    expect(bookOnWebsite(null)).toEqual([]);
  });
  it("opens the book itself while its page is shown", () => {
    const price = keptIn(["productCard/price"]), shipping = keptIn(["productPage/delivery"]);
    expect(forBook(price, "b1")).toMatchObject({ place: "catalog/book/b1", button: "Open this book" });
    expect(readPlace(forBook(price, "b1")!.place)?.page).toBe("catalog");
    expect(forBook(price)).toBe(price);
    expect(forBook(shipping, "b1")).toBe(shipping);
  });
  it("leads an order to the pages its shopper sees", () => {
    for (const { to, label } of ORDER_ON_WEBSITE) expect(parseStudioLocation(studioHash(to)), label).toEqual(to);
  });
});
