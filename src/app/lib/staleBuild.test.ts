import { describe, expect, it } from "vitest";
import { isChunkLoadError, mayReload, mayReloadAfterCrash, RELOAD_WINDOW_MS } from "./staleBuild";

describe("isChunkLoadError", () => {
  it("recognises each browser's missing-code message", () => {
    for (const message of [
      "Failed to fetch dynamically imported module: https://lyricalmyricalbooks.com/assets/BookDetail-abc.js",
      "error loading dynamically imported module: https://x/assets/a.js",
      "Importing a module script failed.",
      "Failed to load module script: Expected a JavaScript module script but the server responded with a MIME type of \"text/html\".",
      "Unable to preload CSS for /assets/Checkout-1.css",
    ]) expect(isChunkLoadError(new Error(message))).toBe(true);
  });

  it("leaves ordinary errors alone", () => {
    expect(isChunkLoadError(new Error("Cannot read properties of undefined (reading 'title')"))).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
    expect(isChunkLoadError(undefined)).toBe(false);
    expect(isChunkLoadError("Importing a module script failed.")).toBe(true);
  });
});

describe("mayReload", () => {
  const now = 1_000_000_000;
  it("reloads the first time", () => expect(mayReload(null, now)).toBe(true));
  it("never reloads twice within the window (no loop)", () => expect(mayReload(now - 5_000, now)).toBe(false));
  it("reloads again once the window has passed", () => expect(mayReload(now - RELOAD_WINDOW_MS - 1, now)).toBe(true));
  it("ignores a time in the future (clock changed)", () => expect(mayReload(now + 10_000, now)).toBe(true));
});

describe("mayReloadAfterCrash", () => {
  const at = (path: string, more = {}) => mayReloadAfterCrash({ path, search: "", framed: false, online: true, ...more });
  it("reloads a shop page", () => {
    for (const path of ["/", "/books/archaeology-of-presence", "/books/checkout-stories", "/artists", "/track"]) expect(at(path)).toBe(true);
  });
  it("never checkout or the admin, under any base path", () => {
    for (const path of ["/checkout", "/checkout/", "/admin", "/admin/orders", "/LyricalmyricalWebsite/checkout", "/CHECKOUT", "/%63heckout", "/ADMIN/settings", "/%"]) expect(at(path)).toBe(false);
  });
  it("never a preview, a framed copy or an offline browser", () => {
    expect(at("/", { search: "?preview=true" })).toBe(false);
    expect(at("/", { framed: true })).toBe(false);
    expect(at("/", { online: false })).toBe(false);
  });
});
