import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { ChangeList } from "./OverviewParts";

// What changed follows its panel's width, not the screen's.
const css = readFileSync(new URL("../look/overview.css", import.meta.url), "utf8");

describe("What changed layout", () => {
  it("makes the list a size container so the rule follows the panel's width", () => {
    expect(css).toMatch(/\.rp-ov-changes \{ container-type: inline-size;/);
    const html = renderToStaticMarkup(createElement(ChangeList, { changes: [{ id: "a", title: "Revenue rose", detail: "More orders", tone: "up" } as any] }));
    expect(html).toContain('class="rp-list rp-ov-changes"');
  });
});
