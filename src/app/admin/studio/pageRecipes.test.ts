import { describe, expect, it } from "vitest";
import { BOOKSTORE_RECIPES, buildRecipeSections } from "./pageRecipes";
import { SECTION_REGISTRY } from "../ThemeEditorExtensions";

describe("pageRecipes", () => {
  it("every bookstore recipe references valid SECTION_REGISTRY types and builds fresh sections", () => {
    const valid = new Set(SECTION_REGISTRY.map((s) => s.type));
    for (const recipe of BOOKSTORE_RECIPES) {
      for (const type of recipe.types) {
        expect(valid.has(type)).toBe(true);
      }
      const built = buildRecipeSections(recipe.id, (type) => ({ id: `sec-${type}`, type, visible: true, settings: {} }));
      expect(built).toHaveLength(recipe.types.length);
    }
  });
});
