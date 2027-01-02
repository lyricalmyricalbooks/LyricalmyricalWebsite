// The parts for written pages (2 January 2027), as a shopper gets them.
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DatesSection, StepsSection, StorySection } from "./storyParts";

const draw = (Part: any, settings: any) => renderToStaticMarkup(h(Part, { settings, enableAnimations: false }));
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date("2027-01-02T12:00:00Z")); });
afterEach(() => vi.useRealTimers());

it("dates: the next one stands out, until that is switched off", () => {
  const items = [{ id: "a", when: "May 2026", title: "Zqx past" }, { id: "b", when: "February 28, 2027", title: "Zqx next" }];
  const html = draw(DatesSection, { items });
  expect(html.match(/data-next/g)).toHaveLength(1);
  expect(html.match(/aria-current="date"/g)).toHaveLength(1);
  expect(html.indexOf("data-next")).toBeGreaterThan(html.indexOf("Zqx past"));
  expect(draw(DatesSection, { items, markNext: false })).not.toContain("data-next");
});
it("steps: a hidden step gives its number to the next one", () => {
  const html = draw(StepsSection, { items: [{ id: "a", title: "One" }, { id: "b", title: "Gone", hidden: true }, { id: "c", title: "Two" }] });
  expect([...html.matchAll(/fm-step-number[^>]*>(\d)</g)].map(m => m[1])).toEqual(["1", "2"]);
  expect(html).not.toContain("Gone");
});
it("story: every layout keeps the words, and only its own extra shows", () => {
  const words = { title: "T", html: "<p>Zqx story</p>", quote: "Zqx quote", notes: "Zqx note" };
  const shows = (layout: string) => { const html = draw(StorySection, { ...words, layout }); return ["story", "quote", "note"].filter(w => html.includes(`Zqx ${w}`)); };
  expect([shows("columns"), shows("quote"), shows("notes")]).toEqual([["story"], ["story", "quote"], ["story", "note"]]);
});
it("parts with nothing in them draw nothing for shoppers", () => {
  expect(draw(DatesSection, { items: [] }) + draw(StepsSection, { items: [] }) + draw(StorySection, { title: "", html: "" })).toBe("");
  expect(draw(StorySection, { title: "", html: "", layout: "notes", notes: "Zqx note" })).toContain("Zqx note");
});
