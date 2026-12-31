import { describe, expect, it } from "vitest";
import { SECTION_REGISTRY, getSectionFields } from "../ThemeEditorExtensions";
import { PART_KINDS, designSettings, partDesigns, partGroups, partType } from "./partDesigns";
import { readySection } from "./readySection";

const designs = partDesigns(SECTION_REGISTRY as any);

describe("Add, by what a part should do", () => {
  it("offers every kind of section, once in its plain design", () => {
    for (const meta of SECTION_REGISTRY as any[]) expect(designs.filter(d => d.id === meta.type), meta.type).toHaveLength(1);
    expect(new Set(designs.map(d => d.id)).size).toBe(designs.length);
  });
  it("names no two designs alike, and leaves no kind empty", () => {
    expect(new Set(designs.map(d => d.label)).size).toBe(designs.length);
    expect(partGroups(designs, "", null).map(g => g.id)).toEqual(PART_KINDS.map(k => k.id));
  });
  it("only fills in settings the section has, with choices it offers", () => {
    for (const d of designs) for (const [key, value] of Object.entries(designSettings(d.id))) {
      const field = getSectionFields(d.type).find(f => f.key === key) as any;
      expect(field, `${d.id} ${key}`).toBeTruthy();
      const options = (field.options || []).map((o: any) => String(o.value ?? o));
      if (options.length) expect(options, `${d.id} ${key}`).toContain(String(value));
    }
  });
  it("adds the design in the picture as an ordinary section", () => {
    const section: any = readySection("TeamSection~rows");
    expect(section.type).toBe("TeamSection");
    expect(section.settings.layout).toBe("rows");
    expect(partType("TeamSection~rows")).toBe("TeamSection");
  });
  it("finds a part by its name or by what people call it", () => {
    expect(partGroups(designs, "swipe", null).flatMap(g => g.items.map(i => i.id))).toContain("LookbookSection~slider");
    expect(partGroups(designs, "nothing like this", null)).toEqual([]);
  });
});
