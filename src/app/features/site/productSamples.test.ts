// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { PRODUCT_SAMPLES, sampleCards, sampleProduct } from "./productSamples";
import { displayPrice, salePercentOff, showsSale } from "./displayPrice";
import { comingSoonActive } from "./comingSoon";
import { preorderActive } from "./preorder";
import { bookAddOns, isBundle, isGiftCardProduct } from "./promotions";
import { takeSampleMessage } from "./previewSample";
import { PIECE_SAMPLES, samplesForKeys } from "../../admin/studio/settingSamples";
import { PIECE_SETTINGS } from "../../admin/studio/pieceTabs";

const NOW = Date.now();
const plain = { id: "a", title: "Night Pages", retailPrice: 40, stockLevel: 8 };
const editions = { id: "b", title: "Two Ways", stockLevel: 9, variants: [{ id: "1", name: "Paperback", price: 30, stockLevel: 0 }, { id: "2", name: "Hardcover", price: 50, stockLevel: 4 }] };

describe("samples of what a book can look like", () => {
  it("never changes the book it is given", () => {
    for (const book of [plain, editions]) { const before = JSON.stringify(book); for (const s of PRODUCT_SAMPLES) { sampleProduct(book, s, NOW); sampleCards([book, plain], s, NOW); } expect(JSON.stringify(book)).toBe(before); }
  });
  it("is what its name says, by the shop's own rules", () => {
    for (const book of [plain, editions, { ...plain, comingSoon: true }, { ...plain, preorder: true, allowBackorder: true }]) {
      const out = sampleProduct(book, "soldOut", NOW);
      expect([out.stockLevel, comingSoonActive(out), preorderActive(out), out.allowBackorder, (out.variants || []).every((v: any) => v.stockLevel === 0)]).toEqual([0, false, false, false, true]);
      const sale = sampleProduct(book, "sale", NOW);
      expect(showsSale(sale)).toBe(true);
      expect(salePercentOff(sale)).toBe(20);
      expect(displayPrice(sale)).toBe(displayPrice(book));
      expect(sampleProduct(book, "lowStock", NOW).stockLevel).toBe(1);
      expect(preorderActive(sampleProduct(book, "preorder", NOW))).toBe(true);
      expect(comingSoonActive(sampleProduct(book, "soon", NOW))).toBe(true);
    }
    expect(showsSale(sampleProduct({ id: "c" }, "sale", NOW))).toBe(true);
  });
  it("sells out the last format only, and makes formats up for a book that has none", () => {
    expect(sampleProduct(editions, "choiceGone", NOW).variants.map((v: any) => v.stockLevel > 0)).toEqual([true, false]);
    expect(sampleProduct(plain, "choiceGone", NOW)).toBe(plain);
    expect(sampleProduct(plain, "choices", NOW).variants.map((v: any) => [v.name, v.stockLevel > 0])).toEqual([["Paperback", true], ["Hardcover", true], ["Signed copy", false]]);
  });
  it("makes extras, a gift card or a box set", () => {
    expect(bookAddOns(sampleProduct(plain, "addOns", NOW)).map(a => a.kind)).toEqual(["option", "text"]);
    expect(isGiftCardProduct(sampleProduct(plain, "giftCard", NOW))).toBe(true);
    expect(isBundle(sampleProduct(plain, "boxSet", NOW, [plain, editions]))).toBe(true);
  });
  it("puts one sample on the first card, and each tag on a card of its own", () => {
    const six = [plain, editions, plain, plain, plain, plain];
    expect(sampleCards(six, "soldOut", NOW).map(b => b.stockLevel === 0)).toEqual([true, false, false, false, false, false]);
    const tags: any[] = sampleCards(six, "tags", NOW);
    expect([showsSale(tags[0]), Date.parse(tags[1].createdAt) === NOW, tags[2].stockLevel, preorderActive(tags[3]), comingSoonActive(tags[4]), tags[5] === plain]).toEqual([true, true, 1, true, true, true]);
    expect(sampleCards([plain, editions], "tags", NOW).some(comingSoonActive)).toBe(false);
    expect(sampleCards([], "tags", NOW)).toEqual([]);
  });
});

describe("asking for a sample", () => {
  const event = (data: any, source: any, origin = window.location.origin) => ({ data, source, origin }) as MessageEvent;
  it("is heard only from Studio around the page: never on the shop or in a tab of its own", () => {
    expect(takeSampleMessage(event({ type: "STUDIO_PREVIEW_STATE" }, window), window)).toBe(false);
    // A page that is not inside Studio swallows it and shows nothing.
    expect(takeSampleMessage(event({ type: "PRODUCT_SAMPLE", sample: "soldOut" }, window), window)).toBe(true);
  });
  it("goes with the settings that are seen in one state only", () => {
    const first = (...keys: string[]) => samplesForKeys(keys)?.[0].sample;
    expect([first("showSoldOutBadge", "soldOutPhotoFade"), first("badgeBgPrimary"), first("cardPriceFont", "cardPriceOldColor"), first("pdpAlertBg"), first("cartDrawerShowEmptyIcon"), first("showPdpSaleCountdown"), first("lowStockProductThreshold")])
      .toEqual(["soldOut", "tags", "sale", "soldOut", "emptyBag", "sale", "lowStock"]);
    expect([first("cardTitleFont"), first("showPdpTaxNote", "lowStockProductThreshold"), first()]).toEqual([undefined, undefined, undefined]);
  });
  it("names pieces the book page has", () => {
    for (const piece of Object.keys(PIECE_SAMPLES)) expect(PIECE_SETTINGS[`book${piece[0].toUpperCase()}${piece.slice(1)}`], piece).toBeTruthy();
  });
});
