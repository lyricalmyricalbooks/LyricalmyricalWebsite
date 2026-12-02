import { describe, expect, it } from "vitest";
import { auditSectionColors, collectBrandPalette, nearestBrandColor, snapSectionColorsToBrand } from "./tokenAudit";

describe("tokenAudit", () => {
  it("collects brand palette colors and snaps off-palette section hexes", () => {
    const design = {
      bgColor: "#faf6ec",
      textColor: "#100f0d",
      accentColor: "#e8402a",
      sections: [
        { id: "s1", type: "HeroSection", label: "Hero", settings: { bgColor: "#faf6ed", btnBg: "#ff0000" } },
      ],
    };
    const palette = collectBrandPalette(design);
    expect(palette).toContain("#faf6ec");
    expect(palette).toContain("#e8402a");
    expect(nearestBrandColor("#faf6ed", palette)).toBe("#faf6ec");

    const findings = auditSectionColors(design, palette);
    expect(findings).toHaveLength(2);

    const snapped = snapSectionColorsToBrand(design, palette);
    expect(auditSectionColors(snapped, palette)).toHaveLength(0);
    expect(snapped.sections[0].settings.bgColor).toBe("#faf6ec");
  });
});
