import { describe, expect, it } from "vitest";
import { dropAt, nextZoom, staysPut, ZOOMS } from "./wholeSite";

const boxes = [{ id: "a", top: 100, height: 200 }, { id: "b", top: 300, height: 100 }, { id: "c", top: 400, height: 400 }];

describe("dropping a part on a page", () => {
  it("lands between the two parts it is nearest to", () => {
    expect(dropAt(boxes, 0, 900)).toEqual({ before: "a", y: 100 });
    expect(dropAt(boxes, 210, 900)).toEqual({ before: "b", y: 300 });
    expect(dropAt(boxes, 790, 900)).toEqual({ before: null, y: 800 });
  });
  it("an empty page takes it above the footer", () => expect(dropAt([], 50, 640)).toEqual({ before: null, y: 640 }));
  it("knows when it would stay where it is", () => {
    expect([staysPut(boxes, "a", "a"), staysPut(boxes, "a", "b"), staysPut(boxes, "a", "c"), staysPut(boxes, "c", null), staysPut(boxes, "x", null)]).toEqual([true, true, false, true, false]);
  });
});

it("zooms one step at a time and stops at both ends", () => {
  expect(nextZoom(0.2, 1)).toBe(0.28);
  expect(nextZoom(0.2, -1)).toBe(0.14);
  expect(nextZoom(ZOOMS[0], -1)).toBe(ZOOMS[0]);
  expect(nextZoom(ZOOMS[ZOOMS.length - 1], 1)).toBe(ZOOMS[ZOOMS.length - 1]);
});
