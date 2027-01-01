import { describe, expect, it } from "vitest";
import { locationForPath, parseStudioLocation, studioHash } from "./studioLocation";

describe("Studio links", () => {
  it("round-trips a location", () => {
    const loc = { templateId: "productPage", productSlug: "night-pages", leftTab: "style" as const, device: "mobile" as const };
    expect(parseStudioLocation(studioHash(loc))).toEqual(loc);
    const words = { templateId: "heroPage", leftTab: "text" as const, words: "site" as const };
    expect(parseStudioLocation(studioHash(words))).toEqual(words);
    expect(studioHash({})).toBe("#designer");
    expect(parseStudioLocation("#designer")).toEqual({});
  });
  it("opens one exact setting, or checkout after paying", () => {
    const at = { templateId: "productPage", productSlug: "night-pages", leftTab: "style" as const, setting: "productCard/price" as const };
    expect(parseStudioLocation(studioHash(at))).toEqual(at);
    const footer = { templateId: "heroPage", leftTab: "sections" as const, footer: "contact" };
    expect(parseStudioLocation(studioHash(footer))).toEqual(footer);
    expect(parseStudioLocation("#designer?p=paid")).toEqual({ templateId: "cartPage", after: "paid" });
    expect(parseStudioLocation("#designer?t=heroPage&p=paid")).toEqual({ templateId: "heroPage" });
    expect(parseStudioLocation("#designer?o=../../x&p=free")).toEqual({});
  });
  it("opens one of Studio's tools, and no other", () => {
    for (const tool of ["versions", "plan", "brand", "check"] as const) expect(parseStudioLocation(studioHash({ tool }))).toEqual({ tool });
    expect(parseStudioLocation("#designer?w=publish")).toEqual({});
  });
  it("ignores anything unexpected", () => {
    expect(parseStudioLocation("#orders/123")).toBeNull();
    expect(parseStudioLocation("#designer?t=<script>&tab=hack&d=watch&words=all&b=../../x")).toEqual({});
  });
  it("a book or collection implies its page type", () => {
    expect(parseStudioLocation("#designer?b=night")).toEqual({ templateId: "productPage", productSlug: "night" });
    expect(parseStudioLocation("#designer?c=zines")).toEqual({ templateId: "collectionPage", collectionSlug: "zines" });
  });
  it("maps storefront addresses to the page you were looking at", () => {
    const base = "/LyricalmyricalWebsiteTrial/";
    expect(locationForPath("/LyricalmyricalWebsiteTrial/books/night-pages", base)).toEqual({ templateId: "productPage", productSlug: "night-pages" });
    expect(locationForPath("/LyricalmyricalWebsiteTrial/page/about", base)).toEqual({ templateId: "page:about" });
    expect(locationForPath("/LyricalmyricalWebsiteTrial/collections/zines", base)).toEqual({ templateId: "collectionPage", collectionSlug: "zines" });
    expect(locationForPath("/LyricalmyricalWebsiteTrial/", base)).toEqual({ templateId: "heroPage" });
  });

  it("sends links to the retired Shared layout tab to Page layout", () => {
    expect(parseStudioLocation("#designer?tab=shared")?.leftTab).toBe("sections");
  });

  it("links straight to the Media library", () => {
    expect(parseStudioLocation(studioHash({ leftTab: "media" }))?.leftTab).toBe("media");
  });
});
