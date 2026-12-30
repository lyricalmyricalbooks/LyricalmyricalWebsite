import { describe, expect, it } from "vitest";
import { placeMenu, tidyMenu } from "./StudioPageMenu";

const row = (label: string) => ({ label, onPick: () => {} });
describe("the menu a right click on the page opens", () => {
  it("never shows a line at an end, two lines together, or a list with nothing in it", () => {
    const shown = tidyMenu(["line", row("Settings"), "line", false, { label: "Copy", items: [] }, "line", row("Hide"), "line", null]);
    expect(shown.map(i => i === "line" ? "—" : i.label)).toEqual(["Settings", "—", "Hide"]);
  });
  it("opens at the pointer and moves only as far as it takes to stay on the screen", () => {
    const size = { width: 250, height: 400 }, screen = { width: 1000, height: 800 };
    expect(placeMenu({ x: 100, y: 100 }, size, screen)).toEqual({ left: 100, top: 100 });
    expect(placeMenu({ x: 900, y: 700 }, size, screen)).toEqual({ left: 650, top: 392 });
    expect(placeMenu({ x: 100, y: 100 }, size, { width: 260, height: 300 })).toEqual({ left: 8, top: 8 });
  });
});
