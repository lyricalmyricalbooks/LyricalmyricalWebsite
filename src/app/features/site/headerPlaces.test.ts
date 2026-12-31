import { describe, expect, it } from "vitest";
import { HEADER_SPOTS, headerPlaces, movePiece, phoneLogoSide, PLACED_PIECES, placesLike, spotOf } from "./headerPlaces";

const all = (p: ReturnType<typeof headerPlaces>) => HEADER_SPOTS.flatMap(s => p[s]).sort();
const every = [...PLACED_PIECES].sort();

describe("your own header", () => {
  it("holds every piece exactly once, whatever was saved", () => {
    for (const saved of [undefined, null, "x", {}, { left: ["bag", "bag", "nope", 3], right: ["bag"] }, { below: PLACED_PIECES }])
      expect(all(headerPlaces({ headerPlaces: saved }))).toEqual(every);
  });
  it("puts a piece nobody placed on the right, before the bag, and never moves the ones that were placed", () => {
    const p = headerPlaces({ headerPlaces: { left: ["links"], middle: ["logo"], right: ["search", "bag"], below: [] } });
    expect(p.left).toEqual(["links"]);
    expect(p.middle).toEqual(["logo"]);
    expect(p.right[0]).toBe("search");
    expect(p.right.at(-1)).toBe("bag");
  });
  it("starts from the header the owner has", () => {
    expect(spotOf(placesLike({ headerLayout: "modern" }, "left"), "logo")).toBe("left");
    expect(spotOf(placesLike({ headerLayout: "split" }, "center"), "logo")).toBe("middle");
    expect(placesLike({ headerLayout: "centered" }, "center").below).toEqual(["links"]);
    expect(spotOf(placesLike({ headerLayout: "modern" }, "right"), "logo")).toBe("right");
    for (const headerLayout of ["modern", "split", "centered", "classic", "rail", "minimal", "market"]) expect(all(placesLike({ headerLayout }, "left")), headerLayout).toEqual(every);
  });
  it("moves one piece to a spot, before another or to the end", () => {
    const from = headerPlaces({}), moved = movePiece(from, "bag", "left", "logo");
    expect(moved.left).toEqual(["bag", "logo"]);
    expect(movePiece(moved, "bag", "below").below).toEqual(["bag"]);
    expect(movePiece(from, "bag", "right", "bag")).toBe(from);
    expect(all(moved)).toEqual(every);
  });
  it("keeps the logo on its side on phones", () => {
    const at = (spot: "left" | "middle" | "right" | "below") => phoneLogoSide(movePiece(headerPlaces({}), "logo", spot));
    expect([at("left"), at("middle"), at("right"), at("below")]).toEqual(["left", "center", "right", "left"]);
  });
});
