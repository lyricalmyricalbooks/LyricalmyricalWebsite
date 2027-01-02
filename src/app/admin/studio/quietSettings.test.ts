// A setting another choice has taken over says so, and its way back really brings it back (quietSettings.ts).
import { describe, expect, it } from "vitest";
import { STYLE_GROUPS } from "./styleSchema";
import { QUIET_ONCE_CSS, QUIET_WAYS, quietSetting } from "./quietSettings";
import { FOOTER_DESIGNS } from "../../features/site/footerStyle";
import { HEADER_LAYOUTS } from "../../features/site/headerLayout";
import { SHOP_PAGE_LAYOUTS } from "../../features/site/shopPage";
import { writeDesignValue } from "../../features/site/designModel";
import { withThemeDefaults } from "../../features/site/themeDefaults";

const FIELDS = STYLE_GROUPS.flatMap(g => g.fields);
const SETS = { colorSchemes: [{ id: "s1", v: 2, name: "S", background: "#ffe600", text: "#111111", accent: "#0033cc" }] };
const CHOICES: any[] = [
  ...HEADER_LAYOUTS.map(headerLayout => ({ headerLayout })), ...FOOTER_DESIGNS.map(footerDesign => ({ footerDesign })), ...SHOP_PAGE_LAYOUTS.map(shopPageLayout => ({ shopPageLayout })),
  { footerHalftone: "on" }, { cartDrawerLoudCheckout: true }, { fullWidth: true }, { contentWidthMode: "margins" }, { productDetailsLayout: "sections" }, { footerBrandAlign: "start" }, { radiusScale: "soft" }, { productCardStyle: "minimal" },
  ...["header", "footer", "cards", "buyCard", "cartDrawer"].map(part => ({ ...SETS, elementSchemes: { [part]: "s1" } })),
];

describe("settings another choice decides", () => {
  it("says why the footer's own background shows nothing while the rising dots are on, and turns them off", () => {
    const mine = { themeLibraryPreset: "lyricalmyrical-riso-noir", regions: { footerPanelBackground: "#3a3131" } };
    for (const key of ["regions.footerPanelBackground", "regions.footerPanelMobileBackground", "regions.footerLinksColor", "footerBg"]) expect(quietSetting(key, mine)?.id, key).toBe("footer-dots");
    const way = quietSetting("regions.footerPanelBackground", mine)!.way!;
    expect(quietSetting("regions.footerPanelBackground", writeDesignValue(mine, way.key, way.value, "all"))).toBeNull();
    // These still show on the ink: a box behind one row, and the button at the bottom.
    for (const key of ["regions.footerBrandBackground", "regions.footerBackToTopColor", "footerHalftoneColor", "footerTextSize"]) expect(quietSetting(key, mine), key).toBeNull();
  });

  it("says the solid Checkout button has no shadow or arrow, and brings them back", () => {
    const look = withThemeDefaults({ themeLibraryPreset: "lyricalmyrical-riso-noir" } as any);
    for (const key of ["cartDrawerCheckoutShadow", "cartDrawerShowCheckoutArrow"]) {
      const quiet = quietSetting(key, look);
      expect(quiet?.id, key).toBe("checkout-solid");
      expect(quietSetting(key, writeDesignValue(look, quiet!.way!.key, quiet!.way!.value, "all"))).toBeNull();
    }
  });

  it("stays silent on the plain website", () => {
    const loud = FIELDS.filter(f => quietSetting(f.key, { catalogLayoutStyle: "modern", logoUrl: "/logo.png" })).map(f => f.key);
    expect(loud).toEqual(["contentSideMargin"]); // the pages have a set width until side margins are picked
  });

  it("only writes real settings, with a value they offer", () => {
    for (const way of QUIET_WAYS) {
      const field: any = FIELDS.find(f => f.key === way.key);
      expect(field, way.key).toBeTruthy();
      if (field.kind === "select" && way.value !== undefined) expect(field.options.map((o: any) => o.value), way.key).toContain(way.value);
    }
  });

  it("each way back brings the setting back, whatever was picked", () => {
    for (const choice of CHOICES) for (const f of FIELDS) {
      let design: any = choice, quiet = quietSetting(f.key, design);
      const first = quiet;
      for (let i = 0; quiet?.way && i < 3; i++) { design = writeDesignValue(design, quiet.way.key, quiet.way.value, "all"); const next = quietSetting(f.key, design); expect(next?.id, `${f.key} ${JSON.stringify(choice)}`).not.toBe(quiet.id); quiet = next; }
      if (first?.way) expect(quiet, `${f.key} ${JSON.stringify(choice)}`).toBeNull();
    }
  });

  it("looks at what the shop page itself was given", () => {
    expect(quietSetting("catalogGridGap", { shopPageLayout: "", storefront: { shopPageLayout: "list" } })?.id).toBe("shop-gap");
    expect(quietSetting("logoPosition", { headerLayout: "boxes" })?.id).toBe("logo-placed");
  });

  it("says a note once in a list", () => expect(QUIET_ONCE_CSS).toContain('[data-quiet="footer-shape"] ~ .studio-field[data-quiet="footer-shape"]'));
});
