import { describe, expect, it } from "vitest";
import { splitEssentials } from "./essentials";
import { STYLE_GROUPS } from "./styleSchema";
import type { PickedField } from "./elementCatalog";

const pick = (group: (typeof STYLE_GROUPS)[number], keys?: RegExp): PickedField[] =>
  group.fields.filter(f => !keys || keys.test(f.key)).map(field => ({ group, field }));

describe("essentials first", () => {
  it("returns every field exactly once, for every style group", () => {
    for (const group of STYLE_GROUPS) {
      const list = pick(group);
      const e = splitEssentials(list);
      const back = [...e.colors, ...(e.size ? [e.size] : []), ...(e.spacing ? Object.values(e.spacing) : []), ...(e.align ? [e.align] : []), ...e.rest];
      expect(back.length, group.id).toBe(list.length);
      expect(new Set(back.map(x => x.field.key)), group.id).toEqual(new Set(list.map(x => x.field.key)));
    }
  });

  it("only turns an alignment select into buttons when the buttons can write every option", () => {
    for (const group of STYLE_GROUPS) {
      const align = splitEssentials(pick(group)).align;
      if (!align || align.field.kind !== "select") continue;
      for (const o of align.field.options) expect(["", "left", "center", "right"], `${align.field.key}: ${o.value}`).toContain(String(o.value));
    }
  });

  it("puts a part's background, text colour, size, padding and alignment first", () => {
    const header = STYLE_GROUPS.find(g => g.fields.some(f => /^regions\.\w+PaddingTop$/.test(f.key)))!;
    const id = header.fields.find(f => /^regions\.\w+PaddingTop$/.test(f.key))!.key.match(/^regions\.(\w+?)PaddingTop$/)![1];
    const list = pick(header, new RegExp(`^regions\\.${id}(${["Background", "Color", "Size", "PaddingTop", "PaddingRight", "PaddingBottom", "PaddingLeft", "Align", "Radius"].join("|")})$`));
    const e = splitEssentials(list);
    expect(e.colors[0]?.field.key).toMatch(/Background$/);
    expect(e.spacing?.left.field.key).toMatch(/PaddingLeft$/);
    expect(e.rest.map(x => x.field.key)).not.toContain(e.colors[0]?.field.key);
  });
});
