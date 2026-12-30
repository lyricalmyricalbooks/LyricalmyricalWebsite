// The photo editor's sums (plan phase 6.3): crops keep the focal point in view, turns move it, sliders stay in range.
import { describe, expect, it, vi } from "vitest";

vi.mock("./freePhotos", () => ({ fetchLibraryPicture: vi.fn() }));
const { NO_EDIT, cleanEdit, cropBox, editFilter, focalAfter, isUnchanged, shapeRatio, turnedFocal, turnedSize } = await import("./photoEdit");

describe("photo editor", () => {
  it("crops the biggest box of the shape, centred on the focal point within the edges", () => {
    expect(cropBox(1600, 1200, 1, 50, 50)).toEqual({ x: 200, y: 0, w: 1200, h: 1200 });
    expect(cropBox(1600, 1200, 1, 0, 50)).toEqual({ x: 0, y: 0, w: 1200, h: 1200 });
    expect(cropBox(1600, 1200, 1, 100, 50)).toEqual({ x: 400, y: 0, w: 1200, h: 1200 });
    expect(cropBox(1600, 1200, 16 / 9, 50, 10)).toEqual({ x: 0, y: 0, w: 1600, h: 900 });
    expect(cropBox(1600, 1200, 0)).toEqual({ x: 0, y: 0, w: 1600, h: 1200 });
  });

  it("turns and flips the focal point with the picture", () => {
    expect(turnedFocal(20, 30, 1, false)).toEqual({ x: 70, y: 20 });
    expect(turnedFocal(20, 30, 2, false)).toEqual({ x: 80, y: 70 });
    expect(turnedFocal(20, 30, 3, false)).toEqual({ x: 30, y: 80 });
    expect(turnedFocal(20, 30, 0, true)).toEqual({ x: 80, y: 30 });
    expect(turnedSize(1600, 1200, 1)).toEqual({ w: 1200, h: 1600 });
  });

  it("keeps the focal point on the same part of the picture after a crop", () => {
    expect(focalAfter({ focalX: 50, focalY: 50 }, 1600, 1200, { ...NO_EDIT, shape: "square" })).toEqual({ focalX: 50, focalY: 50 });
    expect(focalAfter({ focalX: 10, focalY: 50 }, 1600, 1200, { ...NO_EDIT, shape: "square" })).toEqual({ focalX: 13, focalY: 50 });
    expect(focalAfter({ focalX: 50, focalY: 50 }, 1600, 1200, NO_EDIT)).toEqual({ focalX: 50, focalY: 50 });
  });

  it("cleans every value and knows an untouched edit", () => {
    expect(cleanEdit({ turns: -1, brightness: 99, contrast: Number.NaN, shape: "nope" as never, ratioW: 0 })).toMatchObject({ turns: 3, brightness: 50, contrast: 0, shape: "original", ratioW: 3 });
    expect(isUnchanged(NO_EDIT)).toBe(true);
    expect(isUnchanged({ ...NO_EDIT, turns: 4 })).toBe(true);
    expect(isUnchanged({ ...NO_EDIT, colour: 5 })).toBe(false);
    expect(shapeRatio({ ...NO_EDIT, shape: "other", ratioW: 5, ratioH: 2 })).toBe(2.5);
  });

  it("writes the light and colour sliders as a canvas filter", () => {
    expect(editFilter(NO_EDIT)).toBe("none");
    expect(editFilter({ ...NO_EDIT, brightness: 10, contrast: -20, colour: 50 })).toBe("brightness(120%) contrast(60%) saturate(200%)");
  });
});
