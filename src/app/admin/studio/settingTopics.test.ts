// Every setting sits with the thing it changes: nothing lost, nothing twice, short lists, names that tell two settings apart.
import { describe, expect, it } from "vitest";
import { REGION_GROUPS } from "../../features/site/storefrontRegions";
import { STYLE_GROUPS } from "./styleSchema";
import { STYLE_TOPICS } from "./styleTopics";
import { CODE_GROUP, MORE_SETTINGS, SECTION_PAGES, SECTION_TOPICS, sectionLook, sectionTopicList, styleTopicsFor, topicsFor } from "./settingTopics";
import { sectionStyleFields } from "./sectionStyleSchema";
import { cut, keysOf } from "./topicSpec";
import { topicHint } from "./StudioTopics";

const isRegion = (id: string) => REGION_GROUPS.some(r => r.id === id);
const GROUPS = STYLE_GROUPS.filter(g => !isRegion(g.id));

describe("every setting, by the thing it changes", () => {
  it("names each setting once, and only settings that exist", () => {
    for (const g of GROUPS) expect((STYLE_TOPICS[g.id] || []).flatMap(keysOf).sort(), g.id).toEqual(g.fields.map(f => f.key).sort());
    expect(Object.keys(STYLE_TOPICS).filter(id => !GROUPS.some(g => g.id === id))).toEqual([]);
  });
  it("shows a setting nobody placed yet under More settings, never loses it", () => {
    const g = GROUPS.find(x => x.id === "header")!, extra = { key: "brandNew", label: "New", kind: "toggle" as const };
    const topics = styleTopicsFor({ ...g, fields: [...g.fields, extra] });
    expect(topics.at(-1)).toMatchObject({ title: MORE_SETTINGS, fields: [{ field: extra }] });
    expect(topics.flatMap(t => t.fields)).toHaveLength(g.fields.length + 1);
  });
  it("keeps the lists short, and every name in one small list different", () => {
    const problems: string[] = [], twice = (list: string[]) => list.filter((x, i) => list.indexOf(x) !== i);
    for (const [id, topics] of Object.entries(STYLE_TOPICS)) {
      if (topics.length > 14) problems.push(`${id}: ${topics.length} things`);
      problems.push(...twice(topics.map(t => t.title)).map(x => `${id}: two things called ${x}`), ...twice(topics.map(t => t.id)).map(x => `${id}: ${x} twice`));
      for (const t of topics) {
        if (keysOf(t).length > 18) problems.push(`${id} › ${t.title}: ${keysOf(t).length} settings`);
        for (const [i, s] of t.sets.entries()) {
          const names = [...(s.on ? [s.on] : []), ...s.keys].map(k => cut(k).name || "");
          if (names.some(n => !n || n.length > 40)) problems.push(`${id} › ${t.title} › ${s.title || i}: a name is missing or long`);
          problems.push(...twice(names).map(x => `${id} › ${t.title} › ${s.title || i}: two called ${x}`));
        }
      }
    }
    expect(problems).toEqual([]);
  });
  it("opens more settings only from a switch", () => {
    const kinds = new Map(STYLE_GROUPS.flatMap(g => g.fields.map(f => [f.key, f.kind] as const)));
    expect(Object.values(STYLE_TOPICS).flat().flatMap(t => t.sets).filter(s => s.on && (kinds.get(cut(s.on).key) !== "toggle" || /^hide/.test(s.on))).map(s => s.on)).toEqual([]);
  });
  it("says what is in a thing in one short line", () => {
    for (const g of GROUPS) for (const t of styleTopicsFor(g)) expect(topicHint(t, x => x.field.short || x.field.label).length, `${g.id} › ${t.title}`).toBeLessThanOrEqual(46);
  });
  it("sorts every element's settings, at every screen size", () => {
    for (const g of STYLE_GROUPS.filter(x => isRegion(x.id))) {
      const fields = g.fields.map(field => ({ group: g, field }));
      expect(topicsFor(fields).flatMap(t => t.fields), g.id).toHaveLength(fields.length);
    }
  });
});

describe("a section's settings", () => {
  it("has a page for every one", () => {
    const placed = [...SECTION_TOPICS.flatMap(keysOf), ...sectionStyleFields().filter(f => f.tab !== "style" || f.group === CODE_GROUP).map(f => f.key)];
    // The colour set is picked from pictures at the top of the panel (StudioInspector › StudioColourChoice).
    expect([...placed, "colorSchemeId"].sort()).toEqual(sectionStyleFields().map(f => f.key).sort());
    // StudioInspector gives each of these groups to one of the other pages.
    expect([...new Set(sectionStyleFields().filter(f => f.tab !== "style").map(f => f.group))].sort()).toEqual(["Connected details", "Phones", "Schedule", "Screen sizes", "Spacing", "Width"]);
    expect(topicsFor(sectionLook([]), SECTION_TOPICS).map(t => t.id)).toEqual(SECTION_TOPICS.map(t => t.id));
  });
  it("gives the right-click menu the same pages", () => {
    expect(sectionTopicList([]).map(t => t.id)).toEqual([...SECTION_TOPICS.map(t => t.id), ...Object.keys(SECTION_PAGES)]);
  });
});
