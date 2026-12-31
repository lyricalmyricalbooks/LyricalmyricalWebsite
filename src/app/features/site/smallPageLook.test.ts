import { describe, expect, it } from "vitest";
import { inSmallPageColours, smallPagePhoto, smallPageScheme, smallPageStyle } from "./smallPageLook";

describe("the look of the short pages", () => {
  it("draws nothing new until something is picked", () => {
    for (const design of [undefined, {}, { smallPageScheme: "scheme-default" }]) {
      expect(smallPagePhoto(design)).toBeNull();
      expect(smallPageStyle(design)).toBeUndefined();
      expect(inSmallPageColours(design)).toBe(design);
    }
  });
  it("needs both a photo layout and a photo", () => {
    expect(smallPagePhoto({ smallPageLayout: "right" })).toBeNull();
    expect(smallPagePhoto({ smallPagePhotoUrl: "https://x.example/a.jpg" })).toBeNull();
    expect(smallPagePhoto({ smallPageLayout: "large", smallPagePhotoUrl: "https://x.example/a.jpg" })).toBeNull();
    expect(smallPagePhoto({ smallPageLayout: "left", smallPagePhotoUrl: " https://x.example/a.jpg ", smallPagePhotoKeep: "top" }))
      .toMatchObject({ place: "left", url: "https://x.example/a.jpg", alt: "", position: "top" });
    expect(smallPagePhoto({ smallPageLayout: "left", smallPagePhotoUrl: "a", smallPagePhotoKeep: "nonsense" })?.position).toBeUndefined();
  });
  it("puts picked colours on the page, and lets go of a scheme that no longer exists", () => {
    const style = smallPageStyle({ smallPageScheme: "scheme-accent" }) as any;
    expect(style["--bg-color"]).toBeTruthy();
    expect(style.backgroundColor).toBe("var(--bg-color)");
    expect(smallPageScheme({ smallPageScheme: "deleted" })).toBeNull();
  });
  it("reaches the things order tracking paints from its own settings", () => {
    const now = inSmallPageColours({ smallPageScheme: "scheme-accent", trackingBoxBg: "#123456", trackTitle: "Track" });
    expect(now.trackingBoxBg).toBeUndefined();
    expect(now.trackTitle).toBe("Track");
    expect(now.buttonColor).toBe(smallPageScheme({ smallPageScheme: "scheme-accent" })!.buttonBg);
  });
});
