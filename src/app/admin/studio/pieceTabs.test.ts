// Every setting of the header can be reached from "Header and menu" and every one of the footer from "Footer", and none is listed twice.
import { describe, expect, it } from "vitest";
import { FOOTER_BUTTONS, HEADER_BUTTONS, PIECE_SETTINGS, pieceCopy, pieceFields } from "./pieceTabs";
import { STYLE_GROUPS } from "./styleSchema";

const shown = Object.keys(PIECE_SETTINGS).flatMap(id => { const { first, more } = pieceFields(id); return [...first, ...more].map(x => x.field.key); });

describe("the settings behind each piece of the header", () => {
  it("leaves no setting of the header, logo and menu links groups out", () => {
    const elsewhere = /^(shareImageUrl|faviconUrl|elementSchemes\.header)$/; // Google and the browser tab; Colours in the panel
    const missing = STYLE_GROUPS.filter(g => ["header", "logo", "navlinks"].includes(g.id)).flatMap(g => g.fields.map(f => f.key))
      .filter(key => !shown.includes(key) && !HEADER_BUTTONS.test(key) && !elsewhere.test(key));
    expect(missing).toEqual([]);
  });
  it("leaves no setting of the footer out", () => {
    const elsewhere = /^(elementSchemes\.footer)$/; // Colours in the panel
    const missing = STYLE_GROUPS.filter(g => g.id === "footer").flatMap(g => g.fields.map(f => f.key))
      .filter(key => !shown.includes(key) && !FOOTER_BUTTONS.test(key) && !elsewhere.test(key));
    expect(missing).toEqual([]);
  });
  it("lists each one once", () => {
    // The boxes a shopper fills in look the same on a gift card and in a book's extras.
    expect(shown.filter((key, i) => shown.indexOf(key) !== i && !key.startsWith("pdpField"))).toEqual([]);
    expect(shown.filter(key => HEADER_BUTTONS.test(key) || FOOTER_BUTTONS.test(key))).toEqual([]);
  });
  it("finds each piece's first settings and words", () => {
    for (const [id, spec] of Object.entries(PIECE_SETTINGS)) {
      expect(pieceFields(id).first.length, id).toBe(spec.first.length);
      if (spec.words) expect(pieceCopy(id).length, id).toBeGreaterThan(0);
    }
  });
});
