import { describe, expect, it } from "vitest";
import { correctedSource, emailLink, sourceLabel } from "./sourceWords";
import { isErrand, mediumOfSource, sourceName, sourceOfHost } from "./visitSources";

describe("sourceOfHost", () => {
  it("never mistakes a site for another whose address is part of its name", () => {
    // The first five were counted as Twitter: each holds "t.co".
    expect(["chatgpt.com", "www.pinterest.com", "www.reddit.com", "copilot.microsoft.com", "someprint.co.uk"].map(sourceOfHost))
      .toEqual(["chatgpt", "pinterest", "reddit", "copilot", "someprint.co.uk"]);
    expect(["t.co", "x.com", "mobile.twitter.com"].map(sourceOfHost)).toEqual(["twitter", "twitter", "twitter"]);
    expect(sourceOfHost("netflix.com")).toBe("netflix.com");
    expect(sourceOfHost("notgoogle.com")).toBe("notgoogle.com");
  });
  it("tells Google's search from Gmail, Gemini and a shared document", () => {
    expect(["www.google.com", "www.google.ca", "google.co.uk", "www.google.com.au", "com.google.android.googlequicksearchbox"].map(sourceOfHost)).toEqual(Array(5).fill("google"));
    expect(["mail.google.com", "com.google.android.gm", "gemini.google.com", "docs.google.com"].map(sourceOfHost)).toEqual(["email", "email", "gemini", "docs.google.com"]);
  });
  it("reads the addresses apps send", () => {
    expect(["l.instagram.com", "lm.facebook.com", "lnkd.in", "out.reddit.com", "pin.it", "m.youtube.com"].map(sourceOfHost))
      .toEqual(["instagram", "facebook", "linkedin", "reddit", "pinterest", "youtube"]);
  });
});

describe("names and words", () => {
  it("gives every spelling one name", () => {
    expect(["ig", "Instagram", "instagram com", "instagram.com", " l.instagram.com "].map(sourceName)).toEqual(Array(5).fill("instagram"));
    expect(["Winter letter", "direct", "(direct)", "", null].map(sourceName)).toEqual(["winter letter", "direct", "direct", "", ""]);
  });
  it("says how they came", () => {
    expect(["claude", "shop_email", "bing", "threads", "artmetropole.com"].map(mediumOfSource)).toEqual(["ai", "email", "organic", "social", ""]);
  });
  it("words them for the owner", () => {
    expect(["twitter", "chatgpt.com", "artmetropole com", "www.artmetropole.com", "art_book_fair", "shop_email", "(not set)"].map(sourceLabel))
      .toEqual(["X (Twitter)", "ChatGPT", "artmetropole.com", "artmetropole.com", "Art book fair", "Your shop's emails", "Unknown"]);
  });
  it("knows a trip to pay or sign in", () => {
    expect(["checkout.stripe.com", "www.paypal.com", "accounts.google.com", "www.google.com"].map(isErrand)).toEqual([true, true, true, false]);
  });
});

describe("correctedSource", () => {
  it("changes only a name the old rule got wrong", () => {
    expect(correctedSource("twitter", "www.reddit.com/r/photobooks")).toBe("reddit");
    expect(correctedSource("twitter", "t.co/x")).toBe("twitter");
    expect(correctedSource("instagram", "www.reddit.com")).toBe("instagram");
    expect(correctedSource("twitter")).toBe("twitter");
  });
});

it("tags an email's link and keeps what it already carried", () => {
  expect(emailLink("https://shop.test/books/a?early=p%2Bq", "launch")).toBe("https://shop.test/books/a?early=p%2Bq&utm_source=shop_email&utm_medium=email&utm_campaign=launch");
});
