import { createRequire } from "module";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { afterLinkTap, ACQUISITION_JSON_MAX, ACQUISITION_KEYS, ACQUISITION_MAX, cleanAcquisition, encodeAcquisition, nextVisitSource, sessionSource, visitSourceFrom } from "./visitSource";
import { orderCameFrom } from "../admin/orderSource";

const server = createRequire(import.meta.url)("../../../functions/acquisition.js");
const SHOP = "https://lyricalmyrical-web-v2.web.app";
const NOW = new Date("2026-10-18T12:00:00.000Z");

describe("visitSourceFrom", () => {
  it("reads utm tags and keeps only the landing page's path", () => {
    const a = visitSourceFrom(`${SHOP}/books/x?utm_source=Instagram&utm_medium=social&utm_campaign=Fall%20launch&key=secret&email=a@b.co`, "https://l.instagram.com/", NOW);
    expect(a).toEqual({ source: "instagram", medium: "social", campaign: "Fall launch", referrer: "l.instagram.com", landingPage: "/books/x", firstSeenAt: NOW.toISOString() });
    expect(JSON.stringify(a)).not.toMatch(/secret|a@b/);
  });

  it("names search, social and other sites from the referrer, without its query string", () => {
    expect(visitSourceFrom(`${SHOP}/`, "https://www.google.com/", NOW)).toMatchObject({ source: "google", medium: "organic", referrer: "www.google.com" });
    expect(visitSourceFrom(`${SHOP}/`, "https://m.facebook.com/story.php?id=9", NOW)).toMatchObject({ source: "facebook", medium: "social", referrer: "m.facebook.com/story.php" });
    expect(visitSourceFrom(`${SHOP}/page/about`, "https://someblog.ca/post/books", NOW)).toMatchObject({ source: "someblog.ca", medium: "referral", landingPage: "/page/about" });
  });

  it("recognises ad clicks without utm tags", () => {
    expect(visitSourceFrom(`${SHOP}/?gclid=abc`, "", NOW)).toMatchObject({ source: "google", medium: "cpc", clickId: "gclid" });
    expect(visitSourceFrom(`${SHOP}/?fbclid=abc`, "https://l.instagram.com/", NOW)).toMatchObject({ source: "instagram", clickId: "fbclid" });
  });

  it("is direct with no referrer, and says nothing for the shop's own pages", () => {
    expect(visitSourceFrom(`${SHOP}/`, "", NOW)).toEqual({ source: "direct", medium: "(none)", landingPage: "/", firstSeenAt: NOW.toISOString() });
    expect(visitSourceFrom(`${SHOP}/checkout`, `${SHOP}/books/x`, NOW)).toBeNull();
  });

  it("uses ?ref= tags", () => {
    expect(visitSourceFrom(`${SHOP}/?ref=Newsletter`, "", NOW)).toMatchObject({ source: "newsletter", medium: "email" });
    expect(visitSourceFrom(`${SHOP}/?ref=ArtBookFair`, "", NOW)).toMatchObject({ source: "artbookfair", medium: "referral" });
    // Instagram adds its own click id to the owner's link: the name on the link still wins.
    expect(visitSourceFrom(`${SHOP}/?ref=autumn-fair&fbclid=x`, "https://l.instagram.com/", NOW)).toMatchObject({ source: "autumn-fair", medium: "social", clickId: "fbclid" });
  });

  it("names an assistant that tags its own links, and doesn't take paying or signing in for a new visit", () => {
    expect(visitSourceFrom(`${SHOP}/?utm_source=chatgpt.com`, "", NOW)).toMatchObject({ source: "chatgpt", medium: "ai" });
    expect(visitSourceFrom(`${SHOP}/`, "https://www.perplexity.ai/search/x", NOW)).toMatchObject({ source: "perplexity", medium: "ai" });
    expect(visitSourceFrom(`${SHOP}/order-confirmed`, "https://checkout.stripe.com/c/pay", NOW)).toBeNull();
    expect(visitSourceFrom(`${SHOP}/account`, "https://accounts.google.com/", NOW)).toBeNull();
  });

  it("caps every value", () => {
    const a = visitSourceFrom(`${SHOP}/?utm_source=${"x".repeat(500)}&utm_campaign=${"y".repeat(500)}`, "", NOW)!;
    for (const v of Object.values(a)) expect(v.length).toBeLessThanOrEqual(ACQUISITION_MAX);
  });
});

describe("nextVisitSource", () => {
  const insta = visitSourceFrom(`${SHOP}/`, "https://instagram.com/", NOW)!;
  const direct = visitSourceFrom(`${SHOP}/`, "", NOW)!;
  const later = new Date("2026-10-25T12:00:00.000Z");
  it("keeps the last non-direct source when the shopper comes back directly", () => {
    expect(nextVisitSource(insta, direct, later)).toBe(insta);
    expect(nextVisitSource(insta, null, later)).toBe(insta);
  });
  it("lets a new tagged visit replace it, and forgets it after 30 days", () => {
    const google = visitSourceFrom(`${SHOP}/`, "https://google.com/", later)!;
    expect(nextVisitSource(insta, google, later)).toEqual({ ...google, firstSource: "instagram", firstPage: "/", firstAt: insta.firstSeenAt });
    expect(nextVisitSource(insta, direct, new Date("2026-12-01T00:00:00.000Z"))).toBe(direct);
    expect(nextVisitSource(null, direct, NOW)).toBe(direct);
  });
  it("keeps the very first visit through several later ones, and the server keeps it on the order", () => {
    const google = visitSourceFrom(`${SHOP}/books/x`, "https://google.com/", later)!, pin = visitSourceFrom(`${SHOP}/`, "https://pinterest.com/", later)!;
    const last = nextVisitSource(nextVisitSource(insta, google, later), pin, later)!;
    expect(last).toMatchObject({ source: "pinterest", firstSource: "instagram", firstAt: insta.firstSeenAt });
    expect(server.cleanAcquisition(encodeAcquisition(last))).toMatchObject({ source: "pinterest", firstSource: "instagram", firstPage: "/" });
  });
});

describe("the first visit", () => {
  const google = (at: Date) => visitSourceFrom(`${SHOP}/`, "https://google.com/", at)!, day = (n: number) => new Date(NOW.getTime() + n * 86_400_000);
  it("is let go after its own 30 days, however often they return", () => {
    const insta = visitSourceFrom(`${SHOP}/`, "https://instagram.com/", NOW)!, second = nextVisitSource(insta, google(day(20)), day(20));
    expect(nextVisitSource(second, google(day(29)), day(29))!.firstSource).toBe("instagram");
    expect(nextVisitSource(second, google(day(40)), day(40))).toMatchObject({ firstSource: "google", firstAt: day(20).toISOString() });
  });
  it("names a visit saved by the old rule right, and leaves a link's own tag alone", () => {
    const old = { source: "twitter", medium: "referral", referrer: "chatgpt.com/c", landingPage: "/", firstSeenAt: NOW.toISOString() };
    expect(nextVisitSource(old, google(day(1)), day(1))!.firstSource).toBe("chatgpt");
    expect(nextVisitSource({ ...old, source: "newsletter", referrer: "mail.google.com" }, google(day(1)), day(1))!.firstSource).toBe("newsletter");
  });
  it("isn't invented by a tap on the link page in the same visit", () => {
    expect(afterLinkTap(visitSourceFrom(`${SHOP}/links`, "", NOW), "shop", NOW).firstSource).toBeUndefined();
    expect(afterLinkTap(visitSourceFrom(`${SHOP}/`, "https://instagram.com/", NOW), "shop", NOW).firstSource).toBe("instagram");
  });
});

describe("sessionSource", () => {
  it("counts a campaign link, an ad click and a ?ref= link, and lets one rename the session", () => {
    expect(sessionSource(null, `${SHOP}/?utm_source=shop_email&utm_medium=email`, "")).toBe("shop_email");
    expect(sessionSource("google", `${SHOP}/?utm_source=ig`, "")).toBe("instagram");
    expect(sessionSource(null, `${SHOP}/?gclid=x`, "")).toBe("google");
    expect(sessionSource("google", `${SHOP}/?ref=Fair`, "")).toBe("fair");
  });
  it("keeps the session's first site otherwise", () => {
    expect(sessionSource(null, `${SHOP}/`, "https://pinterest.com/")).toBe("pinterest");
    expect(sessionSource("google", `${SHOP}/`, "https://pinterest.com/")).toBe("google");
    expect(sessionSource(null, `${SHOP}/`, "")).toBeNull();
    expect(sessionSource(null, `${SHOP}/`, SHOP.replace("://", "://www."))).toBeNull();
    expect(sessionSource("google", `${SHOP}/books/a`, `${SHOP}/`)).toBe("google");
  });
});

describe("orderCameFrom", () => {
  const saved = (a: object) => orderCameFrom({ acquisition: JSON.stringify({ firstSeenAt: NOW.toISOString(), ...a }) });
  it("names an older order right from the page it came from", () => {
    expect(saved({ source: "twitter", medium: "social", referrer: "chatgpt.com" })).toMatchObject({ source: "chatgpt", medium: "ai" });
    expect(saved({ source: "twitter", medium: "social", referrer: "www.pinterest.com/pin/1" })).toMatchObject({ source: "pinterest", medium: "social" });
    expect(saved({ source: "google", medium: "organic", referrer: "mail.google.com" })).toMatchObject({ source: "email", medium: "email" });
  });
  it("leaves the right ones, and a link's own tag, alone", () => {
    expect(saved({ source: "twitter", medium: "social", referrer: "t.co/abc" })).toMatchObject({ source: "twitter", medium: "social" });
    expect(saved({ source: "twitter", medium: "social", campaign: "fair", referrer: "pinterest.com" })).toMatchObject({ source: "twitter" });
    expect(saved({ source: "instagram", medium: "cpc", clickId: "fbclid", referrer: "l.instagram.com" })).toMatchObject({ source: "instagram", medium: "cpc" });
    expect(orderCameFrom({})).toBeNull();
  });
});

describe("one shape everywhere", () => {
  it("browser, server and rules agree on the keys and limits", () => {
    expect(server.ACQUISITION_KEYS).toEqual([...ACQUISITION_KEYS]);
    expect(server.ACQUISITION_MAX).toBe(ACQUISITION_MAX);
    expect(server.ACQUISITION_JSON_MAX).toBe(ACQUISITION_JSON_MAX);
    const rules = readFileSync(join(__dirname, "..", "..", "..", "firestore.rules"), "utf8");
    expect(rules).toContain(`textOk(d.get('acquisition', ''), ${ACQUISITION_JSON_MAX})`);
  });

  it("encodes to a JSON string that always fits, the same way on both sides", () => {
    const huge = Object.fromEntries(ACQUISITION_KEYS.map(k => [k, "\"".repeat(400)]));
    const text = encodeAcquisition(huge)!;
    expect(text.length).toBeLessThanOrEqual(ACQUISITION_JSON_MAX);
    expect(server.encodeAcquisition(huge)).toBe(text);
    const small = { source: "google", medium: "organic", firstSeenAt: NOW.toISOString() };
    expect(JSON.parse(encodeAcquisition(small)!)).toEqual(small);
    expect(cleanAcquisition(encodeAcquisition(small))).toEqual(small);
    expect(encodeAcquisition({ medium: "x" })).toBeNull();
    expect(cleanAcquisition("not json")).toBeNull();
  });

  it("server and browser clean the same way", () => {
    const raw = { source: " google ", medium: 5, junk: "x", campaign: "c".repeat(400), referrer: "a\nb" };
    expect(server.cleanAcquisition(raw)).toEqual(cleanAcquisition(raw));
    expect(server.cleanAcquisition({ medium: "cpc" })).toBeNull();
    expect(cleanAcquisition("instagram")).toBeNull();
  });
});
