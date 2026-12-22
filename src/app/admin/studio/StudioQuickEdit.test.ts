import { describe, expect, it } from "vitest";
import { isShopCard, sizePresets } from "./StudioQuickEdit";

describe("quick edit", () => {
  it("offers Small / Medium / Large only when no size of the owner's would be lost unseen", () => {
    const s = { base: 20, min: 8, max: 48 };
    expect(sizePresets({ ...s, value: undefined })?.map(p => p.value)).toEqual([17, undefined, 24]);
    expect(sizePresets({ ...s, value: 24 })).not.toBeNull();
    expect(sizePresets({ ...s, value: 40 })).toBeNull();
    expect(sizePresets({ ...s, base: undefined, value: undefined })).toBeNull();
  });
  it("treats only the shop's book cards as cards", () => {
    expect(isShopCard("Card title & price")).toBe(true);
    expect(isShopCard("Buy card")).toBe(false);
    expect(isShopCard("Gift card box")).toBe(false);
  });
});
