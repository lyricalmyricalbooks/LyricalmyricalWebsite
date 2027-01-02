import { describe, expect, it } from "vitest";
import { editionsByPrice, firstEdition } from "./editionBoxes";

const signed = { id: "s", name: "Signed", price: 75, stockLevel: 3 }, unsigned = { id: "u", name: "Unsigned", price: 70, stockLevel: 4 };

describe("edition buttons", () => {
  it("go from the cheapest up without touching the book", () => {
    const book = { variants: [signed, unsigned] };
    expect(editionsByPrice(book).map(v => v.id)).toEqual(["u", "s"]);
    expect(book.variants[0]).toBe(signed);
  });
  it("open on the cheapest edition that can be bought", () => {
    expect(firstEdition({ variants: [signed, unsigned] }).id).toBe("u");
    expect(firstEdition({ variants: [signed, { ...unsigned, stockLevel: 0 }] }).id).toBe("s");
    expect(firstEdition({ variants: [{ ...signed, stockLevel: 0 }] }).id).toBe("s");
    expect(firstEdition({})).toBeNull();
  });
});
