import { describe, expect, it } from "vitest";
import { COPY_SCHEMA } from "../../features/site/storeCopySchema";
import { splitFieldLabel } from "./fieldLabel";
import { isReadAloud, MORE_WORDS, MOST_WORDS, TEXT_SUBSECTIONS, textSubsectionsFor, topicOfWord, wordSets, wordsHint } from "./wordTopics";

const topics = COPY_SCHEMA.flatMap(g => textSubsectionsFor(g).map(t => ({ ...t, group: g.group })));

describe("Text & labels, sorted by thing", () => {
  it("never loses or doubles a word", () => {
    for (const g of COPY_SCHEMA) {
      const keys = textSubsectionsFor(g).flatMap(t => wordSets(t.fields, t.title).flatMap(s => s.words.map(w => w.field.key)));
      expect(keys.sort(), g.group).toEqual(g.fields.map(f => f.key).sort());
    }
  });
  it("only sorts groups that exist, and every thing in them has words", () => {
    for (const [name, wanted] of Object.entries(TEXT_SUBSECTIONS)) {
      const g = COPY_SCHEMA.find(x => x.group === name);
      expect(g, name).toBeTruthy();
      const got = textSubsectionsFor(g!).map(t => t.title);
      expect(wanted.map(t => t.title).filter(t => !got.includes(t)), name).toEqual([]);
      expect(new Set(got).size, name).toBe(got.length);
    }
  });
  it("a new word gets a thing of its own to sit under, not More words", () => {
    expect(topics.filter(t => t.title === MORE_WORDS).map(t => `${t.group}: ${t.fields.map(f => f.key).join(" ")}`)).toEqual([]);
  });
  it("no list is a wall of words", () => {
    expect(topics.filter(t => t.fields.length > MOST_WORDS).map(t => `${t.group} › ${t.title}: ${t.fields.length}`)).toEqual([]);
  });
  it("every word under a heading has its own name", () => {
    const twice = topics.flatMap(t => wordSets(t.fields, t.title).flatMap(s => {
      const names = s.words.map(w => w.name || splitFieldLabel(w.field.label).title);
      return names.filter((n, i) => names.indexOf(n) !== i).map(n => `${t.group} › ${t.title} › ${s.title || ""}: ${n}`);
    }));
    expect(twice).toEqual([]);
  });
  it("keeps the words only a screen reader says apart, at the bottom", () => {
    for (const t of topics) {
      const sets = wordSets(t.fields, t.title);
      for (const s of sets) for (const w of s.words) expect(isReadAloud(w.field.label), w.field.label).toBe(Boolean(s.aloud));
      expect(sets.findIndex(s => s.aloud), t.title).toBe(sets.some(s => s.aloud) ? sets.length - 1 : -1);
    }
  });
  it("finds the thing a word is in, and hints with the shop's own words", () => {
    expect(topicOfWord(COPY_SCHEMA.find(g => g.group === "Product page")!, "addToBagLabel")).toBe("Add to bag & Buy it now");
    expect(topicOfWord(COPY_SCHEMA.find(g => g.group === "Newsletter")!, "newsletterHeading")).toBe(null);
    expect(wordsHint(["Add to bag", "{count} left", "Buy it now", "A sentence that is far too long to be a hint"])).toBe("“Add to bag”, “Buy it now”");
  });
});
