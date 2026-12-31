import { describe, expect, it } from "vitest";
import { exportCopyCsv, exportCopyJson, filterCopyGroupsForPage, parseCopyImport } from "./copyFilter";
import { COPY_SCHEMA } from "../../features/site/storeCopySchema";

describe("copyFilter", () => {
  it("filters COPY_SCHEMA groups for the active template", () => {
    const productGroups = filterCopyGroupsForPage(COPY_SCHEMA, "productPage~poetry").map((g) => g.group);
    expect(productGroups).toContain("Product page");
    expect(productGroups).toContain("Reviews");
    expect(productGroups).not.toContain("Customer account");

    const cartGroups = filterCopyGroupsForPage(COPY_SCHEMA, "cartPage").map((g) => g.group);
    expect(cartGroups).toContain("Checkout");
    expect(cartGroups).toContain("Cart");
  });

  it("exports JSON/CSV and imports valid keys while skipping unknown ones", () => {
    const design = { copy: { addToBagLabel: "Buy now", soldOutLabel: "Out of print" } };
    const json = exportCopyJson(design);
    expect(JSON.parse(json)).toEqual(design.copy);

    const csv = exportCopyCsv(design, COPY_SCHEMA);
    expect(csv.split("\n")[0]).toBe("key,label,default,custom");
    expect(csv).toContain("addToBagLabel");

    const validKeys = new Set(COPY_SCHEMA.flatMap((g) => g.fields.map((f) => f.key)));
    const fromJson = parseCopyImport(JSON.stringify({ addToBagLabel: "Grab copy", unknownKey: "x" }), validKeys);
    expect(fromJson.entries).toEqual({ addToBagLabel: "Grab copy" });
    expect(fromJson.skipped).toBe(1);

    const fromCsv = parseCopyImport('key,label,default,custom\naddToBagLabel,Add to bag,Add to bag,"Get book"\nbadKey,x,y,z\n', validKeys);
    expect(fromCsv.entries).toEqual({ addToBagLabel: "Get book" });
    expect(fromCsv.skipped).toBe(1);
  });
});
